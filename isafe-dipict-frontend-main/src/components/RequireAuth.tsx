import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function RequireAuth() {
  const { user, ready } = useAuth()
  const location = useLocation()

  if (!ready) return <div className="min-h-screen bg-surface" />
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  return <Outlet />
}
