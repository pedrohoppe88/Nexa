import { FormEvent, useEffect, useMemo, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Bell, Calendar, Home, LogOut, Menu, MessageCircle, Package, History, Plus, Search, Settings, ShoppingBag, Trash2, TrendingUp, Users, Wallet, X, UserCog } from 'lucide-react'
import Logo from '../components/Logo'
import { useAuth } from '../context/AuthContext'
import { clientsApi } from '../api/clients'
import { productsApi } from '../api/products'

type ClientSummary = {
  id: number
  name: string
  email: string
}

type Purchase = {
  id: number
  purchasedAt: string | null
  amountCents: number
  status: 'pendente' | 'pago' | 'cancelado'
  paymentMethodId: number | null
  installmentsCount: number
  items: Array<{ productId: number; quantity: number }>
  estimatedProfitCents: number
  notes?: string | null
}

type ProductOption = {
  id: number
  name: string
  unit: string
}

type PaymentMethod = {
  id: number
  name: string
  kind: string
  isActive: boolean
}

type SaleRow = {
  key: string
  clientId: number
  clientName: string
  purchaseId: number
  purchasedAt: string | null
  amountCents: number
  status: 'pendente' | 'pago' | 'cancelado'
  installmentsCount: number
  paymentMethodId: number | null
  estimatedProfitCents: number
  notes: string | null
}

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

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const dayTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' })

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

async function requestJson<T>(
  path: string,
  opts: { method: 'GET' | 'POST' | 'PUT' | 'DELETE'; token: string; body?: unknown },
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

function formatMoneyBRLFromCents(cents: number) {
  return money.format((Number.isFinite(cents) ? cents : 0) / 100)
}

function parseMoneyBRLToCents(raw: string) {
  const txt = (raw || '').trim()
  if (!txt) return null
  const normalized = txt.replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '')
  const value = Number(normalized)
  if (!Number.isFinite(value) || value < 0) return null
  return Math.round(value * 100)
}

function pad2(v: number) {
  return String(v).padStart(2, '0')
}

