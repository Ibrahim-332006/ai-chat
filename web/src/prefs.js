// Text size and message spacing from Settings → General.
// Saved in this browser only: the server has no field for them
export const FONT_SIZES = ['small', 'default', 'large']
export const DENSITIES = ['comfortable', 'compact']

const PREFS = {
  fontSize: { key: 'axi-font-size', options: FONT_SIZES, fallback: 'default' },
  density: { key: 'axi-density', options: DENSITIES, fallback: 'comfortable' },
}

// The saved choice; anything unknown or missing means the default
export function getPref(name) {
  const { key, options, fallback } = PREFS[name]
  try {
    const saved = localStorage.getItem(key)
    return options.includes(saved) ? saved : fallback
  } catch {
    return fallback
  }
}

// The default removes the attribute, so the normal CSS applies
function applyPref(name, value) {
  const root = document.documentElement
  if (value === PREFS[name].fallback) delete root.dataset[name]
  else root.dataset[name] = value
}

export function setPref(name, value) {
  const { key, options, fallback } = PREFS[name]
  const next = options.includes(value) ? value : fallback
  try {
    if (next === fallback) localStorage.removeItem(key)
    else localStorage.setItem(key, next)
  } catch {
    // Storage can be blocked (e.g. private mode); the choice still applies for this visit
  }
  applyPref(name, next)
}

// Called once before the first render, like applyTheme
export function applyPrefs() {
  for (const name of Object.keys(PREFS)) applyPref(name, getPref(name))
}
