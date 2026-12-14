import { createFileRoute, redirect } from "@tanstack/react-router";
import { AuthForm } from "#/features/auth/components/AuthForm";
import {
  currentUserQueryOptions,
  hasManagerQueryOptions,
} from "#/features/auth/query-options";

export const Route = createFileRoute("/setup")({
  beforeLoad: async ({ context }) => {
    const [user, hasManager] = await Promise.all([
      context.queryClient.query(currentUserQueryOptions()),
      context.queryClient.query(hasManagerQueryOptions()),
    ]);
    if (user) {
      throw redirect({ to: "/" });
    }
    if (hasManager) {
      throw redirect({ to: "/login" });
    }
  },
  component: () => <AuthForm mode="setup" hasManager={false} />,
});
