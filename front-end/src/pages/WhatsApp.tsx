import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  Bell,
  Home,
  LoaderCircle,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  History,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
  X,
  UserCog,
} from 'lucide-react'
import * as QRCode from 'qrcode'
import Logo from '../components/Logo'
import { useAuth } from '../context/AuthContext'

const navItems: Array<{ label: string; to?: string; icon: any; key: string; adminOnly?: boolean }> = [
  { label: 'Visão geral', icon: Home, to: '/dashboard', key: 'dashboard' },
  { label: 'Clientes', icon: Users, to: '/clientes', key: 'clientes' },
  { label: 'Produtos', icon: Package, to: '/produtos', key: 'produtos' },
  { label: 'Vendas', icon: ShoppingBag, to: '/vendas', key: 'vendas' },
  { label: 'WhatsApp', icon: MessageCircle, to: '/whatsapp', key: 'whatsapp' },
  { label: 'Financeiro', icon: Wallet, to: '/financeiro', key: 'financeiro' },
  { label: 'Usuários', icon: UserCog, to: '/usuarios', key: 'usuarios', adminOnly: true },
  { label: 'Logs', icon: History, to: '/logs', key: 'logs', adminOnly: true },
  { label: 'Relatórios', icon: TrendingUp, key: 'relatorios' },
  { label: 'Configurações', icon: Settings, key: 'configuracoes' },
]

