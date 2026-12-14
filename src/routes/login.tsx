import { createFileRoute, redirect } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { AuthForm } from "#/features/auth/components/AuthForm";
import {
  currentUserQueryOptions,
  hasManagerQueryOptions,
} from "#/features/auth/query-options";

export const Route = createFileRoute("/login")({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.query(currentUserQueryOptions());
    if (user) {
      throw redirect({ to: "/" });
    }
  },
  loader: ({ context }) => context.queryClient.query(hasManagerQueryOptions()),
  component: LoginPage,
});

function LoginPage() {
  const { data: hasManager } = useSuspenseQuery(hasManagerQueryOptions());
  return <AuthForm mode="login" hasManager={hasManager} />;
}
