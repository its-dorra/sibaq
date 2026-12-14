import {
  createFileRoute,
  useRouteContext,
  useRouter,
} from "@tanstack/react-router";
import { RouteErrorView } from "#/components/ui/error-alert";
import { HistoryDatePicker } from "#/features/history/components/HistoryDatePicker";
import { HistoryList } from "#/features/history/components/HistoryList";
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
      ? context.queryClient.infiniteQuery(managerHistoryQueryOptions(deps.date))
      : context.queryClient.infiniteQuery(playerHistoryQueryOptions(deps.date)),
  pendingMs: 200,
  pendingMinMs: 300,
  pendingComponent: HistoryPending,
  errorComponent: HistoryError,
  component: HistoryRoute,
});

function HistoryPending() {
  return (
    <div className="space-y-4" aria-busy="true">
      <p className="sr-only" role="status" aria-live="polite">
        جارٍ تحميل السجل
      </p>
      <div
        aria-hidden="true"
        className="h-8 w-2/3 max-w-sm rounded-lg bg-muted"
      />
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="space-y-3 rounded-2xl border border-border bg-card p-4"
        >
          <div className="h-4 w-1/4 rounded bg-muted" />
          <div className="h-5 w-full rounded bg-muted" />
          <div className="h-5 w-3/4 rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}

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
      {user.role === "manager" ? (
        <ManagerHistoryList date={date} />
      ) : (
        <HistoryList date={date} />
      )}
    </div>
  );
}
