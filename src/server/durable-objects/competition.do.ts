import { DurableObject } from "cloudflare:workers";
import {
  clientWsMessageSchema,
  type ActiveQuestionDTO,
  type CompetitionSnapshot,
  type ConnectedPlayer,
  type DraftAnswerPayload,
  type ServerWsEvent,
} from "#/schemas/competition.schema";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "#/server/db";
import {
  arePlayersSubmitted,
  closeQuestionInDb,
} from "#/server/db/queries/question.queries";
import { finalizeSubmissionInD1 } from "#/server/db/queries/submission-finalize";
import { questions, user as userTable } from "#/server/db/schema";

interface StoredDraft {
  payload: DraftAnswerPayload;
  updatedAt: number;
}

const ACTIVE_QUESTION_KEY = "activeQuestion";
const PUBLISHED_QUESTION_KEY = "publishedQuestionId";
const LAST_AUTO_GRADED_QUESTION_KEY = "lastAutoGradedQuestionId";
const draftKey = (questionId: string, userId: string) =>
  `draft:${questionId}:${userId}`;
const submittedKey = (questionId: string, userId: string) =>
  `submitted:${questionId}:${userId}`;

export class CompetitionDurableObject extends DurableObject<Env> {
  private async listConnectedPlayers(): Promise<ConnectedPlayer[]> {
    const map = new Map<string, ConnectedPlayer>();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState !== WebSocket.OPEN) continue;
      const attachment = ws.deserializeAttachment() as ConnectedPlayer | null;
      if (attachment?.userId && attachment.role === "player") {
        map.set(attachment.userId, attachment);
      }
    }
    if (map.size === 0) return [];

    const activePlayers = await getDb(this.env.DB)
      .select({ id: userTable.id })
      .from(userTable)
      .where(
        and(
          inArray(userTable.id, Array.from(map.keys())),
          eq(userTable.role, "player"),
          eq(userTable.isKicked, false),
        ),
      );
    const activePlayerIds = new Set(activePlayers.map((player) => player.id));

    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as ConnectedPlayer | null;
      if (
        attachment?.role === "player" &&
        !activePlayerIds.has(attachment.userId) &&
        ws.readyState === WebSocket.OPEN
      ) {
        ws.close(4003, "تم إخراجك من المسابقة بواسطة المدير");
      }
    }

    return Array.from(map.values()).filter((player) =>
      activePlayerIds.has(player.userId),
    );
  }

  private broadcast(event: ServerWsEvent) {
    const encoded = JSON.stringify(event);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(encoded);
      } catch {}
    }
  }

  private sendTo(ws: WebSocket, event: ServerWsEvent) {
    try {
      ws.send(JSON.stringify(event));
    } catch {}
  }

  private async closeQuestionWhenConnectedPlayersSubmit(
    questionId: string,
  ): Promise<void> {
    const connectedPlayers = await this.listConnectedPlayers();
    if (
      await arePlayersSubmitted(
        questionId,
        connectedPlayers.map((player) => player.userId),
        getDb(this.env.DB),
      )
    ) {
      await this.closeQuestion(questionId, "all-submitted");
    }
  }

  async publishQuestion(question: ActiveQuestionDTO): Promise<void> {
    const [persisted] = await getDb(this.env.DB)
      .select({
        status: questions.status,
        deadlineAt: questions.deadlineAt,
        type: questions.type,
      })
      .from(questions)
      .where(eq(questions.id, question.id))
      .limit(1);

    if (
      persisted?.status !== "active" ||
      persisted.deadlineAt?.getTime() !== question.deadlineAtMs
    ) {
      const activeQuestion =
        await this.ctx.storage.get<ActiveQuestionDTO>(ACTIVE_QUESTION_KEY);
      if (activeQuestion?.id === question.id) {
        await this.ctx.storage.deleteAlarm();
        await this.ctx.storage.delete(ACTIVE_QUESTION_KEY);
        await this.ctx.storage.delete(PUBLISHED_QUESTION_KEY);
        this.broadcast({
          type: "question:closed",
          questionId: question.id,
          reason: persisted?.status === "cancelled" ? "cancelled" : "expired",
          questionType: persisted?.type ?? activeQuestion.type,
        });
      }
      return;
    }

    const publishedQuestionId =
      await this.ctx.storage.get<string>(PUBLISHED_QUESTION_KEY);
    await this.ctx.storage.put(ACTIVE_QUESTION_KEY, question);
    await this.ctx.storage.delete(LAST_AUTO_GRADED_QUESTION_KEY);
    await this.ctx.storage.setAlarm(question.deadlineAtMs);
    if (publishedQuestionId === question.id) return;
    this.broadcast({
      type: "question:published",
      question,
      serverTimeMs: Date.now(),
    });
    await this.ctx.storage.put(PUBLISHED_QUESTION_KEY, question.id);
  }

  async closeQuestion(
    questionId: string,
    reason: "expired" | "cancelled" | "manual" | "all-submitted",
  ): Promise<void> {
    const activeQuestion =
      await this.ctx.storage.get<ActiveQuestionDTO>(ACTIVE_QUESTION_KEY);
    const db = getDb(this.env.DB);
    const now = new Date();
    const [persistedQuestion] = await db
      .select({ type: questions.type, status: questions.status })
      .from(questions)
      .where(eq(questions.id, questionId))
      .limit(1);

    if (!persistedQuestion) {
      throw new Error("Question does not exist");
    }

    if (activeQuestion && activeQuestion.id !== questionId) {
      if (persistedQuestion.status !== "active") return;
      throw new Error("A different question is active");
    }

    if (!activeQuestion && persistedQuestion.status !== "active") {
      const publishedQuestionId =
        await this.ctx.storage.get<string>(PUBLISHED_QUESTION_KEY);
      if (publishedQuestionId === questionId) {
        await this.ctx.storage.deleteAlarm();
        await this.ctx.storage.delete(PUBLISHED_QUESTION_KEY);
      }
      return;
    }

    if (reason !== "cancelled" && persistedQuestion.status === "active") {
      const prefix = `draft:${questionId}:`;
      const draftEntries = await this.ctx.storage.list<StoredDraft>({ prefix });
      for (const [key, stored] of draftEntries.entries()) {
        const userId = key.slice(prefix.length);
        const [eligiblePlayer] = await db
          .select({ id: userTable.id })
          .from(userTable)
          .where(
            and(
              eq(userTable.id, userId),
              eq(userTable.role, "player"),
              eq(userTable.isKicked, false),
            ),
          )
          .limit(1);
        const alreadySubmitted = await this.ctx.storage.get<boolean>(
          submittedKey(questionId, userId),
        );
        if (
          !alreadySubmitted &&
          eligiblePlayer &&
          stored?.payload
        ) {
          await finalizeSubmissionInD1({
            db,
            questionId,
            userId,
            payload: stored.payload,
            status: "auto_finalized",
            now,
          });
          await this.ctx.storage.put(submittedKey(questionId, userId), true);
        }
        await this.ctx.storage.delete(key);
      }
    }

    const closeResult = await closeQuestionInDb(
      {
        questionId,
        reason: reason === "cancelled" ? "cancelled" : "manual",
        now,
      },
      db,
    );

    if (
      reason !== "cancelled" &&
      persistedQuestion.type !== "open_ended"
    ) {
      await this.ctx.storage.put(
        LAST_AUTO_GRADED_QUESTION_KEY,
        questionId,
      );
    } else {
      await this.ctx.storage.delete(LAST_AUTO_GRADED_QUESTION_KEY);
    }

    for (const prefix of [
      `draft:${questionId}:`,
      `submitted:${questionId}:`,
    ]) {
      const entries = await this.ctx.storage.list({ prefix });
      for (const key of entries.keys()) {
        await this.ctx.storage.delete(key);
      }
    }

    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.delete(ACTIVE_QUESTION_KEY);
    await this.ctx.storage.delete(PUBLISHED_QUESTION_KEY);
    this.broadcast({
      type: "question:closed",
      questionId,
      reason: reason === "all-submitted" ? "all-submitted" : reason,
      questionType: persistedQuestion.type,
      pendingSubmissionsCount: closeResult.pendingSubmissionsCount,
    });
  }

  async markSubmitted(params: {
    questionId: string;
    userId: string;
    username: string;
  }): Promise<void> {
    await this.ctx.storage.put(
      submittedKey(params.questionId, params.userId),
      true,
    );
    await this.ctx.storage.delete(draftKey(params.questionId, params.userId));
    this.broadcast({
      type: "submission:created",
      questionId: params.questionId,
      userId: params.userId,
      username: params.username,
    });

    await this.closeQuestionWhenConnectedPlayersSubmit(params.questionId);
  }

  async notifyEvaluationCompleted(questionId: string): Promise<void> {
    this.broadcast({
      type: "evaluation:completed",
      questionId,
    });
  }

  async notifySubmissionEvaluated(params: {
    questionId: string;
    userId: string;
    totalPoints?: number;
  }): Promise<void> {
    this.broadcast({
      type: "submission:evaluated",
      questionId: params.questionId,
      userId: params.userId,
      totalPoints: params.totalPoints,
    });
  }

  async notifyQuestionScoreRevoked(params: {
    questionId: string;
    reason: "cancelled" | "deleted";
  }): Promise<void> {
    this.broadcast({
      type: "question:score-revoked",
      questionId: params.questionId,
      reason: params.reason,
    });
  }

  async kickPlayer(userId: string): Promise<void> {
    for (const ws of this.ctx.getWebSockets(userId)) {
      try {
        ws.close(4003, "تم إخراجك من المسابقة بواسطة المدير");
      } catch {}
    }
    this.broadcast({ type: "player:kicked", userId });
  }

  async getConnectedPlayers(): Promise<ConnectedPlayer[]> {
    return this.listConnectedPlayers();
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (
      url.pathname === "/api/ws" &&
      request.headers.get("Upgrade")?.toLowerCase() === "websocket"
    ) {
      const userId = request.headers.get("x-user-id");
      const username = request.headers.get("x-username");
      const name = request.headers.get("x-user-name");
      const role = request.headers.get("x-user-role") as
        "manager" | "player" | null;

      if (!userId || !username || !name || !role) {
        return new Response("Unauthorized", { status: 401 });
      }

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      const player: ConnectedPlayer = { userId, username, name, role };

      this.ctx.acceptWebSocket(server, [userId, role]);
      server.serializeAttachment(player);

      const activeQuestion =
        (await this.ctx.storage.get<ActiveQuestionDTO>(ACTIVE_QUESTION_KEY)) ??
        null;
      const myDraftRecord = activeQuestion
        ? await this.ctx.storage.get<StoredDraft>(
            draftKey(activeQuestion.id, userId),
          )
        : undefined;
      const hasSubmitted = activeQuestion
        ? Boolean(
            await this.ctx.storage.get<boolean>(
              submittedKey(activeQuestion.id, userId),
            ),
          )
        : false;

      const snapshot: CompetitionSnapshot = {
        activeQuestion,
        lastAutoGradedQuestionId:
          activeQuestion === null
            ? (await this.ctx.storage.get<string>(
                LAST_AUTO_GRADED_QUESTION_KEY,
              )) ?? null
            : null,
        connectedPlayers: await this.listConnectedPlayers(),
        myDraft: myDraftRecord?.payload ?? null,
        hasSubmitted,
        serverTimeMs: Date.now(),
      };

      this.sendTo(server, { type: "competition:state", state: snapshot });

      if (player.role === "player") {
        for (const ws of this.ctx.getWebSockets()) {
          if (ws !== server) {
            this.sendTo(ws, { type: "player:joined", player });
          }
        }
      }

      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response("Not found", { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    if (typeof message !== "string") return;

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(message);
    } catch {
      this.sendTo(ws, { type: "error", message: "صيغة الرسالة غير صالحة" });
      return;
    }

    const parsed = clientWsMessageSchema.safeParse(parsedJson);
    if (!parsed.success) {
      this.sendTo(ws, { type: "error", message: "بيانات الرسالة غير مكتملة" });
      return;
    }

    if (parsed.data.type === "ping") {
      this.sendTo(ws, { type: "pong" });
      return;
    }

    const attachment = ws.deserializeAttachment() as ConnectedPlayer | null;
    if (!attachment || attachment.role !== "player") {
      return;
    }

    const [currentUser] = await getDb(this.env.DB)
      .select({ role: userTable.role, isKicked: userTable.isKicked })
      .from(userTable)
      .where(eq(userTable.id, attachment.userId))
      .limit(1);
    if (
      !currentUser ||
      currentUser.role !== "player" ||
      currentUser.isKicked
    ) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.close(4003, "تم إخراجك من المسابقة بواسطة المدير");
      }
      return;
    }

    const activeQuestion =
      await this.ctx.storage.get<ActiveQuestionDTO>(ACTIVE_QUESTION_KEY);
    if (
      !activeQuestion ||
      activeQuestion.id !== parsed.data.questionId ||
      parsed.data.payload.type !== activeQuestion.type ||
      Date.now() > activeQuestion.deadlineAtMs
    ) {
      this.sendTo(ws, {
        type: "error",
        message: "المسودة لا تطابق السؤال النشط أو انتهى وقت السؤال",
      });
      return;
    }

    const alreadySubmitted = await this.ctx.storage.get<boolean>(
      submittedKey(activeQuestion.id, attachment.userId),
    );
    if (alreadySubmitted) {
      return;
    }

    const now = Date.now();
    await this.ctx.storage.put(draftKey(activeQuestion.id, attachment.userId), {
      payload: parsed.data.payload,
      updatedAt: now,
    } satisfies StoredDraft);

    this.sendTo(ws, {
      type: "draft:ack",
      questionId: activeQuestion.id,
      revision: parsed.data.revision,
      savedAt: now,
    });
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string) {
    const attachment = ws.deserializeAttachment() as ConnectedPlayer | null;
    if (attachment?.userId && attachment.role === "player") {
      const remaining = this.ctx
        .getWebSockets(attachment.userId)
        .filter((s) => s !== ws);
      if (remaining.length === 0) {
        this.broadcast({ type: "player:left", userId: attachment.userId });
      }
      const activeQuestion =
        await this.ctx.storage.get<ActiveQuestionDTO>(ACTIVE_QUESTION_KEY);
      if (activeQuestion) {
        await this.closeQuestionWhenConnectedPlayersSubmit(activeQuestion.id);
      }
    }

    if (
      code >= 1000 &&
      code < 5000 &&
      ![1004, 1005, 1006, 1015].includes(code)
    ) {
      ws.close(code, reason);
    } else {
      ws.close();
    }
  }

  async alarm() {
    const activeQuestion =
      await this.ctx.storage.get<ActiveQuestionDTO>(ACTIVE_QUESTION_KEY);
    const questionId =
      activeQuestion?.id ??
      (await this.ctx.storage.get<string>(PUBLISHED_QUESTION_KEY));
    if (!questionId) return;
    await this.closeQuestion(questionId, "expired");
  }
}
