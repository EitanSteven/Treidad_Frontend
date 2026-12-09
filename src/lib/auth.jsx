import { useCallback, useEffect, useState } from 'react'
import { loginWriter } from '../api/notes'
import { AuthContext } from './authContext'

const AUTH_STORAGE_KEY = 'treidad_writer_auth'

function readStoredAuth() {
  if (typeof window === 'undefined') return { token: null, user: null }
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return { token: null, user: null }
    const parsed = JSON.parse(raw)
    if (!parsed?.token) return { token: null, user: null }
    return { token: parsed.token, user: parsed.user || null }
  } catch {
    return { token: null, user: null }
  }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => readStoredAuth())

  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === AUTH_STORAGE_KEY) {
        setAuth(readStoredAuth())
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  const login = useCallback(async ({ email, password }) => {
    const data = await loginWriter({ email, password })
    const nextAuth = {
      token: data?.token || null,
      user: data?.user || null,
    }
    if (!nextAuth.token) {
      throw new Error('La respuesta de autenticación no incluyó un token válido.')
    }
    try {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextAuth))
    } catch {
      // Ignorar errores de almacenamiento
    }
    setAuth(nextAuth)
    return nextAuth
  }, [])

  const logout = useCallback(() => {
    try {
      window.localStorage.removeItem(AUTH_STORAGE_KEY)
    } catch {
      // Ignorar errores de almacenamiento
    }
    setAuth({ token: null, user: null })
  }, [])

  return (
    <AuthContext.Provider
      value={{
        token: auth.token,
        user: auth.user,
        isAuthenticated: Boolean(auth.token),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
