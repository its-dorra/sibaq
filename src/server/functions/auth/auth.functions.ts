import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { bootstrapManagerSchema } from "#/schemas/auth.schema";
import { getAuth } from "#/server/auth/auth";
import { getSessionUser, type AuthUser } from "#/server/auth/session.server";
import {
  findManagerAccount,
  promoteUserToManagerAndInitCompetition,
} from "#/server/db/queries/auth.queries";

export const getCurrentUser = createServerFn({ method: "GET" }).handler(
  async (): Promise<AuthUser | null> => {
    return getSessionUser();
  },
);

export const hasManagerAccount = createServerFn({ method: "GET" }).handler(
  async (): Promise<boolean> => {
    return findManagerAccount();
  },
);

export const bootstrapManager = createServerFn({ method: "POST" })
  .validator(bootstrapManagerSchema)
  .handler(async ({ data }) => {
    const exists = await findManagerAccount();
    if (exists) {
      throw new Error("حساب المدير مُعدّ مسبقاً ولا يمكن إنشاء مدير آخر");
    }

    const auth = getAuth();
    const headers = getRequestHeaders();
    const normalizedUsername = data.username.toLowerCase();

    const signUpResult = await auth.api.signUpEmail({
      headers,
      body: {
        email: `${normalizedUsername}@sibaq.local`,
        password: data.password,
        name: data.name,
        username: normalizedUsername,
      },
    });

    if (!signUpResult?.user?.id) {
      throw new Error("تعذّر إنشاء حساب المدير");
    }

    await promoteUserToManagerAndInitCompetition(signUpResult.user.id);

    return { ok: true };
  });