function dateKeyLocalFromIso(iso: string) {
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return ''
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

function monthKeyLocalFromIso(iso: string) {
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return ''
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`
}

function sortByPurchasedAtDesc(a: SaleRow, b: SaleRow) {
  const da = a.purchasedAt ? new Date(a.purchasedAt).getTime() : 0
  const db = b.purchasedAt ? new Date(b.purchasedAt).getTime() : 0
  if (db !== da) return db - da
  if (a.clientId !== b.clientId) return a.clientId - b.clientId
  return b.purchaseId - a.purchaseId
}

export default function Sales() {
  const { user, logout, token } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [clientFilter, setClientFilter] = useState<'todos' | number>('todos')
  const [clients, setClients] = useState<ClientSummary[]>([])
  const [sales, setSales] = useState<SaleRow[]>([])
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, pageSize: 50, totalItems: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [createTab, setCreateTab] = useState<'venda' | 'pagamento' | 'itens' | 'observacoes'>('venda')
  const [createClientId, setCreateClientId] = useState<number | null>(null)
  const [createAmount, setCreateAmount] = useState('')
  const [createWhen, setCreateWhen] = useState('')
  const [createStatus, setCreateStatus] = useState<Purchase['status']>('pago')
  const [createInstallmentsCount, setCreateInstallmentsCount] = useState('1')
  const [createPaymentMethodId, setCreatePaymentMethodId] = useState<number | null>(null)
  const [createItems, setCreateItems] = useState<Array<{ productId: number | null; quantity: string }>>([])
  const [createNotes, setCreateNotes] = useState('')
  const [createBusy, setCreateBusy] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [products, setProducts] = useState<ProductOption[]>([])
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([])

  function handleSessionExpired() {
    logout()
    navigate('/login', { replace: true })
  }

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(query), 300)
    return () => window.clearTimeout(timeout)
  }, [query])

  useEffect(() => {
    let cancelled = false
    if (!token) return

    setLoading(true)
    setPageError(null)

    const params = new URLSearchParams({ page: String(page), pageSize: '50' })
    if (debouncedQuery.trim()) params.set('q', debouncedQuery.trim())
    if (clientFilter !== 'todos') params.set('clientId', String(clientFilter))

    Promise.all([
      clientsApi.options(token),
      requestJson<{
        sales: Array<{
          id: number
          clientId: number
          clientName: string
          purchasedAt: string | null
          amountCents: number
          status: SaleRow['status']
          paymentMethodId: number | null
          installmentsCount: number
          estimatedProfitCents: number
          notes?: string | null
        }>
        pagination: { page: number; pageSize: number; totalItems: number; totalPages: number }
      }>(`/api/sales?${params.toString()}`, { method: 'GET', token }),
    ])
      .then(([clientOptions, salesResult]) => {
        if (cancelled) return
        setClients(clientOptions.options)
        setSales(
          salesResult.sales.map((sale) => ({
            key: `${sale.clientId}-${sale.id}`,
            clientId: sale.clientId,
            clientName: sale.clientName,
            purchaseId: sale.id,
            purchasedAt: sale.purchasedAt,
            amountCents: Number(sale.amountCents) || 0,
            status: sale.status,
            installmentsCount: Number(sale.installmentsCount) || 1,
            paymentMethodId: sale.paymentMethodId,
            estimatedProfitCents: Number(sale.estimatedProfitCents) || 0,
            notes: (sale.notes ?? null) as string | null,
          })),
        )
        setPagination(salesResult.pagination)
        setLoading(false)
      })
      .catch((err) => {
        if (cancelled) return
        setClients([])
        setSales([])
        setLoading(false)
        if (err instanceof ApiRequestError && (err.status === 401 || err.code === 'unauthorized')) {
          handleSessionExpired()
          return
        }
        if (err instanceof ApiRequestError && err.status === 403) {
          handleSessionExpired()
          return
        }
        if (err instanceof ApiRequestError && err.status === 429) {
          setPageError('Muitas requisições. Aguarde alguns instantes e tente novamente.')
          return
        }
        if (err instanceof ApiRequestError && err.status === 503) {
          navigate('/status/503', { replace: true, state: { from: location.pathname + location.search } })
          return
        }
        if (err instanceof ApiRequestError && err.status >= 500) {
          navigate(`/status/${err.status}`, { replace: true, state: { from: location.pathname + location.search } })
          return
        }
        setPageError('Não foi possível carregar as vendas.')
      })

    return () => {
      cancelled = true
    }
  }, [token, page, debouncedQuery, clientFilter])

  const filtered = sales

  const totals = useMemo(() => {
    const now = new Date()
    const todayKey = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
    const monthKey = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`

    let todayCents = 0
    let monthCents = 0
    let countToday = 0
    let countMonth = 0

    for (const s of sales) {
      if (!s.purchasedAt) continue
      const kDay = dateKeyLocalFromIso(s.purchasedAt)
      const kMonth = monthKeyLocalFromIso(s.purchasedAt)
      if (kDay === todayKey) {
        todayCents += s.amountCents
        countToday += 1
      }
      if (kMonth === monthKey) {
        monthCents += s.amountCents
        countMonth += 1
      }
    }

    return { todayCents, monthCents, countToday, countMonth }
  }, [sales])

  const initials = initialsFromName(user?.name || 'U')

  function openCreate() {
    setCreateOpen(true)
    setCreateTab('venda')
    setCreateError(null)
    if (clients.length && createClientId === null) setCreateClientId(clients[0].id)
    if (token) {
      productsApi.options(token)
        .then((res) => setProducts(res.options))
        .catch(() => setProducts([]))
      requestJson<{ paymentMethods: PaymentMethod[] }>('/api/finance/payment-methods', { method: 'GET', token })
        .then((res) => setPaymentMethods(Array.isArray(res.paymentMethods) ? res.paymentMethods : []))
        .catch(() => setPaymentMethods([]))
    }
    if (createItems.length === 0) setCreateItems([{ productId: null, quantity: '1' }])
  }

  function closeCreate() {
    if (createBusy) return
    setCreateOpen(false)
    setCreateTab('venda')
    setCreateError(null)
    setCreateAmount('')
    setCreateWhen('')
    setCreateStatus('pago')
    setCreateInstallmentsCount('1')
    setCreatePaymentMethodId(null)
    setCreateItems([])
    setCreateNotes('')
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (!token) return
    if (!createClientId) {
      setCreateError('Selecione um cliente.')
      return
    }

    const cents = parseMoneyBRLToCents(createAmount)
    if (cents === null) {
      setCreateError('Informe um valor válido.')
      return
    }

    let purchasedAt: string | undefined
    if (createWhen.trim()) {
      const d = new Date(createWhen)
      if (Number.isFinite(d.getTime())) purchasedAt = d.toISOString()
    }

    setCreateBusy(true)
    setCreateError(null)
    try {
      const res = await requestJson<{ purchase: Purchase }>(`/api/clients/${createClientId}/purchases`, {
        method: 'POST',
        token,
        body: {
          purchasedAt,
          amountCents: cents,
          status: createStatus,
          installmentsCount: Math.max(1, Math.min(60, Number(createInstallmentsCount) || 1)),
          paymentMethodId: createPaymentMethodId ?? undefined,
          items: createItems
            .map((it) => ({
              productId: it.productId,
              quantity: Number(String(it.quantity || '').replace(',', '.')),
            }))
            .filter((it) => Number.isFinite(it.quantity) && it.quantity > 0 && typeof it.productId === 'number'),
          notes: createNotes.trim() || undefined,
        },
      })
      const p = res.purchase
      const clientName = clients.find((c) => c.id === createClientId)?.name || 'Cliente'
      const newRow: SaleRow = {
        key: `${createClientId}-${p.id}`,
        clientId: createClientId,
        clientName,
        purchaseId: p.id,
        purchasedAt: p.purchasedAt,
        amountCents: Number(p.amountCents) || 0,
        status: p.status,
        installmentsCount: Number(p.installmentsCount) || 1,
        paymentMethodId: p.paymentMethodId ?? null,
        estimatedProfitCents: Number(p.estimatedProfitCents) || 0,
        notes: (p.notes ?? null) as string | null,
      }
      setSales((prev) => [newRow, ...prev].sort(sortByPurchasedAtDesc))
      closeCreate()
    } catch (err) {
      if (err instanceof ApiRequestError && (err.status === 401 || err.code === 'unauthorized')) {
        closeCreate()
        handleSessionExpired()
        return
      }
      if (err instanceof ApiRequestError && err.status === 403) {
        closeCreate()
        handleSessionExpired()
        return
      }
      if (err instanceof ApiRequestError && err.status === 429) {
        setCreateError('Muitas requisições. Aguarde alguns instantes e tente novamente.')
        return
      }
      if (err instanceof ApiRequestError && err.status === 503) {
        closeCreate()
        navigate('/status/503', { replace: true, state: { from: location.pathname + location.search } })
        return
      }
      if (err instanceof ApiRequestError && err.status >= 500) {
        closeCreate()
        navigate(`/status/${err.status}`, { replace: true, state: { from: location.pathname + location.search } })
        return
      }
      setCreateError('Não foi possível registrar a venda.')
    } finally {
      setCreateBusy(false)
    }
  }

  async function handleDelete(row: SaleRow) {
    if (!token) return
    const ok = window.confirm(`Excluir a venda #${row.purchaseId} de ${row.clientName}?`)
    if (!ok) return

    try {
      await requestJson(`/api/clients/${row.clientId}/purchases/${row.purchaseId}`, { method: 'DELETE', token })
      setSales((prev) => prev.filter((s) => s.key !== row.key))
    } catch (err) {
      if (err instanceof ApiRequestError && (err.status === 401 || err.code === 'unauthorized')) {
        handleSessionExpired()
        return
      }
      if (err instanceof ApiRequestError && err.status === 403) {
        handleSessionExpired()
        return
      }
      if (err instanceof ApiRequestError && err.status === 429) {
        setPageError('Muitas requisições. Aguarde alguns instantes e tente novamente.')
        return
      }
      if (err instanceof ApiRequestError && err.status === 503) {
        navigate('/status/503', { replace: true, state: { from: location.pathname + location.search } })
        return
      }
      if (err instanceof ApiRequestError && err.status >= 500) {
        navigate(`/status/${err.status}`, { replace: true, state: { from: location.pathname + location.search } })
        return
      }
      setPageError('Não foi possível excluir a venda.')
    }
  }

  return (
    <div data-testid="sales-page" className="flex min-h-screen bg-slate-50">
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
                    isActive ? 'bg-agro-50 text-agro-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
                onClick={() => setSidebarOpen(false)}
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
                id="sales-header-search"
                data-testid="sales-header-search-input"
                className="input w-80 pl-10"
                placeholder="Buscar por cliente, #id ou observação..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setPage(1)
                }}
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

        <main data-testid="sales-main" className="flex-1 space-y-6 p-5 lg:p-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 data-testid="sales-page-title" className="text-2xl font-bold text-slate-900">
                Vendas
              </h1>
              <p className="text-sm text-slate-500">Registre e acompanhe vendas vinculadas aos seus clientes.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                id="sales-new-btn"
                data-testid="sales-new-btn"
                type="button"
                className="btn-primary"
                onClick={openCreate}
                disabled={!clients.length}
              >
                <Plus className="h-4 w-4" />
                Nova venda
              </button>
            </div>
          </div>

          {pageError && (
            <div
              data-testid="sales-page-error"
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700"
            >
              {pageError}
            </div>
          )}

          <section data-testid="sales-totals-section" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div data-testid="sales-total-today" className="card">
              <p className="text-sm text-slate-500">Hoje</p>
              <p data-testid="sales-total-today-value" className="mt-1 text-2xl font-bold text-slate-900">
                {formatMoneyBRLFromCents(totals.todayCents)}
              </p>
              <p data-testid="sales-total-today-count" className="mt-1 text-sm text-slate-500">
                {totals.countToday} vendas
              </p>
            </div>
            <div data-testid="sales-total-month" className="card">
              <p className="text-sm text-slate-500">Este mês</p>
              <p data-testid="sales-total-month-value" className="mt-1 text-2xl font-bold text-slate-900">
                {formatMoneyBRLFromCents(totals.monthCents)}
              </p>
              <p data-testid="sales-total-month-count" className="mt-1 text-sm text-slate-500">
                {totals.countMonth} vendas
              </p>
            </div>
            <div data-testid="sales-total-all" className="card">
              <p className="text-sm text-slate-500">Total</p>
              <p data-testid="sales-total-all-value" className="mt-1 text-2xl font-bold text-slate-900">
                {pagination.totalItems}
              </p>
              <p className="mt-1 text-sm text-slate-500">registros</p>
            </div>
          </section>

          <section data-testid="sales-list-card" className="card p-0">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-5 md:flex-row md:items-center md:justify-between">
              <div className="relative md:hidden">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="sales-search-mobile"
                  data-testid="sales-search-mobile-input"
                  className="input pl-10"
                  placeholder="Buscar por cliente, #id ou observação..."
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setPage(1)
                  }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <label htmlFor="sales-client-filter" className="sr-only">
                    Filtrar por cliente
                  </label>
                  <select
                    id="sales-client-filter"
                    data-testid="sales-client-filter-select"
                    className="input pr-10"
                    value={String(clientFilter)}
                    onChange={(e) => {
                      setClientFilter(e.target.value === 'todos' ? 'todos' : Number(e.target.value))
                      setPage(1)
                    }}
                  >
                    <option value="todos">Todos os clientes</option>
                    {clients
                      .slice()
                      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
                      .map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
              <div data-testid="sales-count" className="text-sm text-slate-500">
                {loading ? 'Carregando...' : `${pagination.totalItems} vendas`}
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 px-5 py-4 text-sm text-slate-600">
                <span>
                  Página {pagination.page} de {Math.max(pagination.totalPages, 1)}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="rounded-lg border border-slate-200 px-3 py-2 disabled:cursor-not-allowed disabled:opacity-40"
                    disabled={pagination.page <= 1 || loading}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    className="rounded-lg border border-slate-200 px-3 py-2 disabled:cursor-not-allowed disabled:opacity-40"
                    disabled={pagination.page >= pagination.totalPages || loading}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    Próxima
                  </button>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table data-testid="sales-table" className="min-w-full divide-y divide-slate-100 text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Data</th>
                    <th className="px-5 py-3 font-semibold">Cliente</th>
                    <th className="px-5 py-3 font-semibold text-right">Valor</th>
                    <th className="px-5 py-3 font-semibold">Observação</th>
                    <th className="px-5 py-3 font-semibold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody data-testid="sales-table-body" className="divide-y divide-slate-100 bg-white">
                  {loading ? (
                    [...Array(6)].map((_, i) => (
                      <tr key={i} data-testid={`sales-row-skeleton-${i}`}>
                        <td className="px-5 py-4">
                          <div className="h-4 w-32 animate-pulse rounded bg-slate-100" />
                        </td>
                        <td className="px-5 py-4">
                          <div className="h-4 w-48 animate-pulse rounded bg-slate-100" />
                        </td>
                        <td className="px-5 py-4">
                          <div className="ml-auto h-4 w-24 animate-pulse rounded bg-slate-100" />
                        </td>
                        <td className="px-5 py-4">
                          <div className="h-4 w-64 animate-pulse rounded bg-slate-100" />
                        </td>
                        <td className="px-5 py-4">
                          <div className="ml-auto h-8 w-10 animate-pulse rounded bg-slate-100" />
                        </td>
                      </tr>
                    ))
                  ) : filtered.length ? (
                    filtered.map((s) => (
                      <tr
                        key={s.key}
                        data-testid={`sales-row-${s.purchaseId}`}
                        data-client-id={s.clientId}
                        className="hover:bg-slate-50"
                      >
                        <td className="px-5 py-4 text-slate-700">
                          {s.purchasedAt ? (
                            <div>
                              <span className="inline-flex items-center gap-2">
                                <Calendar className="h-4 w-4 text-slate-400" />
                                <span
                                  data-testid={`sales-row-${s.purchaseId}-date`}
                                  className="font-medium text-slate-900"
                                >
                                  {dayTime.format(new Date(s.purchasedAt))}
                                </span>
                              </span>
                              <div className="mt-1">
                                <span
                                  className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${
                                    s.status === 'pago'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : s.status === 'pendente'
                                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                                        : 'bg-slate-100 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {s.status === 'pago' ? 'Pago' : s.status === 'pendente' ? 'Pendente' : 'Cancelado'}
                                </span>
                                {s.installmentsCount > 1 && (
                                  <span className="ml-2 text-xs text-slate-500">{s.installmentsCount}x</span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <div
                            data-testid={`sales-row-${s.purchaseId}-client-name`}
                            className="font-medium text-slate-900"
                          >
                            {s.clientName}
                          </div>
                          <div className="text-xs text-slate-500">#{s.purchaseId}</div>
                        </td>
                        <td
                          data-testid={`sales-row-${s.purchaseId}-amount`}
                          className="px-5 py-4 text-right font-semibold text-slate-900"
                        >
                          <div>{formatMoneyBRLFromCents(s.amountCents)}</div>
                          <div className="mt-1 text-xs font-medium text-slate-500">
                            Lucro est.: {formatMoneyBRLFromCents(s.estimatedProfitCents)}
                          </div>
                        </td>
                        <td
                          data-testid={`sales-row-${s.purchaseId}-notes`}
                          className="px-5 py-4 text-slate-600"
                        >
                          {s.notes || <span className="text-slate-400">—</span>}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <button
                            data-testid={`sales-row-${s.purchaseId}-delete-btn`}
                            type="button"
                            className="inline-flex items-center justify-center rounded-xl p-2 text-slate-600 hover:bg-slate-100"
                            title="Excluir"
                            onClick={() => handleDelete(s)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr data-testid="sales-empty-row">
                      <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                        Nenhuma venda encontrada.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>

      {createOpen && (
        <div
          data-testid="sales-create-modal"
          data-tab={createTab}
          role="dialog"
          aria-modal="true"
          aria-labelledby="sales-create-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="flex w-full max-w-5xl max-h-[85vh] flex-col overflow-hidden rounded-2xl bg-white shadow-soft">
            <div className="p-6 pb-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2
                    id="sales-create-modal-title"
                    data-testid="sales-create-modal-title"
                    className="text-lg font-bold text-slate-900"
                  >
                    Nova venda
                  </h2>
                  <p className="text-sm text-slate-500">Registre uma venda para um cliente.</p>
                </div>
                <button
                  data-testid="sales-create-modal-close-btn"
                  type="button"
                  className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
                  onClick={closeCreate}
                  disabled={createBusy}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div
                  data-testid="sales-create-tabs"
                  role="tablist"
                  className="inline-flex rounded-xl bg-slate-100 p-1"
                >
                  <button
                    data-testid="sales-create-tab-venda"
                    data-active={createTab === 'venda'}
                    role="tab"
                    type="button"
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                      createTab === 'venda'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    onClick={() => setCreateTab('venda')}
                  >
                    Venda
                  </button>
                  <button
                    data-testid="sales-create-tab-pagamento"
                    data-active={createTab === 'pagamento'}
                    role="tab"
                    type="button"
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                      createTab === 'pagamento'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    onClick={() => setCreateTab('pagamento')}
                  >
                    Pagamento
                  </button>
                  <button
                    data-testid="sales-create-tab-itens"
                    data-active={createTab === 'itens'}
                    role="tab"
                    type="button"
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                      createTab === 'itens'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    onClick={() => setCreateTab('itens')}
                  >
                    Itens
                  </button>
                  <button
                    data-testid="sales-create-tab-observacoes"
                    data-active={createTab === 'observacoes'}
                    role="tab"
                    type="button"
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                      createTab === 'observacoes'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    onClick={() => setCreateTab('observacoes')}
                  >
                    Observações
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-6 pb-6 pr-5">
              <form
                id="sales-create-form"
                data-testid="sales-create-form"
                data-tab={createTab}
                className="space-y-4"
                onSubmit={handleCreate}
              >
                {createError && (
                  <div
                    data-testid="sales-create-error"
                    role="alert"
                    className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                  >
                    {createError}
                  </div>
                )}

                {createTab === 'venda' && (
                  <>
                    <div>
                      <label className="label" htmlFor="sales-create-client">Cliente</label>
                      <select
                        id="sales-create-client"
                        name="clientId"
                        data-testid="sales-create-client-select"
                        className="input"
                        value={createClientId === null ? '' : String(createClientId)}
                        onChange={(e) => setCreateClientId(e.target.value ? Number(e.target.value) : null)}
                        disabled={createBusy}
                        required
                      >
                        {clients
                          .slice()
                          .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
                          .map((c) => (
                            <option key={c.id} value={String(c.id)}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="label" htmlFor="sales-create-amount">Valor (R$)</label>
                        <input
                          id="sales-create-amount"
                          name="amount"
                          data-testid="sales-create-amount-input"
                          className="input"
                          placeholder="0,00"
                          value={createAmount}
                          onChange={(e) => setCreateAmount(e.target.value)}
                          disabled={createBusy}
                          required
                        />
                      </div>
                      <div>
                        <label className="label" htmlFor="sales-create-when">Data e hora</label>
                        <input
                          id="sales-create-when"
                          name="purchasedAt"
                          data-testid="sales-create-when-input"
                          type="datetime-local"
                          className="input"
                          value={createWhen}
                          onChange={(e) => setCreateWhen(e.target.value)}
                          disabled={createBusy}
                        />
                        <p className="mt-1 text-xs text-slate-500">Em branco para usar a data atual.</p>
                      </div>
                    </div>
                  </>
                )}

                {createTab === 'pagamento' && (
                  <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="label" htmlFor="sales-create-status">Status</label>
                        <select
                          id="sales-create-status"
                          data-testid="sales-create-status"
                          className="input"
                          value={createStatus}
                          onChange={(e) => setCreateStatus(e.target.value as any)}
                          disabled={createBusy}
                        >
                          <option value="pago">Pago</option>
                          <option value="pendente">Pendente</option>
                          <option value="cancelado">Cancelado</option>
                        </select>
                      </div>
                      <div>
                        <label className="label" htmlFor="sales-create-installments">Parcelas</label>
                        <input
                          id="sales-create-installments"
                          data-testid="sales-create-installments"
                          className="input"
                          type="number"
                          min={1}
                          max={60}
                          value={createInstallmentsCount}
                          onChange={(e) => setCreateInstallmentsCount(e.target.value)}
                          onBlur={() =>
                            setCreateInstallmentsCount((prev) =>
                              String(Math.max(1, Math.min(60, Number(prev) || 1))),
                            )
                          }
                          disabled={createBusy}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="label" htmlFor="sales-create-payment-method">Forma de pagamento (opcional)</label>
                      <select
                        id="sales-create-payment-method"
                        data-testid="sales-create-payment-method"
                        className="input"
                        value={createPaymentMethodId == null ? '' : String(createPaymentMethodId)}
                        onChange={(e) => setCreatePaymentMethodId(e.target.value ? Number(e.target.value) : null)}
                        disabled={createBusy}
                      >
                        <option value="">Não informar</option>
                        {paymentMethods
                          .filter((m) => m.isActive)
                          .map((m) => (
                            <option key={m.id} value={String(m.id)}>
                              {m.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  </>
                )}

                {createTab === 'itens' && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">Itens (para lucro estimado)</div>
                        <div className="mt-0.5 text-xs text-slate-500">Informe produtos e quantidades para o sistema calcular custo/lucro.</div>
                      </div>
                      <button
                        type="button"
                        data-testid="sales-create-add-item-btn"
                        className="btn-outline"
                        disabled={createBusy}
                        onClick={() => setCreateItems((prev) => [...prev, { productId: null, quantity: '1' }])}
                      >
                        <Plus className="h-4 w-4" />
                        Adicionar
                      </button>
                    </div>

                    <div className="mt-3 space-y-2">
                      {createItems.map((it, idx) => (
                        <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
                          <div className="sm:col-span-8">
                            <label className="label" htmlFor={`sales-create-item-product-${idx}`}>Produto</label>
                            <select
                              id={`sales-create-item-product-${idx}`}
                              data-testid={`sales-create-item-product-${idx}`}
                              className="input"
                              value={it.productId == null ? '' : String(it.productId)}
                              onChange={(e) => {
                                const v = e.target.value ? Number(e.target.value) : null
                                setCreateItems((prev) => prev.map((p, i) => (i === idx ? { ...p, productId: v } : p)))
                              }}
                              disabled={createBusy}
                            >
                              <option value="">Selecione...</option>
                              {products
                                .slice()
                                .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
                                .map((p) => (
                                  <option key={p.id} value={String(p.id)}>
                                    {p.name}
                                  </option>
                                ))}
                            </select>
                          </div>
                          <div className="sm:col-span-3">
                            <label className="label" htmlFor={`sales-create-item-qty-${idx}`}>Qtd</label>
                            <input
                              id={`sales-create-item-qty-${idx}`}
                              data-testid={`sales-create-item-qty-${idx}`}
                              className="input"
                              value={it.quantity}
                              onChange={(e) => {
                                const v = e.target.value
                                setCreateItems((prev) => prev.map((p, i) => (i === idx ? { ...p, quantity: v } : p)))
                              }}
                              disabled={createBusy}
                            />
                          </div>
                          <div className="sm:col-span-1 sm:flex sm:justify-end">
                            <button
                              type="button"
                              data-testid={`sales-create-item-remove-${idx}`}
                              className="inline-flex items-center justify-center rounded-xl p-2 text-slate-600 hover:bg-slate-100"
                              disabled={createBusy || createItems.length <= 1}
                              onClick={() => setCreateItems((prev) => prev.filter((_, i) => i !== idx))}
                              title="Remover item"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {createTab === 'observacoes' && (
                  <div>
                    <label className="label" htmlFor="sales-create-notes">Observação</label>
                    <textarea
                      id="sales-create-notes"
                      name="notes"
                      data-testid="sales-create-notes-input"
                      className="input min-h-[96px] resize-y"
                      placeholder="Ex.: pedido no balcão, pagamento via PIX..."
                      value={createNotes}
                      onChange={(e) => setCreateNotes(e.target.value)}
                      disabled={createBusy}
                    />
                    <p className="mt-2 text-xs text-slate-500">
                      Use o campo de data/hora na aba Venda para lançar vendas retroativas.
                    </p>
                  </div>
                )}
              </form>
            </div>

            <div className="border-t border-slate-200 bg-white px-6 py-4">
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  data-testid="sales-create-cancel-btn"
                  type="button"
                  className="btn-ghost border border-slate-200"
                  onClick={closeCreate}
                  disabled={createBusy}
                >
                  Cancelar
                </button>
                <button
                  id="sales-create-submit-btn"
                  data-testid="sales-create-submit-btn"
                  type="submit"
                  form="sales-create-form"
                  className="btn-primary"
                  disabled={createBusy}
                >
                  {!createBusy && <Plus className="h-4 w-4" />}
                  {createBusy ? 'Salvando...' : 'Salvar venda'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
