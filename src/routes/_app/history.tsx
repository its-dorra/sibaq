import { Suspense } from "react";
import {
  createFileRoute,
  useRouteContext,
  useRouter,
} from "@tanstack/react-router";
import { RouteErrorView } from "#/components/ui/error-alert";
import { HistoryDatePicker } from "#/features/history/components/HistoryDatePicker";
import { HistoryList } from "#/features/history/components/HistoryList";
import { HistoryListSkeleton } from "#/features/history/components/HistoryListSkeleton";
import { ManagerHistoryList } from "#/features/history/components/ManagerHistoryList";
import { historySearchSchema } from "#/schemas/history.schema";
import { getDateKeyInTimeZone } from "#/lib/format";
import {
  managerHistoryQueryOptions,
  playerHistoryQueryOptions,
} from "#/features/history/query-options";

export const Route = createFileRoute("/_app/history")({
  validateSearch: historySearchSchema,
  loaderDeps: ({ search }) => ({
    date:
      search.date === "all"
        ? undefined
        : (search.date ?? getDateKeyInTimeZone()),
  }),
  loader: ({ context, deps }) =>
    context.user.role === "manager"
      ? context.queryClient.ensureInfiniteQueryData(
          managerHistoryQueryOptions(deps.date),
        )
      : context.queryClient.ensureInfiniteQueryData(
          playerHistoryQueryOptions(deps.date),
        ),
  pendingMs: 200,
  pendingMinMs: 300,
  pendingComponent: HistoryListSkeleton,
  errorComponent: HistoryError,
  component: HistoryRoute,
});

function HistoryError({ error }: { error: unknown }) {
  const router = useRouter();
  return (
    <RouteErrorView error={error} reset={() => void router.invalidate()} />
  );
}

function HistoryRoute() {
  const { user } = useRouteContext({ from: "/_app" });
  const { date: searchDate } = Route.useSearch();
  const navigate = Route.useNavigate();
  const allDates = searchDate === "all";
  const date = allDates
    ? undefined
    : (searchDate ?? getDateKeyInTimeZone());

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">
        {user.role === "manager"
          ? "سجل المسابقة وإجابات اللاعبين"
          : "سجل الأسئلة والإجابات"}
      </h1>
      <HistoryDatePicker
        date={date}
        allDates={allDates}
        onDateChange={(nextDate) =>
          void navigate({
            search: { date: nextDate ?? "all" },
          })
        }
      />
      <Suspense fallback={<HistoryListSkeleton />}>
        {user.role === "manager" ? (
          <ManagerHistoryList date={date} />
        ) : (
          <HistoryList date={date} />
        )}
      </Suspense>
    </div>
  );
}
