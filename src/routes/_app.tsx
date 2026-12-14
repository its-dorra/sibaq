import {
  Link,
  Outlet,
  createFileRoute,
  redirect,
  useRouteContext,
  useRouter,
  useRouterState,
} from '@tanstack/react-router'
import {
  AlertTriangle,
  Award,
  ClipboardCheck,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MoreHorizontal,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { Button } from '#/components/ui/button'
import { ErrorAlert, RouteErrorView } from '#/components/ui/error-alert'
import { Toaster } from '#/components/ui/sonner'
import { ThemeSwitcher } from '#/components/theme-provider'
import { useLogout } from '#/features/auth/hooks/use-auth-mutations'
import { currentUserQueryOptions } from '#/features/auth/query-options'
import {
  CompetitionSocketProvider,
  useCompetitionSocket,
} from '#/features/competition/hooks/use-competition-socket'
import { formatArabicNumber } from '#/lib/format'

export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(
      currentUserQueryOptions(),
    )
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  component: AppLayout,
  errorComponent: ({ error }) => {
    const router = useRouter()
    return (
      <RouteErrorView error={error} reset={() => void router.invalidate()} />
    )
  },
})

function AppLayout() {
  const { user } = useRouteContext({ from: '/_app' })
  return (
    <CompetitionSocketProvider userId={user.id} userRole={user.role}>
      <AppShell />
    </CompetitionSocketProvider>
  )
}