function apiBaseUrl() {
  const raw = (import.meta as any).env?.VITE_API_BASE_URL as string | undefined
  return (raw && raw.trim()) || 'http://localhost:8000'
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

async function requestJson<T>(
  path: string,
  opts: { method: 'GET' | 'POST'; token: string; body?: unknown },
): Promise<T> {
  const res = await fetch(`${apiBaseUrl()}${path}`, {
    method: opts.method,
    headers: {
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${opts.token}`,
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: 'include',
  })
  const data = (await res.json().catch(() => ({}))) as any
  if (!res.ok) throw new ApiRequestError(String(data?.error || 'request_failed'), res.status)
  return data as T
}

function initialsFromName(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

type WhatsAppStatusResponse = { ok: true; state: string }
type WhatsAppQrResponse = { qr: string | null }

export default function WhatsApp() {
  const { user, logout, token } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const [status, setStatus] = useState<{ state: string } | null>(null)
  const [statusLoading, setStatusLoading] = useState(false)
  const [statusError, setStatusError] = useState<string | null>(null)

  const [qrText, setQrText] = useState<string | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [qrLoading, setQrLoading] = useState(false)
  const [qrLoadedOnce, setQrLoadedOnce] = useState(false)
  const [qrError, setQrError] = useState<string | null>(null)

  const [to, setTo] = useState('')
  const [message, setMessage] = useState('')
  const [sendLoading, setSendLoading] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [sendResult, setSendResult] = useState<'sent' | 'queued' | null>(null)

  const initials = initialsFromName(user?.name || 'U')

  const loadStatus = useCallback(async () => {
    if (!token) return
    setStatusLoading(true)
    setStatusError(null)
    try {
      const data = await requestJson<WhatsAppStatusResponse>('/api/whatsapp/status', {
        method: 'GET',
        token,
      })
      setStatus({ state: String(data.state || '') })
    } catch (err) {
      const code = String((err as any)?.code || '')
      const status = Number((err as any)?.status || 0)
      if (code === 'unauthorized' || status === 401 || status === 403) {
        logout()
        navigate('/login', { replace: true })
        return
      }
      if (status === 502 || status === 503) {
        setStatus({ state: 'offline' })
        setStatusError('Serviço do WhatsApp está offline.')
        return
      }
      setStatus({ state: 'offline' })
      setStatusError('Serviço do WhatsApp está offline.')
    } finally {
      setStatusLoading(false)
    }
  }, [token, logout, navigate])

  const loadQr = useCallback(async () => {
    if (!token) return
    setQrLoading(true)
    setQrError(null)
    try {
      const data = await requestJson<WhatsAppQrResponse>('/api/whatsapp/qr', {
        method: 'GET',
        token,
      })
      const txt = data?.qr ? String(data.qr) : null
      setQrText(txt)
      if (txt) {
        const url = await QRCode.toDataURL(txt, { width: 420, margin: 1, errorCorrectionLevel: 'M' })
        setQrDataUrl(url)
      } else {
        setQrDataUrl(null)
      }
    } catch (err) {
      const code = String((err as any)?.code || '')
      const status = Number((err as any)?.status || 0)
      if (code === 'unauthorized' || status === 401 || status === 403) {
        logout()
        navigate('/login', { replace: true })
        return
      }
      setQrText(null)
      setQrDataUrl(null)
      setQrError('Serviço do WhatsApp está offline.')
    } finally {
      setQrLoading(false)
      setQrLoadedOnce(true)
    }
  }, [token, logout, navigate])

  const refresh = useCallback(async () => {
    await loadStatus()
    await loadQr()
  }, [loadStatus, loadQr])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    if (!token) return
    if (String(status?.state || '').toLowerCase() === 'open') return
    const intervalId = window.setInterval(() => {
      void loadStatus()
      void loadQr()
    }, 5000)
    return () => {
      window.clearInterval(intervalId)
    }
  }, [token, status?.state, loadStatus, loadQr])

  const canSend = useMemo(() => {
    const toDigits = to.replace(/\D/g, '')
    return !!token && toDigits.length >= 8 && message.trim().length > 0
  }, [token, to, message])

  const statusUi = useMemo(() => {
    const raw = String(status?.state || '').trim().toLowerCase()
    const tone = (() => {
      if (statusLoading) return 'progress'
      if (raw === 'open') return 'ok'
      if (raw === 'connecting' || raw === 'starting') return 'progress'
      if (raw === 'offline') return 'bad'
      if (raw === 'close' || raw === 'closed') return 'neutral'
      return 'neutral'
    })()
    const label = (() => {
      if (statusLoading) return 'Carregando'
      if (!raw) return 'Desconhecido'
      if (raw === 'open') return 'Conectado'
      if (raw === 'connecting') return 'Conectando'
      if (raw === 'close' || raw === 'closed') return 'Desconectado'
      if (raw === 'starting') return 'Iniciando'
      if (raw === 'offline') return 'Offline'
      return raw
    })()
    const hint = (() => {
      if (statusLoading) return 'Obtendo status do serviço…'
      if (raw === 'open') return 'Conectado. Você pode enviar mensagens.'
      if (raw === 'connecting' || raw === 'starting')
        return 'Aguardando conexão… escaneie o QR Code no celular.'
      if (raw === 'offline') return 'Serviço do WhatsApp está offline.'
      return 'Não conectado. Escaneie o QR Code abaixo no celular.'
    })()
    return { label, hint, tone }
  }, [status?.state, statusLoading])

  const onSend = async (e: FormEvent) => {
    e.preventDefault()
    if (!token) return
    setSendLoading(true)
    setSendError(null)
    setSendResult(null)
    try {
      const res = await requestJson<{ ok: true; delivery?: 'sent' | 'queued' }>('/api/whatsapp/send', {
        method: 'POST',
        token,
        body: { to, text: message },
      })
      setSendResult(res.delivery === 'sent' ? 'sent' : 'queued')
      setMessage('')
    } catch (err) {
      const code = String((err as any)?.code || '')
      const status = Number((err as any)?.status || 0)
      if (code === 'unauthorized' || status === 401) {
        logout()
        navigate('/login', { replace: true })
        return
      }
      if (code === 'not_connected' || status === 503) {
        setSendError('WhatsApp ainda não está conectado. Escaneie o QR Code primeiro.')
      } else if (code === 'not_on_whatsapp' || status === 400) {
        setSendError('Esse número não parece ter WhatsApp.')
      } else if (code === 'whatsapp_gateway_unauthorized') {
        setSendError('Falha de autenticação com o serviço do WhatsApp. Verifique o WHATSAPP_SHARED_SECRET no backend e no serviço.')
      } else if (code === 'whatsapp_service_unreachable' || status === 502) {
        setSendError('Serviço do WhatsApp está offline ou inacessível no momento.')
      } else {
        setSendError('Não foi possível enviar a mensagem.')
      }
    } finally {
      setSendLoading(false)
      void loadStatus()
    }
  }

  return (
    <div data-testid="whatsapp-page" className="flex min-h-screen bg-slate-50">
      <aside
        data-testid="app-sidebar"
        className={`fixed inset-y-0 left-0 z-40 w-64 transform border-r border-slate-200 bg-white p-5 transition lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between">
          <Logo />
          <button
            data-testid="app-sidebar-close-btn"
            className="lg:hidden text-slate-500"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav data-testid="app-sidebar-nav" className="mt-8 space-y-1">
          {navItems.filter(item => !item.adminOnly || user?.role === 'super_admin').map(({ label, icon: Icon, to, key }) =>
            to ? (
              <NavLink
                key={label}
                to={to}
                data-testid={`app-nav-link-${key}`}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-agro-50 text-agro-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ) : (
              <button
                key={label}
                type="button"
                data-testid={`app-nav-link-${key}-disabled`}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-400"
                disabled
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ),
          )}
        </nav>
      </aside>

      {sidebarOpen && (
        <div
          data-testid="app-sidebar-backdrop"
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="flex flex-1 flex-col">
        <header
          data-testid="app-header"
          className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/80 px-5 py-3 backdrop-blur"
        >
          <div className="flex items-center gap-3">
            <button
              data-testid="app-sidebar-open-btn"
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="whatsapp-global-search"
                data-testid="app-global-search-input"
                className="input w-80 pl-10"
                placeholder="Buscar..."
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              data-testid="app-notifications-btn"
              className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100"
            >
              <Bell className="h-5 w-5" />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
            </button>
            <div
              data-testid="app-user-info"
              className="hidden items-center gap-3 rounded-xl border border-slate-200 px-2.5 py-1.5 sm:flex"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-agro-600 text-xs font-bold text-white">
                {initials}
              </div>
              <div className="leading-tight">
                <p data-testid="app-user-name" className="text-sm font-semibold text-slate-900">
                  {user?.name}
                </p>
                <p data-testid="app-user-company" className="text-xs text-slate-500">
                  {user?.company || user?.email}
                </p>
              </div>
            </div>
            <button
              data-testid="app-logout-btn"
              onClick={logout}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
              title="Sair"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main data-testid="whatsapp-main" className="flex-1 space-y-6 p-5 lg:p-8">
          <section
            data-testid="whatsapp-header-section"
            className="flex items-center justify-between gap-4"
          >
            <div>
              <h1
                data-testid="whatsapp-page-title"
                className="text-xl font-semibold text-slate-900"
              >
                WhatsApp
              </h1>
              <p className="text-sm text-slate-500">Conexão e envio de mensagens pelo painel (Em construção)</p>
            </div>
            <button
              id="whatsapp-refresh-btn"
              data-testid="whatsapp-refresh-btn"
              className="btn-ghost border border-slate-200"
              onClick={() => void refresh()}
              disabled={statusLoading || qrLoading}
            >
              <RefreshCw className="h-4 w-4" />
              Atualizar
            </button>
          </section>

          {(statusError || qrError) && (
            <div
              data-testid="whatsapp-error-banner"
              role="alert"
              className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800"
            >
              {statusError || qrError}
            </div>
          )}

          <section className="grid grid-cols-1 gap-4">
            <div data-testid="whatsapp-qr-card" className="card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">QR Code</h3>
                  <p className="text-sm text-slate-500">Para conectar o número</p>
                </div>
                <button
                  id="whatsapp-refresh-qr-btn"
                  data-testid="whatsapp-refresh-qr-btn"
                  type="button"
                  className="btn-ghost border border-slate-200"
                  onClick={() => void loadQr()}
                  disabled={qrLoading}
                >
                  <RefreshCw className="h-4 w-4" />
                  QR
                </button>
              </div>

              <div
                data-testid="whatsapp-status-box"
                data-status-state={String(status?.state || '').toLowerCase() || 'unknown'}
                data-status-tone={statusUi.tone}
                className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
              >
                <p className="text-sm font-semibold text-slate-900">
                  Status:{' '}
                  <span
                    data-testid="whatsapp-status-label"
                    className={
                      statusUi.tone === 'ok'
                        ? 'text-emerald-700'
                        : statusUi.tone === 'progress'
                          ? 'text-agro-700'
                          : statusUi.tone === 'bad'
                            ? 'text-rose-700'
                            : 'text-slate-700'
                    }
                  >
                    {statusUi.label}
                  </span>
                </p>
                <p data-testid="whatsapp-status-hint" className="mt-1 text-sm text-slate-600">
                  {statusUi.hint}
                </p>
              </div>

              <div className="mt-4 flex flex-col items-center justify-center gap-3">
                {String(status?.state || '').toLowerCase() === 'open' ? null : qrLoading || !qrLoadedOnce ? (
                  <div
                    data-testid="whatsapp-qr-loading"
                    className="flex flex-col items-center justify-center gap-2 text-slate-500"
                  >
                    <LoaderCircle className="h-10 w-10 animate-spin text-agro-600" />
                    <div className="text-sm font-medium">Carregando</div>
                  </div>
                ) : qrDataUrl ? (
                  <img
                    data-testid="whatsapp-qr-image"
                    src={qrDataUrl}
                    alt="QR Code do WhatsApp"
                    className="h-72 w-72 rounded-xl border border-slate-200 bg-white p-3"
                  />
                ) : null}
              </div>
            </div>
          </section>

          <section data-testid="whatsapp-send-card" className="card">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Enviar mensagem</h3>
                <p className="text-sm text-slate-500">Atendimento manual pelo painel</p>
              </div>
              {sendResult === 'sent' && (
                <span
                  data-testid="whatsapp-send-result-sent"
                  className="text-sm font-semibold text-emerald-700"
                >
                  Enviado
                </span>
              )}
              {sendResult === 'queued' && (
                <span
                  data-testid="whatsapp-send-result-queued"
                  className="text-sm font-semibold text-amber-700"
                >
                  Enfileirado
                </span>
              )}
            </div>

            {sendError && (
              <div
                data-testid="whatsapp-send-error"
                role="alert"
                className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800"
              >
                {sendError}
              </div>
            )}

            <form
              id="whatsapp-send-form"
              data-testid="whatsapp-send-form"
              onSubmit={(e) => void onSend(e)}
              className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-6"
            >
              <div className="lg:col-span-2">
                <label
                  className="text-sm font-medium text-slate-700"
                  htmlFor="whatsapp-send-to"
                >
                  Número
                </label>
                <input
                  id="whatsapp-send-to"
                  name="to"
                  data-testid="whatsapp-send-to-input"
                  className="input mt-1 w-full"
                  placeholder="55 11 99999-9999"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </div>
              <div className="lg:col-span-4">
                <label
                  className="text-sm font-medium text-slate-700"
                  htmlFor="whatsapp-send-message"
                >
                  Mensagem
                </label>
                <input
                  id="whatsapp-send-message"
                  name="message"
                  data-testid="whatsapp-send-message-input"
                  className="input mt-1 w-full"
                  placeholder="Digite a mensagem..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </div>
              <div className="lg:col-span-6 flex justify-end">
                <button
                  id="whatsapp-send-submit-btn"
                  data-testid="whatsapp-send-submit-btn"
                  className="btn-primary"
                  type="submit"
                  disabled={!canSend || sendLoading}
                >
                  <Send className="h-4 w-4" />
                  {sendLoading ? 'Enviando…' : 'Enviar'}
                </button>
              </div>
            </form>
          </section>
        </main>
      </div>
    </div>
  )
}
