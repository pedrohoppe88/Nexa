import { Navigate, Route, Routes } from 'react-router-dom'
import { useCallback, useEffect, useState } from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Clients from './pages/Clients'
import Products from './pages/Products'
import InventoryAlerts from './pages/InventoryAlerts'
import Expedicao from './pages/Expedicao'
import PortalB2B from './pages/PortalB2B'
import Sales from './pages/Sales'
import Finance from './pages/Finance'
import Plans from './pages/Plans'
import WhatsApp from './pages/WhatsApp'
import Logs from './pages/Logs'
import Users from './pages/Users'
import Status from './pages/Status'
import ProtectedRoute from './components/ProtectedRoute'
import ErrorBoundary from './components/ErrorBoundary'
import ErrorScreen from './components/ErrorScreen'
import Logo from './components/Logo'
import { useAuth } from './context/AuthContext'

function homePath(accountType?: 'company' | 'buyer') {
  return accountType === 'buyer' ? '/portal-b2b' : '/dashboard'
}

function apiBaseUrl() {
  const raw = (import.meta as any).env?.VITE_API_BASE_URL as string | undefined
  const trimmed = (raw && raw.trim()) || ''
  return trimmed.replace(/\/+$/, '')
}

export default function App() {
  const { user, isAuthLoading, authUnavailable, retrySession } = useAuth()
  const [backendStatus, setBackendStatus] = useState<'checking' | 'ok' | 'down'>('checking')
  const [retrying, setRetrying] = useState(false)

  const checkBackend = useCallback(async () => {
    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), 4500)

    try {
      const res = await fetch(`${apiBaseUrl()}/api/health`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: controller.signal,
      })
      setBackendStatus(res.ok ? 'ok' : 'down')
    } catch {
      setBackendStatus('down')
    } finally {
      window.clearTimeout(timeoutId)
    }
  }, [])

  useEffect(() => {
    setBackendStatus('checking')
    checkBackend().catch(() => {})
  }, [checkBackend])

  useEffect(() => {
    if (backendStatus !== 'down') return
    const id = window.setInterval(() => {
      checkBackend().catch(() => {})
    }, 15000)
    return () => {
      window.clearInterval(id)
    }
  }, [backendStatus, checkBackend])

  if (isAuthLoading || (user && backendStatus === 'checking')) {
    // Minimal loader screen — same light bg as the error pages, but
    // no big code / no illustration to avoid flashing on every refresh.
    return (
      <div className="error-bg flex min-h-full flex-col items-center justify-center px-6 py-10">
        <Logo />
        <div className="mt-8 flex items-center gap-2 text-sm font-medium text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-agro-600" />
          Verificando o sistema...
        </div>
      </div>
    )
  }

  if (authUnavailable) {
    return (
      <ErrorScreen
        code={503}
        title="Não foi possível verificar sua sessão"
        subtitle="Sua sessão não foi encerrada. Verifique a conexão e tente novamente."
        actions={
          <button type="button" className="btn-primary" onClick={retrySession}>
            <RefreshCw className="h-4 w-4" />
            Tentar novamente
          </button>
        }
      />
    )
  }

  if (user && backendStatus === 'down') {
    const retry = () => {
      setRetrying(true)
      setBackendStatus('checking')
      checkBackend()
        .catch(() => {})
        .finally(() => setRetrying(false))
    }

    return (
      <ErrorScreen
        code={503}
        title="Sistema em manutenção"
        subtitle="No momento não conseguimos nos conectar ao backend. Estamos trabalhando para resolver."
        actions={
          <button type="button" className="btn-primary" disabled={retrying} onClick={retry}>
            <RefreshCw className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`} />
            Tentar novamente
          </button>
        }
        footer={
          <div className="rounded-2xl border border-slate-200 bg-white/70 p-4 text-sm text-slate-600 shadow-sm">
            <div className="font-semibold text-slate-800">O que você pode fazer</div>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Verifique sua conexão com a internet.</li>
              <li>Tente novamente em alguns instantes.</li>
              <li>Se persistir, acione o suporte para verificar a indisponibilidade.</li>
            </ul>
          </div>
        }
      />
    )
  }

  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/" element={user ? <Navigate to={homePath(user.accountType)} replace /> : <Landing />} />
        <Route path="/login" element={user ? <Navigate to={homePath(user.accountType)} replace /> : <Login />} />
        <Route path="/portal-b2b/login" element={user ? <Navigate to={homePath(user.accountType)} replace /> : <Login clientPortal />} />
        <Route path="/register" element={user ? <Navigate to={homePath(user.accountType)} replace /> : <Register />} />
        <Route path="/status/:code" element={<Status />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/clientes"
          element={
            <ProtectedRoute>
              <Clients />
            </ProtectedRoute>
          }
        />
        <Route
          path="/produtos"
          element={
            <ProtectedRoute>
              <Products />
            </ProtectedRoute>
          }
        />
        <Route
          path="/alertas"
          element={
            <ProtectedRoute>
              <InventoryAlerts />
            </ProtectedRoute>
          }
        />
        <Route
          path="/expedicao"
          element={
            <ProtectedRoute>
              <Expedicao />
            </ProtectedRoute>
          }
        />
        <Route
          path="/portal-b2b"
          element={
            <ProtectedRoute accountType="buyer">
              <PortalB2B />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendas"
          element={
            <ProtectedRoute>
              <Sales />
            </ProtectedRoute>
          }
        />
        <Route
          path="/whatsapp"
          element={
            <ProtectedRoute>
              <WhatsApp />
            </ProtectedRoute>
          }
        />
        <Route
          path="/logs"
          element={
            <ProtectedRoute>
              <Logs />
            </ProtectedRoute>
          }
        />
        <Route
          path="/usuarios"
          element={
            <ProtectedRoute>
              <Users />
            </ProtectedRoute>
          }
        />
        <Route
          path="/financeiro/*"
          element={
            <ProtectedRoute>
              <Finance />
            </ProtectedRoute>
          }
        />
        <Route
          path="/planos"
          element={
            <ProtectedRoute>
              <Plans />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Status defaultCode={404} />} />
      </Routes>
    </ErrorBoundary>
  )
}
