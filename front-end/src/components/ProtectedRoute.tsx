import { Navigate } from 'react-router-dom'
import { ReactNode } from 'react'
import { useAuth } from '../context/AuthContext'

export default function ProtectedRoute({
  children,
  accountType = 'company',
}: {
  children: ReactNode
  accountType?: 'company' | 'buyer'
}) {
  const { user } = useAuth()
  const loginPath = accountType === 'buyer' ? '/portal-b2b/login' : '/login'
  const homePath = user?.accountType === 'buyer' ? '/portal-b2b' : '/dashboard'
  if (!user) return <Navigate to={loginPath} replace />
  if ((user.accountType || 'company') !== accountType) {
    return <Navigate to={homePath} replace />
  }
  return <>{children}</>
}
