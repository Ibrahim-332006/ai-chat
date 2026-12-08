import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import Root from './Root.jsx'
import { applyTheme, getTheme } from './theme'

// Apply the saved Appearance choice before the first render, so the login page uses it too
applyTheme(getTheme())

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
