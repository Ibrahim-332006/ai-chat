import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import Root from './Root.jsx'
import { applyTheme, getTheme } from './theme'
import { applyPrefs } from './prefs'

// Apply the saved Appearance choice before the first render, so the login page uses it too
applyTheme(getTheme())
// Text size and message spacing from Settings → General
applyPrefs()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
