import { Suspense } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { AuthForm } from "#/features/auth/components/AuthForm";
import {
  SetupManagerLink,
  SetupManagerLinkSkeleton,
} from "#/features/auth/components/SetupManagerLink";
import {
  currentUserQueryOptions,
  hasManagerQueryOptions,
} from "#/features/auth/query-options";

export const Route = createFileRoute("/login")({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(
      currentUserQueryOptions(),
    );
    if (user) {
      throw redirect({ to: "/" });
    }
  },
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(hasManagerQueryOptions()),
  component: LoginPage,
});

function LoginPage() {
  return (
    <AuthForm
      mode="login"
      footerSlot={
        <Suspense fallback={<SetupManagerLinkSkeleton />}>
          <SetupManagerLink />
        </Suspense>
      }
    />
  );
}
