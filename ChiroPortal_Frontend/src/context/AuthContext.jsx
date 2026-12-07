import { createContext, useContext, useEffect, useState } from 'react'
import { authApi, TOKEN_KEY, USER_KEY } from '../utils/api'

const AuthContext = createContext(null)
const EMPTY_SESSION = { token: null, user: null, checking: false }
function clearStoredSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}
function normalizedUser(data) {
  return { id: data.id, email: data.email, firstName: data.firstName, lastName: data.lastName, role: data.roleName }
}
export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => {
    const token = localStorage.getItem(TOKEN_KEY)
    return { token, user: null, checking: Boolean(token) }
  })
  useEffect(() => {
    const invalidate = () => { clearStoredSession(); setSession(EMPTY_SESSION) }
    window.addEventListener('space-chiro:unauthorized', invalidate)
    return () => window.removeEventListener('space-chiro:unauthorized', invalidate)
  }, [])
  // Stored browser values alone never grant booking access after refresh.
  useEffect(() => {
    if (!session.token) return
    let alive = true
    authApi.me().then((data) => {
      if (!alive) return
      const user = normalizedUser(data)
      localStorage.setItem(USER_KEY, JSON.stringify(user))
      setSession((current) => ({ ...current, user, checking: false }))
    }).catch(() => {
      if (!alive) return
      clearStoredSession()
      setSession(EMPTY_SESSION)
    })
    let expiryTimer
    try {
      const payload = JSON.parse(atob(session.token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')))
      if (payload.exp) expiryTimer = setTimeout(() => {
        if (alive) { clearStoredSession(); setSession(EMPTY_SESSION) }
      }, Math.max(0, payload.exp * 1000 - Date.now()))
    } catch { /* The server verifies malformed tokens through /auth/me. */ }
    return () => { alive = false; clearTimeout(expiryTimer) }
  }, [session.token])
  const login = async (email, password) => {
    const data = await authApi.login(email, password)
    const user = normalizedUser(data)
    localStorage.setItem(TOKEN_KEY, data.token)
    localStorage.setItem(USER_KEY, JSON.stringify(user))
    setSession({ token: data.token, user, checking: false })
    return user
  }
  const logout = () => { clearStoredSession(); setSession(EMPTY_SESSION) }
  return <AuthContext.Provider value={{ ...session, login, logout, isAuthenticated: Boolean(session.user && session.token && !session.checking) }}>{children}</AuthContext.Provider>
}
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)
