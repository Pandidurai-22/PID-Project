import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type AuthUser = {
  id: string
  name: string
  email: string
  avatar?: string
}

type StoredUser = AuthUser & { password: string }

type AuthContextValue = {
  user: AuthUser | null
  ready: boolean
  login: (email: string, password: string) => string | null
  register: (name: string, email: string, password: string, avatar?: string | null) => string | null
  logout: () => void
}

const USERS_KEY = 'isafe.auth.users'
const SESSION_KEY = 'isafe.auth.session'

const AuthContext = createContext<AuthContextValue | null>(null)

function readUsers(): StoredUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is StoredUser =>
        !!item &&
        typeof item === 'object' &&
        typeof (item as StoredUser).id === 'string' &&
        typeof (item as StoredUser).name === 'string' &&
        typeof (item as StoredUser).email === 'string' &&
        typeof (item as StoredUser).password === 'string',
    )
  } catch {
    return []
  }
}

function readSession(): AuthUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const user = parsed as AuthUser
    if (!user.id || !user.name || !user.email) return null
    const avatar = typeof user.avatar === 'string' && user.avatar ? user.avatar : undefined
    return { id: user.id, name: user.name, email: user.email, ...(avatar ? { avatar } : {}) }
  } catch {
    return null
  }
}

function toPublicUser(user: StoredUser): AuthUser {
  const avatar = typeof user.avatar === 'string' && user.avatar ? user.avatar : undefined
  return { id: user.id, name: user.name, email: user.email, ...(avatar ? { avatar } : {}) }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setUser(readSession())
    setReady(true)
  }, [])

  const value = useMemo<AuthContextValue>(() => {
    return {
      user,
      ready,
      login(email, password) {
        const normalized = email.trim().toLowerCase()
        const match = readUsers().find((item) => item.email === normalized && item.password === password)
        if (!match) return 'Email or password is incorrect.'
        const next = toPublicUser(match)
        localStorage.setItem(SESSION_KEY, JSON.stringify(next))
        setUser(next)
        return null
      },
      register(name, email, password, avatar) {
        const trimmedName = name.trim()
        const normalized = email.trim().toLowerCase()
        if (trimmedName.length < 2) return 'Enter your name.'
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return 'Enter a valid email address.'
        if (password.length < 6) return 'Password must be at least 6 characters.'
        const users = readUsers()
        if (users.some((item) => item.email === normalized)) return 'An account with this email already exists.'
        const next: StoredUser = {
          id: crypto.randomUUID(),
          name: trimmedName,
          email: normalized,
          password,
          ...(avatar ? { avatar } : {}),
        }
        localStorage.setItem(USERS_KEY, JSON.stringify([...users, next]))
        const session = toPublicUser(next)
        localStorage.setItem(SESSION_KEY, JSON.stringify(session))
        setUser(session)
        return null
      },
      logout() {
        localStorage.removeItem(SESSION_KEY)
        setUser(null)
      },
    }
  }, [ready, user])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
