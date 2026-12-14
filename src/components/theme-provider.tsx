import { createContext, useContext, useEffect, useState } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'

type ThemePreference = 'light' | 'system' | 'dark'

const THEME_STORAGE_KEY = 'sibaq-theme'

const themeOptions: {
  value: ThemePreference
  label: string
  Icon: typeof Sun
}[] = [
  { value: 'light', label: 'فاتح', Icon: Sun },
  { value: 'system', label: 'حسب النظام', Icon: Monitor },
  { value: 'dark', label: 'داكن', Icon: Moon },
]

const ThemeContext = createContext<{
  preference: ThemePreference
  setPreference: (preference: ThemePreference) => void
} | null>(null)

export const themeBootstrapScript = `try {
  const savedTheme = localStorage.getItem('${THEME_STORAGE_KEY}')
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  document.documentElement.classList.toggle(
    'dark',
    savedTheme === 'dark' || (savedTheme !== 'light' && prefersDark),
  )
} catch (error) {
  console.error('Could not read the saved theme preference.', error)
}`

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreference] = useState<ThemePreference>('system')

  useEffect(() => {
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (isThemePreference(savedTheme)) {
      setPreference(savedTheme)
    }
  }, [])

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const updateTheme = () => {
      document.documentElement.classList.toggle(
        'dark',
        preference === 'dark' ||
          (preference === 'system' && mediaQuery.matches),
      )
    }

    updateTheme()
    if (preference !== 'system') return

    mediaQuery.addEventListener('change', updateTheme)
    return () => mediaQuery.removeEventListener('change', updateTheme)
  }, [preference])

  const updatePreference = (nextPreference: ThemePreference) => {
    window.localStorage.setItem(THEME_STORAGE_KEY, nextPreference)
    setPreference(nextPreference)
  }

  return (
    <ThemeContext.Provider
      value={{ preference, setPreference: updatePreference }}
    >
      {children}
    </ThemeContext.Provider>
  )
}

export function useThemePreference(): ThemePreference {
  const context = useContext(ThemeContext)
  return context?.preference ?? 'system'
}

export function ThemeSwitcher() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('ThemeSwitcher must be rendered inside ThemeProvider')
  }

  const { preference, setPreference } = context
  const CurrentIcon =
    themeOptions.find((option) => option.value === preference)?.Icon ?? Monitor

  return (
    <details className="relative">
      <summary
        aria-label="مظهر الواجهة"
        className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 marker:content-none dark:text-zinc-300 dark:hover:bg-zinc-800 [&::-webkit-details-marker]:hidden"
      >
        <CurrentIcon aria-hidden="true" className="h-5 w-5" />
      </summary>
      <div className="absolute end-0 top-full z-50 mt-2 w-44 rounded-xl border border-border bg-card p-2 text-card-foreground shadow-lg">
        <p className="px-3 py-2 text-sm font-medium">مظهر الواجهة</p>
        <div className="flex flex-col gap-1">
          {themeOptions.map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={preference === value}
              onClick={(event) => {
                setPreference(value)
                const menu = event.currentTarget.closest('details')
                if (menu) menu.open = false
              }}
              className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                preference === value
                  ? 'bg-teal-700 text-white hover:bg-teal-800'
                  : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800'
              }`}
            >
              <Icon aria-hidden="true" className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </div>
    </details>
  )
}

function isThemePreference(value: string | null): value is ThemePreference {
  return value === 'light' || value === 'system' || value === 'dark'
}
