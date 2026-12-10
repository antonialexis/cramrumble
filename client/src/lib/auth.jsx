import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"

import { fetchMe, loginUser, registerUser } from "@/lib/api"

const TOKEN_KEY = "cramrumble.token"
const AuthContext = createContext(null)

function readStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

function storeToken(token, remember) {
  try {
    localStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(TOKEN_KEY)
    if (token) (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token)
  } catch {
    /* storage blocked: the session lasts until reload */
  }
}

/**
 * Holds the signed-in user. The JWT (7-day expiry, SPEC §1) is kept in
 * localStorage when "Keep me signed in" is ticked, otherwise for the tab only.
 */
export function AuthProvider({ children }) {
  const [token, setToken] = useState(readStoredToken)
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState(() => (readStoredToken() ? "checking" : "guest"))

  useEffect(() => {
    if (!token || user) return
    let cancelled = false
    fetchMe(token)
      .then(({ user: me }) => {
        if (cancelled) return
        setUser(me)
        setStatus("authed")
      })
      .catch((err) => {
        if (cancelled) return
        if (err.code === "UNAUTHORIZED") {
          storeToken(null)
          setToken(null)
        }
        setStatus("guest")
      })
    return () => {
      cancelled = true
    }
  }, [token, user])

  const accept = useCallback(({ token: t, user: u }, remember) => {
    storeToken(t, remember)
    setToken(t)
    setUser(u)
    setStatus("authed")
    return u
  }, [])

  const login = useCallback(
    async ({ email, password, remember = true }) => accept(await loginUser({ email, password }), remember),
    [accept],
  )

  const register = useCallback(
    async ({ username, email, password }) => accept(await registerUser({ username, email, password }), true),
    [accept],
  )

  const logout = useCallback(() => {
    storeToken(null)
    setToken(null)
    setUser(null)
    setStatus("guest")
  }, [])

  const value = useMemo(
    () => ({ user, token, status, login, register, logout }),
    [user, token, status, login, register, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>")
  return ctx
}
