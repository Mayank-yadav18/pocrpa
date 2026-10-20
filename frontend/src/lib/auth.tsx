import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, setUnauthorizedHandler, tokenStore } from './api'
import type { LoginResponse, Role, User } from '@/types'

interface AuthState {
  user: User | null
  loading: boolean
  login: (login: string, password: string) => Promise<void>
  logout: () => void
  refresh: () => Promise<void>
  hasRole: (...roles: Role[]) => boolean
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState<boolean>(!!tokenStore.get())

  const logout = useCallback(() => {
    if (tokenStore.get()) api.post('/api/auth/logout').catch(() => undefined)
    tokenStore.clear()
    setUser(null)
  }, [])

  const refresh = useCallback(async () => {
    setUser(await api.get<User>('/api/me'))
  }, [])

  useEffect(() => {
    // if the server says our token is no longer valid, drop back to the login page
    setUnauthorizedHandler(() => { tokenStore.clear(); setUser(null) })
    if (tokenStore.get()) {
      refresh().catch(() => tokenStore.clear()).finally(() => setLoading(false))
    }
  }, [refresh])

  const login = useCallback(async (loginId: string, password: string) => {
    const res = await api.post<LoginResponse>('/api/auth/login', { login: loginId, password })
    tokenStore.set(res.token)
    setUser(res.user)
  }, [])

  const value = useMemo<AuthState>(() => ({
    user, loading, login, logout, refresh,
    hasRole: (...roles) => !!user && roles.includes(user.role),
  }), [user, loading, login, logout, refresh])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