function AppShell() {
  const { user } = useRouteContext({ from: '/_app' })
  const logout = useLogout()
  const { status, connectedPlayers, lastEventMessage } =
    useCompetitionSocket()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })

  if (status === 'kicked') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md rounded-2xl border border-red-300 bg-red-50 p-6 text-center space-y-4">
          <AlertTriangle className="mx-auto h-10 w-10 text-red-600" />
          <h1 className="text-xl font-semibold text-red-950">
            تم إخراجك من المسابقة
          </h1>
          <p className="text-sm text-red-800">
            قام مدير المسابقة بإزالة حسابك من المنافسة الحالية.
          </p>
          <Button variant="outline" onClick={() => logout.mutate()}>
            تسجيل الخروج
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="sticky top-0 z-20 border-b border-border bg-background pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link to="/" className="text-xl font-semibold text-teal-700">
              سباق
            </Link>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${
                status === 'connected'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {status === 'connected' ? (
                <Wifi className="h-4 w-4" />
              ) : (
                <WifiOff className="h-4 w-4" />
              )}
              {status === 'connected'
                ? 'متصل'
                : status === 'disconnected'
                  ? 'غير متصل؛ جارٍ إعادة الاتصال'
                  : 'جارٍ الاتصال'}
            </span>
            <span className="hidden sm:inline text-xs text-zinc-500">
              اللاعبون المتصلون: {formatArabicNumber(connectedPlayers.length)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              {user.name}
              {user.role === 'manager' && (
                <span className="ms-2 rounded bg-teal-100 px-2 py-1 text-xs text-teal-800">
                  المدير
                </span>
              )}
            </span>
            <ThemeSwitcher />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">تسجيل الخروج</span>
            </Button>
          </div>
        </div>

        <nav className="mx-auto hidden max-w-5xl items-center gap-1 overflow-x-auto px-4 pb-2 text-sm sm:flex">
          <NavTab to="/" icon={<LayoutDashboard className="h-4 w-4" />}>
            المباشر
          </NavTab>
          <NavTab to="/rankings" icon={<Award className="h-4 w-4" />}>
            الترتيب
          </NavTab>
          <NavTab to="/history" icon={<History className="h-4 w-4" />}>
            السجل
          </NavTab>
          {user.role === 'manager' && (
            <>
              <NavTab
                to="/manage/questions"
                icon={<ListChecks className="h-4 w-4" />}
              >
                الأسئلة
              </NavTab>
              <NavTab
                to="/manage/evaluations"
                icon={<ClipboardCheck className="h-4 w-4" />}
              >
                التقييم
              </NavTab>
              <NavTab
                to="/manage/players"
                icon={<Users className="h-4 w-4" />}
              >
                اللاعبون
              </NavTab>
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4 pb-24 sm:py-6 space-y-4">
        {logout.error && <ErrorAlert error={logout.error} />}
        {lastEventMessage && (
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-200">
            {lastEventMessage}
          </div>
        )}
        <Outlet />
      </main>
      <Toaster />

      <nav
        aria-label="التنقل السفلي"
        onClick={(event) => {
          const menu = event.currentTarget.querySelector('details')
          if (
            menu &&
            event.target instanceof Node &&
            !menu.contains(event.target)
          ) {
            menu.open = false
          }
        }}
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around gap-1 border-t border-border bg-background px-1 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:hidden"
      >
        <MobileNavTab to="/" icon={<LayoutDashboard className="h-5 w-5" />}>
          المباشر
        </MobileNavTab>
        <MobileNavTab to="/rankings" icon={<Award className="h-5 w-5" />}>
          الترتيب
        </MobileNavTab>
        <MobileNavTab to="/history" icon={<History className="h-5 w-5" />}>
          السجل
        </MobileNavTab>
        {user.role === 'manager' && (
          <details className="group relative min-w-14 flex-1">
            <summary
              className={`flex min-h-11 cursor-pointer list-none flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-medium marker:content-none [&::-webkit-details-marker]:hidden ${
                pathname.startsWith('/manage/')
                  ? 'bg-teal-700 font-semibold text-white hover:bg-teal-800'
                  : 'text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              } focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-teal-600/60`}
            >
              <MoreHorizontal aria-hidden="true" className="h-5 w-5" />
              <span>الإدارة</span>
            </summary>
            <div className="absolute bottom-full end-0 z-40 mb-2 flex w-52 flex-col gap-1 rounded-xl border border-border bg-card p-2 shadow-md">
              <MobileManagementLink
                to="/manage/questions"
                icon={<ListChecks aria-hidden="true" className="h-4 w-4" />}
              >
                الأسئلة
              </MobileManagementLink>
              <MobileManagementLink
                to="/manage/evaluations"
                icon={
                  <ClipboardCheck aria-hidden="true" className="h-4 w-4" />
                }
              >
                التقييم
              </MobileManagementLink>
              <MobileManagementLink
                to="/manage/players"
                icon={<Users aria-hidden="true" className="h-4 w-4" />}
              >
                اللاعبون
              </MobileManagementLink>
            </div>
          </details>
        )}
      </nav>
    </div>
  )
}

function MobileNavTab({
  to,
  icon,
  children,
}: {
  to:
    | '/'
    | '/rankings'
    | '/history'
    | '/manage/questions'
    | '/manage/evaluations'
    | '/manage/players'
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: to === '/' }}
      className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 data-[status=active]:bg-teal-700 data-[status=active]:font-semibold data-[status=active]:text-white data-[status=active]:hover:bg-teal-800"
    >
      {icon}
      <span>{children}</span>
    </Link>
  )
}

function MobileManagementLink({
  to,
  icon,
  children,
}: {
  to: '/manage/questions' | '/manage/evaluations' | '/manage/players'
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Link
      to={to}
      onClick={(event) => {
        const menu = event.currentTarget.closest('details')
        if (menu) menu.open = false
      }}
      className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800 data-[status=active]:bg-teal-700 data-[status=active]:font-semibold data-[status=active]:text-white data-[status=active]:hover:bg-teal-800"
    >
      {icon}
      {children}
    </Link>
  )
}

function NavTab({
  to,
  icon,
  children,
}: {
  to: '/' | '/rankings' | '/history' | '/manage/questions' | '/manage/evaluations' | '/manage/players'
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: to === '/' }}
      className="inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 font-medium text-zinc-600 transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 data-[status=active]:bg-teal-700 data-[status=active]:font-semibold data-[status=active]:text-white data-[status=active]:hover:bg-teal-800"
    >
      {icon}
      {children}
    </Link>
  )
}
