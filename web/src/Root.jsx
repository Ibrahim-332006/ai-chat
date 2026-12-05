import { useEffect, useState } from 'react'
import App from './App'
import Auth from './Auth'
import { getToken, logout } from './api'

export default function Root() {
  const [loggedIn, setLoggedIn] = useState(() => Boolean(getToken()))

  // api.js fires this when the server says the token is no longer valid
  useEffect(() => {
    const onLogout = () => setLoggedIn(false)
    window.addEventListener('auth:logout', onLogout)
    return () => window.removeEventListener('auth:logout', onLogout)
  }, [])

  async function handleLogout() {
    await logout()
    setLoggedIn(false)
  }

  if (!loggedIn) return <Auth onAuth={() => setLoggedIn(true)} />
  return <App onLogout={handleLogout} />
}