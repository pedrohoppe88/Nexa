import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from 'react'

export type User = {
  id: number
  name: string
  email: string
  company?: string
  role: 'user' | 'super_admin'
  accountType?: 'company' | 'buyer'
  clientId?: number
}

type AuthContextValue = {
  user: User | null
  token: string | null
  login: (email: string, password: string) => Promise<User>
  register: (data: {
    name: string
    email: string
    company?: string
    password: string
    termsAccepted: boolean
    privacyAccepted: boolean
  }) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

const STORAGE_USER_KEY = 'nexa.auth.user'

function apiBaseUrl() {
  const raw = (import.meta as any).env?.VITE_API_BASE_URL as string | undefined
  return (raw && raw.trim()) || ''
}

class ApiRequestError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, status: number) {
    super(code)
    this.code = code
    this.status = status
  }
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}

function shouldRetry(err: unknown) {
  if (err instanceof ApiRequestError) {
    return (
      err.status === 503 ||
      err.status >= 500 ||
      err.code === 'server_error' ||
      err.code === 'service_unavailable'
    )
  }
  return err instanceof TypeError
}

async function postJson<T>(
  path: string,
  body: unknown,
  opts?: { retries?: number; retryDelayMs?: number },
): Promise<T> {
  const retries = Math.max(0, opts?.retries ?? 0)
  const retryDelayMs = Math.max(0, opts?.retryDelayMs ?? 250)

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(`${apiBaseUrl()}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        credentials: 'include',
      })
      const data = (await res.json().catch(() => ({}))) as any
      if (!res.ok) throw new ApiRequestError(String(data?.error || 'request_failed'), res.status)
      return data as T
    } catch (err) {
      if (attempt >= retries || !shouldRetry(err)) throw err
      await sleep(retryDelayMs * Math.pow(2, attempt))
    }
  }

  throw new Error('request_failed')
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem(STORAGE_USER_KEY)
    return raw ? (JSON.parse(raw) as User) : null
  })
  const [token, setToken] = useState<string | null>(null)

  useEffect(() => {
    if (user) localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user))
    else localStorage.removeItem(STORAGE_USER_KEY)
  }, [user])

  useEffect(() => {
    let cancelled = false
    postJson<{ accessToken: string; user: User }>('/api/auth/refresh', {}, { retries: 2 })
      .then((data) => {
        if (cancelled) return
        setToken(data.accessToken)
        setUser(data.user)
      })
      .catch(() => {
        if (cancelled) return
        setToken(null)
        setUser(null)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      login: async (email, password) => {
        const data = await postJson<{ accessToken: string; user: User }>(
          '/api/auth/login',
          { email, password },
          { retries: 1 },
        )
        setToken(data.accessToken)
        setUser(data.user)
        return data.user
      },
      register: async (data) => {
        const res = await postJson<{ accessToken: string; user: User }>('/api/auth/register', {
          name: data.name,
          company: data.company,
          email: data.email,
          password: data.password,
          termsAccepted: data.termsAccepted,
          privacyAccepted: data.privacyAccepted,
        })
        setToken(res.accessToken)
        setUser(res.user)
      },
      logout: () => {
        postJson('/api/auth/logout', {}).catch(() => {})
        setUser(null)
        setToken(null)
      },
    }),
    [user, token],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
