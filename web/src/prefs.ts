// Text size and message spacing from Settings → General.
// Saved in this browser only: the server has no field for them
export const FONT_SIZES = ['small', 'default', 'large'] as const
export const DENSITIES = ['comfortable', 'compact'] as const

export type FontSize = (typeof FONT_SIZES)[number]
export type Density = (typeof DENSITIES)[number]

// Each preference name and the values it can hold
interface PrefValues {
  fontSize: FontSize
  density: Density
}
export type PrefName = keyof PrefValues

// For each name: its storage key, its allowed values, and its default
const PREFS: {
  [K in PrefName]: { key: string; options: readonly PrefValues[K][]; fallback: PrefValues[K] }
} = {
  fontSize: { key: 'axi-font-size', options: FONT_SIZES, fallback: 'default' },
  density: { key: 'axi-density', options: DENSITIES, fallback: 'comfortable' },
}

const PREF_NAMES = Object.keys(PREFS) as PrefName[]

// A type guard, like isTheme in theme.ts, for any list of allowed values
function isOption<T extends string>(options: readonly T[], value: unknown): value is T {
  return (options as readonly unknown[]).includes(value)
}

// The saved choice; anything unknown or missing means the default
export function getPref<K extends PrefName>(name: K): PrefValues[K] {
  const { key, options, fallback } = PREFS[name]
  try {
    const saved = localStorage.getItem(key)
    return isOption(options, saved) ? saved : fallback
  } catch {
    return fallback
  }
}

// The default removes the attribute, so the normal CSS applies
function applyPref(name: PrefName, value: string): void {
  const root = document.documentElement
  if (value === PREFS[name].fallback) delete root.dataset[name]
  else root.dataset[name] = value
}

// Takes any string: Settings is still .jsx, so nothing checks what it passes yet
export function setPref(name: PrefName, value: string): void {
  const { key, options, fallback } = PREFS[name]
  const next = isOption(options, value) ? value : fallback
  try {
    if (next === fallback) localStorage.removeItem(key)
    else localStorage.setItem(key, next)
  } catch {
    // Storage can be blocked (e.g. private mode); the choice still applies for this visit
  }
  applyPref(name, next)
}

// Called once before the first render, like applyTheme
export function applyPrefs(): void {
  for (const name of PREF_NAMES) applyPref(name, getPref(name))
}