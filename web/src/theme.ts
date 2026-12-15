const THEME_KEY = 'ibo-theme'
export const THEMES = ['system', 'light', 'dark'] as const

// One of the three Appearance choices
export type Theme = (typeof THEMES)[number]

// A type guard: after it says yes, TypeScript knows the value is a Theme
function isTheme(value: unknown): value is Theme {
  return (THEMES as readonly unknown[]).includes(value)
}

// The saved Appearance choice; anything unknown or missing means "system"
export function getTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    return isTheme(saved) ? saved : 'system'
  } catch {
    return 'system'
  }
}

// "system" removes the attribute, so index.css follows prefers-color-scheme
export function applyTheme(theme: Theme): void {
  const root = document.documentElement
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme
  else delete root.dataset.theme
}

// Takes any string: the callers are still .jsx, so nothing checks what they pass yet
export function setTheme(theme: string): void {
  const value: Theme = isTheme(theme) ? theme : 'system'
  try {
    if (value === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, value)
  } catch {
    // Storage can be blocked (e.g. private mode); the choice still applies for this visit
  }
  applyTheme(value)
}

// "system" has no fixed answer, so ask the OS what it is showing right now
export function isDarkTheme(theme: Theme): boolean {
  if (theme === 'dark') return true
  if (theme === 'light') return false
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
}