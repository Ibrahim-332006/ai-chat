import { useState } from 'react'
import { login, register } from './api'
import './Auth.css'

export default function Auth({ onAuth }) {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const isLogin = mode === 'login'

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

  return (
    <div className="auth">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-brand">
          <img src="/ibo.svg" alt="" width="40" height="40" />
          <span>IBO</span>
        </div>
        <h1>{isLogin ? 'Log in' : 'Create account'}</h1>

        <input
          type="email"
          placeholder="Email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          type="password"
          placeholder="Password"
          autoComplete={isLogin ? 'current-password' : 'new-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={isLogin ? undefined : 8}
          required
        />
        {!isLogin && <small>At least 8 characters.</small>}

        {error && <div className="error">{error}</div>}

        <button type="submit" disabled={busy}>
          {isLogin ? 'Log in' : 'Sign up'}
        </button>

        <button type="button" className="link" onClick={switchMode}>
          {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Log in'}
        </button>
      </form>
    </div>
  )
}