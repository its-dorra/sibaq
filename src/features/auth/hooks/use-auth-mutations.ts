import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { authClient } from "#/lib/auth-client";
import type {
  BootstrapManagerInput,
  LoginInput,
  RegisterInput,
} from "#/schemas/auth.schema";
import { bootstrapManager } from "#/server/functions/auth/auth.functions";

export function useLogin() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async (input: LoginInput) => {
      const res = await authClient.signIn.username({
        username: input.username.toLowerCase(),
        password: input.password,
      });
      if (res.error) {
        throw new Error(
          res.error.message || "اسم المستخدم أو كلمة المرور غير صحيحة",
        );
      }
      return res.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["auth"] });
      await router.invalidate();
      await router.navigate({ to: "/" });
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async (input: RegisterInput) => {
      const normalized = input.username.toLowerCase();
      const res = await authClient.signUp.email({
        email: `${normalized}@sibaq.local`,
        password: input.password,
        name: input.name,
        username: normalized,
      });
      if (res.error) {
        throw new Error(res.error.message || "تعذّر إنشاء الحساب");
      }
      return res.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["auth"] });
      await router.invalidate();
      await router.navigate({ to: "/" });
    },
  });
}

export function useBootstrapManager() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: (input: BootstrapManagerInput) =>
      bootstrapManager({ data: input }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["auth"] });
      await router.invalidate();
      await router.navigate({ to: "/" });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async () => {
      const res = await authClient.signOut();
      if (res.error) {
        throw new Error(res.error.message || "تعذّر تسجيل الخروج");
      }
    },
    onSuccess: async () => {
      queryClient.clear();
      await router.invalidate();
      await router.navigate({ to: "/login" });
    },
  });
}
