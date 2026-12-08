import { FormEvent, useEffect, useMemo, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  Home,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  History,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
  X,
  UserCog,
} from 'lucide-react'
import Logo from '../components/Logo'
import { useAuth } from '../context/AuthContext'

type FinanceCategory = {
  id: number
  name: string
  kind: 'receita' | 'despesa' | 'ambos'
}

type FinanceTransaction = {
  id: number
  type: 'receita' | 'despesa'
  amountCents: number
  occurredOn: string | null
  status: 'pendente' | 'pago' | 'cancelado'
  description: string | null
  category: { id: number; name: string } | null
}

type FinanceSummary = {
  incomeCents: number
  expenseCents: number
  netCents: number
}

type PaymentMethod = {
  id: number
  name: string
  kind: string
  isActive: boolean
}

type Receivable = {
  id: number
  sourceType: string
  sourceId: number
  installmentNo: number
  installmentsTotal: number
  dueOn: string | null
  amountCents: number
  status: 'aberto' | 'pago' | 'cancelado'
  paidOn: string | null
  paymentMethodId: number | null
}

type Payable = {
  id: number
  dueOn: string | null
  amountCents: number
  status: 'aberto' | 'pago' | 'cancelado'
  paidOn: string | null
  paymentMethodId: number | null
  description: string | null
  category: { id: number; name: string } | null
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
const day = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' })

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

function pad2(v: number) {
  return String(v).padStart(2, '0')
}

function monthKey(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`
}

function monthRange(month: string) {
  const m = month.match(/^(\d{4})-(\d{2})$/)
  if (!m) return null
  const year = Number(m[1])
  const mon = Number(m[2])
  if (!Number.isFinite(year) || !Number.isFinite(mon) || mon < 1 || mon > 12) return null
  const start = new Date(year, mon - 1, 1)
  const end = new Date(year, mon, 0)
  const from = `${start.getFullYear()}-${pad2(start.getMonth() + 1)}-${pad2(start.getDate())}`
  const to = `${end.getFullYear()}-${pad2(end.getMonth() + 1)}-${pad2(end.getDate())}`
  return { from, to }
}

function parseMoneyBRLToCents(raw: string) {
  const txt = (raw || '').trim()
  if (!txt) return null
  const normalized = txt.replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '')
  const value = Number(normalized)
  if (!Number.isFinite(value) || value <= 0) return null
  return Math.round(value * 100)
}

function formatMoneyFromCents(cents: number) {
  return money.format((Number.isFinite(cents) ? cents : 0) / 100)
}

function formatDay(iso: string | null) {
  if (!iso) return ''
  const d = new Date(iso + 'T00:00:00')
  if (!Number.isFinite(d.getTime())) return iso
  return day.format(d)
}

function statusLabel(status: FinanceTransaction['status']) {
  if (status === 'pago') return 'Pago'
  if (status === 'pendente') return 'Pendente'
  return 'Cancelado'
}

function statusClass(status: FinanceTransaction['status']) {
  if (status === 'pago') return 'bg-emerald-50 text-emerald-700 border-emerald-200'
  if (status === 'pendente') return 'bg-amber-50 text-amber-700 border-amber-200'
  return 'bg-slate-100 text-slate-600 border-slate-200'
}

export default function Finance() {
  const { user, logout, token } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const [query, setQuery] = useState('')
  const [month, setMonth] = useState(() => monthKey(new Date()))
  const [tab, setTab] = useState<'fluxo' | 'receber' | 'pagar' | 'formas'>('fluxo')

  const [categories, setCategories] = useState<FinanceCategory[]>([])
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([])
  const [summary, setSummary] = useState<FinanceSummary | null>(null)
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([])
  const [receivables, setReceivables] = useState<Receivable[]>([])
  const [payables, setPayables] = useState<Payable[]>([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [createModalTab, setCreateModalTab] = useState<'lancamento' | 'classificacao'>('lancamento')
  const [createType, setCreateType] = useState<FinanceTransaction['type']>('despesa')
  const [createAmount, setCreateAmount] = useState('')
  const [createDate, setCreateDate] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
  })
  const [createStatus, setCreateStatus] = useState<FinanceTransaction['status']>('pago')
  const [createCategoryId, setCreateCategoryId] = useState<number | null>(null)
  const [createDescription, setCreateDescription] = useState('')
  const [createBusy, setCreateBusy] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const [methodName, setMethodName] = useState('')
  const [methodKind, setMethodKind] = useState('pix')
  const [methodBusy, setMethodBusy] = useState(false)
  const [methodError, setMethodError] = useState<string | null>(null)

  function handleSessionExpired() {
    logout()
    navigate('/login', { replace: true })
  }

  const initials = useMemo(() => initialsFromName(user?.name || user?.email || ''), [user])

  useEffect(() => {
    let cancelled = false
    if (!token) return

    const range = monthRange(month)
    if (!range) return

    setLoading(true)
    setPageError(null)

    Promise.all([
      requestJson<{ categories: FinanceCategory[] }>('/api/finance/categories', { method: 'GET', token }),
      requestJson<{ transactions: FinanceTransaction[] }>(
        `/api/finance/transactions?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`,
        { method: 'GET', token },
      ),
      requestJson<{ summary: FinanceSummary }>(
        `/api/finance/summary?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`,
        { method: 'GET', token },
      ),
      requestJson<{ paymentMethods: PaymentMethod[] }>('/api/finance/payment-methods', { method: 'GET', token }),
      requestJson<{ receivables: Receivable[] }>(
        `/api/finance/receivables?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`,
        { method: 'GET', token },
      ),
      requestJson<{ payables: Payable[] }>(
        `/api/finance/payables?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`,
        { method: 'GET', token },
      ),
    ])
      .then(([catsRes, txRes, sumRes, pmRes, recRes, payRes]) => {
        if (cancelled) return
        setCategories(Array.isArray(catsRes.categories) ? catsRes.categories : [])
        setTransactions(Array.isArray(txRes.transactions) ? txRes.transactions : [])
        setSummary(sumRes?.summary || null)
        setPaymentMethods(Array.isArray(pmRes.paymentMethods) ? pmRes.paymentMethods : [])
        setReceivables(Array.isArray(recRes.receivables) ? recRes.receivables : [])
        setPayables(Array.isArray(payRes.payables) ? payRes.payables : [])
        setLoading(false)
      })
      .catch((err) => {
        if (cancelled) return
        setCategories([])
        setTransactions([])
        setSummary(null)
        setPaymentMethods([])
        setReceivables([])
        setPayables([])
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
        setPageError('Não foi possível carregar o financeiro.')
      })

    return () => {
      cancelled = true
    }
  }, [token, month])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = Array.isArray(transactions) ? transactions : []
    if (!q) return list
    return list.filter((t) => {
      const desc = (t.description || '').toLowerCase()
      const cat = (t.category?.name || '').toLowerCase()
      const amt = String(t.amountCents || 0)
      return desc.includes(q) || cat.includes(q) || amt.includes(q) || String(t.id).includes(q)
    })
  }, [transactions, query])

  async function refreshData() {
    if (!token) return
    const range = monthRange(month)
    if (!range) return
    const [txRes, sumRes, recRes, payRes, pmRes] = await Promise.all([
      requestJson<{ transactions: FinanceTransaction[] }>(
        `/api/finance/transactions?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`,
        { method: 'GET', token },
      ),
      requestJson<{ summary: FinanceSummary }>(
        `/api/finance/summary?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`,
        { method: 'GET', token },
      ),
      requestJson<{ receivables: Receivable[] }>(
        `/api/finance/receivables?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`,
        { method: 'GET', token },
      ),
      requestJson<{ payables: Payable[] }>(
        `/api/finance/payables?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`,
        { method: 'GET', token },
      ),
      requestJson<{ paymentMethods: PaymentMethod[] }>('/api/finance/payment-methods', { method: 'GET', token }),
    ])
    setTransactions(Array.isArray(txRes.transactions) ? txRes.transactions : [])
    setSummary(sumRes?.summary || null)
    setReceivables(Array.isArray(recRes.receivables) ? recRes.receivables : [])
    setPayables(Array.isArray(payRes.payables) ? payRes.payables : [])
    setPaymentMethods(Array.isArray(pmRes.paymentMethods) ? pmRes.paymentMethods : [])
  }

  async function handlePayReceivable(id: number) {
    if (!token) return
    try {
      await requestJson(`/api/finance/receivables/${id}/pay`, { method: 'POST', token, body: {} })
      await refreshData()
    } catch (err) {
      if (err instanceof ApiRequestError && (err.status === 401 || err.code === 'unauthorized')) {
        handleSessionExpired()
        return
      }
      setPageError('Não foi possível marcar a parcela como paga.')
    }
  }

  async function handlePayPayable(id: number) {
    if (!token) return
    try {
      await requestJson(`/api/finance/payables/${id}/pay`, { method: 'POST', token, body: {} })
      await refreshData()
    } catch (err) {
      if (err instanceof ApiRequestError && (err.status === 401 || err.code === 'unauthorized')) {
        handleSessionExpired()
        return
      }
      setPageError('Não foi possível marcar a despesa como paga.')
    }
  }

  async function handleCreatePaymentMethod(e: FormEvent) {
    e.preventDefault()
    if (!token) return
    setMethodError(null)
    const name = methodName.trim()
    if (!name) {
      setMethodError('Informe o nome.')
      return
    }
    setMethodBusy(true)
    try {
      await requestJson('/api/finance/payment-methods', { method: 'POST', token, body: { name, kind: methodKind } })
      setMethodName('')
      setMethodKind('pix')
      await refreshData()
    } catch (err) {
      if (err instanceof ApiRequestError && (err.status === 401 || err.code === 'unauthorized')) {
        handleSessionExpired()
        return
      }
      if (err instanceof ApiRequestError && err.status === 409) {
        setMethodError('Essa forma de pagamento já existe.')
        return
      }
      setMethodError('Não foi possível salvar.')
    } finally {
      setMethodBusy(false)
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (!token) return

    setCreateError(null)
    const amountCents = parseMoneyBRLToCents(createAmount)
    if (amountCents == null) {
      setCreateError('Informe um valor válido.')
      return
    }

    setCreateBusy(true)
    try {
      await requestJson<{ transaction: FinanceTransaction }>('/api/finance/transactions', {
        method: 'POST',
        token,
        body: {
          type: createType,
          amountCents,
          occurredOn: createDate,
          status: createStatus,
          description: createDescription.trim() || null,
          categoryId: createCategoryId,
        },
      })
      setCreateOpen(false)
      setCreateAmount('')
      setCreateDescription('')
      await refreshData()
    } catch (err) {
      if (err instanceof ApiRequestError && (err.status === 401 || err.code === 'unauthorized')) {
        handleSessionExpired()
        return
      }
      if (err instanceof ApiRequestError && err.status === 403) {
        handleSessionExpired()
        return
      }
      if (err instanceof ApiRequestError && err.status === 409 && err.code === 'category_exists') {
        setCreateError('Essa categoria já existe.')
        return
      }
      setCreateError('Não foi possível salvar o lançamento.')
    } finally {
      setCreateBusy(false)
    }
  }

  const income = summary?.incomeCents || 0
  const expense = summary?.expenseCents || 0
  const net = summary?.netCents ?? income - expense

  return (
    <div data-testid="finance-page" className="flex min-h-screen bg-slate-50">
      <aside
        data-testid="app-sidebar"
        className={`fixed inset-y-0 left-0 z-40 w-64 transform border-r border-slate-200 bg-white p-5 transition lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between">
          <Logo />
          <button className="lg:hidden text-slate-500" onClick={() => setSidebarOpen(false)}>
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
                id="finance-header-search"
                data-testid="finance-header-search-input"
                className="input w-80 pl-10"
                placeholder="Buscar por categoria, descrição, #id..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button data-testid="app-notifications-btn" className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100">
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
            <button data-testid="app-logout-btn" onClick={logout} className="btn-outline">
              <LogOut className="h-4 w-4" />
              Sair
            </button>
          </div>
        </header>

        <main className="flex-1 px-5 py-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Financeiro</h1>
              <p className="mt-1 text-sm text-slate-600">Controle de receitas e despesas por período.</p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-slate-700" htmlFor="finance-month">
                  Mês
                </label>
                <input
                  id="finance-month"
                  data-testid="finance-month-input"
                  className="input"
                  type="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                />
              </div>
              {tab === 'fluxo' && (
                <button data-testid="finance-create-open-btn" className="btn-primary" onClick={() => { setCreateModalTab('lancamento'); setCreateOpen(true) }}>
                  <Plus className="h-4 w-4" />
                  Novo lançamento
                </button>
              )}
            </div>
          </div>

          {pageError && (
            <div data-testid="finance-page-error" className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              {pageError}
            </div>
          )}

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-sm font-medium text-slate-600">Receitas</div>
              <div data-testid="finance-income" className="mt-2 text-2xl font-bold text-emerald-700">
                {formatMoneyFromCents(income)}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-sm font-medium text-slate-600">Despesas</div>
              <div data-testid="finance-expense" className="mt-2 text-2xl font-bold text-rose-700">
                {formatMoneyFromCents(expense)}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-sm font-medium text-slate-600">Resultado</div>
              <div
                data-testid="finance-net"
                className={`mt-2 text-2xl font-bold ${net >= 0 ? 'text-slate-900' : 'text-rose-700'}`}
              >
                {formatMoneyFromCents(net)}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="finance-tab-fluxo"
              className={`btn-outline ${tab === 'fluxo' ? 'bg-agro-50 border-agro-200 text-agro-700' : ''}`}
              onClick={() => setTab('fluxo')}
            >
              Fluxo de caixa
            </button>
            <button
              type="button"
              data-testid="finance-tab-receber"
              className={`btn-outline ${tab === 'receber' ? 'bg-agro-50 border-agro-200 text-agro-700' : ''}`}
              onClick={() => setTab('receber')}
            >
              Contas a receber
            </button>
            <button
              type="button"
              data-testid="finance-tab-pagar"
              className={`btn-outline ${tab === 'pagar' ? 'bg-agro-50 border-agro-200 text-agro-700' : ''}`}
              onClick={() => setTab('pagar')}
            >
              Contas a pagar
            </button>
            <button
              type="button"
              data-testid="finance-tab-formas"
              className={`btn-outline ${tab === 'formas' ? 'bg-agro-50 border-agro-200 text-agro-700' : ''}`}
              onClick={() => setTab('formas')}
            >
              Formas de pagamento
            </button>
          </div>

          {tab === 'fluxo' && (
            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-4 py-3">
              <div className="text-sm font-semibold text-slate-900">Lançamentos</div>
              <div className="mt-1 text-xs text-slate-500">
                {loading ? 'Carregando...' : `${filtered.length} item(ns) no período`}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">Data</th>
                    <th className="px-4 py-3 text-left font-medium">Tipo</th>
                    <th className="px-4 py-3 text-left font-medium">Categoria</th>
                    <th className="px-4 py-3 text-left font-medium">Descrição</th>
                    <th className="px-4 py-3 text-left font-medium">Status</th>
                    <th className="px-4 py-3 text-right font-medium">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {!loading && filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        Nenhum lançamento encontrado.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3 whitespace-nowrap text-slate-700">{formatDay(t.occurredOn)}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${
                              t.type === 'receita' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {t.type === 'receita' ? 'Receita' : 'Despesa'}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-700">{t.category?.name || '-'}</td>
                        <td className="px-4 py-3 text-slate-700">{t.description || '-'}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${statusClass(t.status)}`}>
                            {statusLabel(t.status)}
                          </span>
                        </td>
                        <td
                          className={`px-4 py-3 whitespace-nowrap text-right font-semibold ${
                            t.type === 'receita' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {formatMoneyFromCents(t.amountCents)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          )}

          {tab === 'receber' && (
            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 px-4 py-3">
                <div className="text-sm font-semibold text-slate-900">Contas a receber</div>
                <div className="mt-1 text-xs text-slate-500">{loading ? 'Carregando...' : `${receivables.length} parcela(s)`}</div>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium">Vencimento</th>
                      <th className="px-4 py-3 text-left font-medium">Origem</th>
                      <th className="px-4 py-3 text-left font-medium">Parcela</th>
                      <th className="px-4 py-3 text-left font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">Valor</th>
                      <th className="px-4 py-3 text-right font-medium"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {!loading && receivables.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                          Nenhuma parcela no período.
                        </td>
                      </tr>
                    ) : (
                      receivables.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3 whitespace-nowrap text-slate-700">{formatDay(r.dueOn)}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                            {r.sourceType} #{r.sourceId}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                            {r.installmentNo}/{r.installmentsTotal}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-slate-700">{r.status}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-right font-semibold text-slate-900">
                            {formatMoneyFromCents(r.amountCents)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {r.status === 'aberto' ? (
                              <button className="btn-outline" type="button" onClick={() => handlePayReceivable(r.id)}>
                                Marcar pago
                              </button>
                            ) : (
                              <span className="text-xs text-slate-500">—</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'pagar' && (
            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 px-4 py-3">
                <div className="text-sm font-semibold text-slate-900">Contas a pagar</div>
                <div className="mt-1 text-xs text-slate-500">{loading ? 'Carregando...' : `${payables.length} item(ns)`}</div>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium">Vencimento</th>
                      <th className="px-4 py-3 text-left font-medium">Categoria</th>
                      <th className="px-4 py-3 text-left font-medium">Descrição</th>
                      <th className="px-4 py-3 text-left font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">Valor</th>
                      <th className="px-4 py-3 text-right font-medium"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {!loading && payables.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                          Nenhuma conta a pagar no período.
                        </td>
                      </tr>
                    ) : (
                      payables.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3 whitespace-nowrap text-slate-700">{formatDay(p.dueOn)}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-slate-700">{p.category?.name || '-'}</td>
                          <td className="px-4 py-3 text-slate-700">{p.description || '-'}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-slate-700">{p.status}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-right font-semibold text-slate-900">
                            {formatMoneyFromCents(p.amountCents)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {p.status === 'aberto' ? (
                              <button className="btn-outline" type="button" onClick={() => handlePayPayable(p.id)}>
                                Marcar pago
                              </button>
                            ) : (
                              <span className="text-xs text-slate-500">—</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'formas' && (
            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 px-4 py-3">
                <div className="text-sm font-semibold text-slate-900">Formas de pagamento</div>
                <div className="mt-1 text-xs text-slate-500">{loading ? 'Carregando...' : `${paymentMethods.length} forma(s)`}</div>
              </div>
              <div className="px-4 py-4">
                <form className="grid gap-3 sm:grid-cols-3" onSubmit={handleCreatePaymentMethod}>
                  <div className="sm:col-span-2">
                    <label className="label" htmlFor="finance-method-name">Nome</label>
                    <input
                      id="finance-method-name"
                      className="input"
                      value={methodName}
                      onChange={(e) => setMethodName(e.target.value)}
                      disabled={methodBusy}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="finance-method-kind">Tipo</label>
                    <select
                      id="finance-method-kind"
                      className="input"
                      value={methodKind}
                      onChange={(e) => setMethodKind(e.target.value)}
                      disabled={methodBusy}
                    >
                      <option value="pix">PIX</option>
                      <option value="dinheiro">Dinheiro</option>
                      <option value="cartao_credito">Cartão crédito</option>
                      <option value="cartao_debito">Cartão débito</option>
                      <option value="boleto">Boleto</option>
                      <option value="transferencia">Transferência</option>
                      <option value="outro">Outro</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3 flex items-center justify-between gap-2">
                    {methodError ? <div className="text-sm text-rose-700">{methodError}</div> : <div />}
                    <button type="submit" className="btn-primary" disabled={methodBusy}>
                      Salvar
                    </button>
                  </div>
                </form>

                <div className="mt-4 overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-4 py-3 text-left font-medium">Nome</th>
                        <th className="px-4 py-3 text-left font-medium">Tipo</th>
                        <th className="px-4 py-3 text-left font-medium">Ativa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paymentMethods.map((m) => (
                        <tr key={m.id}>
                          <td className="px-4 py-3 text-slate-700">{m.name}</td>
                          <td className="px-4 py-3 text-slate-700">{m.kind}</td>
                          <td className="px-4 py-3 text-slate-700">{m.isActive ? 'Sim' : 'Não'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {createOpen && (
            <div
              data-testid="finance-create-modal"
              data-tab={createModalTab}
              role="dialog"
              aria-modal="true"
              aria-labelledby="finance-create-modal-title"
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
            >
              <div className="flex w-full max-w-5xl max-h-[85vh] flex-col overflow-hidden rounded-2xl bg-white shadow-soft">
                <div className="p-6 pb-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2
                        id="finance-create-modal-title"
                        className="text-lg font-bold text-slate-900"
                      >
                        Novo lançamento
                      </h2>
                      <p className="text-sm text-slate-500">Receita ou despesa com data, status e categoria.</p>
                    </div>
                    <button
                      data-testid="finance-create-close-btn"
                      type="button"
                      className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
                      onClick={() => setCreateOpen(false)}
                      disabled={createBusy}
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div
                      data-testid="finance-create-tabs"
                      role="tablist"
                      className="inline-flex rounded-xl bg-slate-100 p-1"
                    >
                      <button
                        data-testid="finance-create-tab-lancamento"
                        data-active={createModalTab === 'lancamento'}
                        role="tab"
                        type="button"
                        className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                          createModalTab === 'lancamento'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                        onClick={() => setCreateModalTab('lancamento')}
                      >
                        Lançamento
                      </button>
                      <button
                        data-testid="finance-create-tab-classificacao"
                        data-active={createModalTab === 'classificacao'}
                        role="tab"
                        type="button"
                        className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                          createModalTab === 'classificacao'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                        onClick={() => setCreateModalTab('classificacao')}
                      >
                        Classificação
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto px-6 pb-6 pr-5">
                  <form
                    id="finance-create-form"
                    data-testid="finance-create-form"
                    data-tab={createModalTab}
                    className="space-y-4"
                    onSubmit={handleCreate}
                  >
                    {createError && (
                      <div data-testid="finance-create-error" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                        {createError}
                      </div>
                    )}

                    {createModalTab === 'lancamento' && (
                      <>
                        <div>
                          <label className="label" htmlFor="finance-create-type">Tipo</label>
                          <select
                            id="finance-create-type"
                            data-testid="finance-create-type"
                            className="input"
                            value={createType}
                            onChange={(e) => setCreateType(e.target.value as any)}
                            disabled={createBusy}
                          >
                            <option value="despesa">Despesa</option>
                            <option value="receita">Receita</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label className="label" htmlFor="finance-create-amount">Valor (R$)</label>
                            <input
                              id="finance-create-amount"
                              data-testid="finance-create-amount"
                              className="input"
                              value={createAmount}
                              onChange={(e) => setCreateAmount(e.target.value)}
                              placeholder="0,00"
                              disabled={createBusy}
                            />
                          </div>
                          <div>
                            <label className="label" htmlFor="finance-create-date">Data</label>
                            <input
                              id="finance-create-date"
                              data-testid="finance-create-date"
                              className="input"
                              type="date"
                              value={createDate}
                              onChange={(e) => setCreateDate(e.target.value)}
                              disabled={createBusy}
                            />
                          </div>
                        </div>
                      </>
                    )}

                    {createModalTab === 'classificacao' && (
                      <>
                        <div>
                          <label className="label" htmlFor="finance-create-status">Status</label>
                          <select
                            id="finance-create-status"
                            data-testid="finance-create-status"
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
                          <label className="label" htmlFor="finance-create-category">Categoria (opcional)</label>
                          <select
                            id="finance-create-category"
                            data-testid="finance-create-category"
                            className="input"
                            value={createCategoryId == null ? '' : String(createCategoryId)}
                            onChange={(e) => {
                              const v = e.target.value
                              setCreateCategoryId(v ? Number(v) : null)
                            }}
                            disabled={createBusy}
                          >
                            <option value="">Sem categoria</option>
                            {categories.map((c) => (
                              <option key={c.id} value={String(c.id)}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="label" htmlFor="finance-create-description">Descrição (opcional)</label>
                          <input
                            id="finance-create-description"
                            data-testid="finance-create-description"
                            className="input"
                            value={createDescription}
                            onChange={(e) => setCreateDescription(e.target.value)}
                            placeholder="Ex.: Energia elétrica, Venda balcão..."
                            disabled={createBusy}
                          />
                        </div>
                      </>
                    )}
                  </form>
                </div>

                <div className="border-t border-slate-200 bg-white px-6 py-4">
                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      data-testid="finance-create-cancel-btn"
                      className="btn-ghost border border-slate-200"
                      onClick={() => setCreateOpen(false)}
                      disabled={createBusy}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      form="finance-create-form"
                      data-testid="finance-create-submit-btn"
                      className="btn-primary"
                      disabled={createBusy}
                    >
                      {!createBusy && <Plus className="h-4 w-4" />}
                      {createBusy ? 'Salvando...' : 'Salvar lançamento'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
