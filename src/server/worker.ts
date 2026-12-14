import serverEntry from "@tanstack/react-start/server-entry";
import { getSessionUser } from "#/server/auth/session.server";
import { getDb } from "#/server/db";
import { getCompetitionDo } from "#/server/realtime/do-client";
import { dispatchRealtimeOutbox } from "#/server/realtime/outbox";

export { CompetitionDurableObject } from "#/server/durable-objects/competition.do";

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    try {
      const url = new URL(request.url);

      if (
        url.pathname === "/api/ws" &&
        request.headers.get("Upgrade")?.toLowerCase() === "websocket"
      ) {
        const user = await getSessionUser(request.headers);
        if (!user) {
          return new Response("Unauthorized", { status: 401 });
        }

        const headers = new Headers(request.headers);
        headers.set("x-user-id", user.id);
        headers.set("x-username", user.username);
        headers.set("x-user-name", user.name);
        headers.set("x-user-role", user.role);

        const id = env.COMPETITION_DO.idFromName("main");
        const stub = env.COMPETITION_DO.get(id);
        return await stub.fetch(new Request(request, { headers }));
      }

      return await serverEntry.fetch(request, {
        context: { env, ctx },
      } as never);
    } catch {
      return Response.json(
        { error: "حدث خطأ داخلي في الخادم" },
        { status: 500 },
      );
    }
  },
  scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(
      dispatchRealtimeOutbox(
        getDb(env.DB),
        getCompetitionDo(env.COMPETITION_DO),
      ),
    );
  },
};
