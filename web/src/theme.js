const THEME_KEY = 'ibo-theme'
export const THEMES = ['system', 'light', 'dark']

// The saved Appearance choice; anything unknown or missing means "system"
export function getTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    return THEMES.includes(saved) ? saved : 'system'
  } catch {
    return 'system'
  }
}

// "system" removes the attribute, so index.css follows prefers-color-scheme
export function applyTheme(theme) {
  const root = document.documentElement
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme
  else delete root.dataset.theme
}

export function setTheme(theme) {
  const value = THEMES.includes(theme) ? theme : 'system'
  try {
    if (value === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, value)
  } catch {
    // Storage can be blocked (e.g. private mode); the choice still applies for this visit
  }
  applyTheme(value)
}

// "system" has no fixed answer, so ask the OS what it is showing right now
export function isDarkTheme(theme) {
  if (theme === 'dark') return true
  if (theme === 'light') return false
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
}