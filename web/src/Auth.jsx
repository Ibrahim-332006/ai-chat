import { useState } from 'react'
import { login, register } from './api'
import './Auth.css'
import Logo from './Logo'
import { getTheme, setTheme } from './theme'

// "system" has no fixed answer, so ask the OS what it is showing right now
function isDarkTheme(theme) {
  if (theme === 'dark') return true
  if (theme === 'light') return false
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
}

export default function Auth({ onAuth }) {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [theme, setThemeChoice] = useState(getTheme)

  const isLogin = mode === 'login'
  const dark = isDarkTheme(theme)

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await (isLogin ? login : register)(email, password)
      onAuth()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function switchMode() {
    setMode(isLogin ? 'register' : 'login')
    setError('')
  }

  function toggleTheme() {
    const next = dark ? 'light' : 'dark'
    setTheme(next)
    setThemeChoice(next)
  }

  return (
    <div className="auth">
      <div className="auth-glow" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <button
        type="button"
        className="auth-theme"
        aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
        title={dark ? 'Light theme' : 'Dark theme'}
        onClick={toggleTheme}
      >
        {/* A new key on each switch replays the icon's turn animation */}
        <span key={dark ? 'sun' : 'moon'} className="auth-theme-icon" aria-hidden="true">
          {dark ? '☀' : '☾'}
        </span>
      </button>

      <form className="auth-card" onSubmit={submit}>
        <div className="auth-brand">
          <Logo size={48} />
          <span>AxI</span>
        </div>
        <p className="auth-tagline">Your AI chat assistant</p>

        {/* key={mode} remounts this part on Log in / Sign up, so its fade-in plays again.
            The switch button stays outside it, so it keeps keyboard focus */}
        <div className="auth-body" key={mode}>
          <h1>{isLogin ? 'Log in' : 'Create account'}</h1>

          <div className="auth-field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              placeholder="Enter your email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="auth-password">Password</label>
            <div className="password-wrap">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                aria-describedby={isLogin ? undefined : 'auth-password-hint'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={isLogin ? undefined : 8}
                required
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-controls="auth-password"
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            {!isLogin && <small id="auth-password-hint">At least 8 characters.</small>}
          </div>

          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" disabled={busy} aria-busy={busy}>
            {busy && <span className="auth-spinner" aria-hidden="true" />}
            {busy ? (isLogin ? 'Logging in…' : 'Creating account…') : isLogin ? 'Log in' : 'Sign up'}
          </button>
        </div>

        <button type="button" className="link" onClick={switchMode}>
          {isLogin ? "Don't have an account? " : 'Already have an account? '}
          <span>{isLogin ? 'Sign up' : 'Log in'}</span>
        </button>
      </form>
    </div>
  )
}