import { useEffect } from 'react'
import {
  HeadContent,
  Link,
  Scripts,
  createRootRouteWithContext,
  useRouter,
} from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import {
  ThemeProvider,
  themeBootstrapScript,
} from '../components/theme-provider'
import TanStackQueryDevtools from '../integrations/tanstack-query/devtools'
import { RouteErrorView } from '../components/ui/error-alert'

import appCss from '../styles.css?url'

import type { QueryClient } from '@tanstack/react-query'

interface MyRouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content:
          'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      {
        name: 'apple-mobile-web-app-capable',
        content: 'yes',
      },
      {
        name: 'apple-mobile-web-app-status-bar-style',
        content: 'default',
      },
      {
        name: 'theme-color',
        content: '#0f766e',
      },
      {
        title: 'سباق — مسابقة جماعية مباشرة',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
      {
        rel: 'manifest',
        href: '/manifest.webmanifest',
      },
      {
        rel: 'icon',
        href: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
  }),
  shellComponent: RootDocument,
  errorComponent: ({ error }) => {
    const router = useRouter()
    return (
      <RouteErrorView error={error} reset={() => void router.invalidate()} />
    )
  },
  notFoundComponent: () => (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-sm text-center space-y-3">
        <h1 className="text-2xl font-semibold">الصفحة غير موجودة</h1>
        <p className="text-sm text-zinc-500">
          تأكد من صحة الرابط أو عد إلى الصفحة الرئيسية.
        </p>
        <Link
          to="/"
          className="inline-block rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white"
        >
          العودة للرئيسية
        </Link>
      </div>
    </div>
  ),
})

function RootDocument({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      void navigator.serviceWorker.register('/sw.js')
    }
  }, [])

  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
        <HeadContent />
      </head>
      <body>
        <ThemeProvider>
          {children}
          <TanStackDevtools
            config={{
              position: 'bottom-right',
            }}
            plugins={[
              {
                name: 'Tanstack Router',
                render: <TanStackRouterDevtoolsPanel />,
              },
              TanStackQueryDevtools,
            ]}
          />
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  )
}
