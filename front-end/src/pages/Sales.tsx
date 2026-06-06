import { FormEvent, useEffect, useMemo, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Bell, Calendar, Home, LogOut, Menu, MessageCircle, Package, Plus, Search, Settings, ShoppingBag, Trash2, TrendingUp, Users, Wallet, X } from 'lucide-react'
import Logo from '../components/Logo'
import { useAuth } from '../context/AuthContext'

type ClientSummary = {
  id: number
  name: string
  email: string
}

type Purchase = {
  id: number
  purchasedAt: string | null
  amountCents: number
  notes?: string | null
}

type SaleRow = {
  key: string
  clientId: number
  clientName: string
  purchaseId: number
  purchasedAt: string | null
  amountCents: number
  notes: string | null
}

const navItems: Array<{ label: string; to?: string; icon: any; key: string }> = [
  { label: 'Visão geral', icon: Home, to: '/dashboard', key: 'dashboard' },
  { label: 'Clientes', icon: Users, to: '/clientes', key: 'clientes' },
  { label: 'Produtos', icon: Package, to: '/produtos', key: 'produtos' },
  { label: 'Vendas', icon: ShoppingBag, to: '/vendas', key: 'vendas' },
  { label: 'WhatsApp', icon: MessageCircle, to: '/whatsapp', key: 'whatsapp' },
  { label: 'Financeiro', icon: Wallet, key: 'financeiro' },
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
  const normalized = txt.replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '')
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
  const [clientFilter, setClientFilter] = useState<'todos' | number>('todos')
  const [clients, setClients] = useState<ClientSummary[]>([])
  const [sales, setSales] = useState<SaleRow[]>([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [createClientId, setCreateClientId] = useState<number | null>(null)
  const [createAmount, setCreateAmount] = useState('')
  const [createWhen, setCreateWhen] = useState('')
  const [createNotes, setCreateNotes] = useState('')
  const [createBusy, setCreateBusy] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  function handleSessionExpired() {
    logout()
    navigate('/login', { replace: true })
  }

  useEffect(() => {
    let cancelled = false
    if (!token) return

    setLoading(true)
    setPageError(null)

    requestJson<{ clients: ClientSummary[] }>('/api/clients', { method: 'GET', token })
      .then(async (data) => {
        const list = Array.isArray(data.clients) ? data.clients : []
        if (cancelled) return
        setClients(list)

        const rows = await Promise.all(
          list.map(async (c) => {
            try {
              const res = await requestJson<{ purchases: Purchase[] }>(`/api/clients/${c.id}/purchases`, {
                method: 'GET',
                token,
              })
              const purchases = Array.isArray(res.purchases) ? res.purchases : []
              return purchases.map<SaleRow>((p) => ({
                key: `${c.id}-${p.id}`,
                clientId: c.id,
                clientName: c.name,
                purchaseId: p.id,
                purchasedAt: p.purchasedAt,
                amountCents: Number(p.amountCents) || 0,
                notes: (p.notes ?? null) as string | null,
              }))
            } catch (err) {
              if (err instanceof ApiRequestError && (err.status === 401 || err.code === 'unauthorized')) throw err
              return []
            }
          }),
        )

        if (cancelled) return
        setSales(rows.flat().sort(sortByPurchasedAtDesc))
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
  }, [token])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return sales
      .filter((s) => (clientFilter === 'todos' ? true : s.clientId === clientFilter))
      .filter((s) => {
        if (!q) return true
        return (
          s.clientName.toLowerCase().includes(q) ||
          String(s.purchaseId).includes(q) ||
          (s.notes || '').toLowerCase().includes(q)
        )
      })
      .sort(sortByPurchasedAtDesc)
  }, [sales, query, clientFilter])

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
    setCreateError(null)
    if (clients.length && createClientId === null) setCreateClientId(clients[0].id)
  }

  function closeCreate() {
    if (createBusy) return
    setCreateOpen(false)
    setCreateError(null)
    setCreateAmount('')
    setCreateWhen('')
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
        body: { purchasedAt, amountCents: cents, notes: createNotes.trim() || undefined },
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
          {navItems.map(({ label, icon: Icon, to, key }) =>
            to ? (
              <NavLink
                key={label}
                to={to}
                data-testid={`app-nav-link-${key}`}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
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
                onChange={(e) => setQuery(e.target.value)}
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
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold text-white">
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
                {sales.length}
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
                  onChange={(e) => setQuery(e.target.value)}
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
                    onChange={(e) => setClientFilter(e.target.value === 'todos' ? 'todos' : Number(e.target.value))}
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
                {loading ? 'Carregando...' : `${filtered.length} vendas`}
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
                            <span className="inline-flex items-center gap-2">
                              <Calendar className="h-4 w-4 text-slate-400" />
                              <span
                                data-testid={`sales-row-${s.purchaseId}-date`}
                                className="font-medium text-slate-900"
                              >
                                {dayTime.format(new Date(s.purchasedAt))}
                              </span>
                            </span>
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
                          {formatMoneyBRLFromCents(s.amountCents)}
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
          role="dialog"
          aria-modal="true"
          aria-labelledby="sales-create-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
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
                className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
                onClick={closeCreate}
                disabled={createBusy}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              id="sales-create-form"
              data-testid="sales-create-form"
              className="space-y-4 px-5 py-5"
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

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                <button
                  data-testid="sales-create-cancel-btn"
                  type="button"
                  className="btn-ghost"
                  onClick={closeCreate}
                  disabled={createBusy}
                >
                  Cancelar
                </button>
                <button
                  id="sales-create-submit-btn"
                  data-testid="sales-create-submit-btn"
                  type="submit"
                  className="btn-primary"
                  disabled={createBusy}
                >
                  {createBusy ? 'Salvando...' : 'Salvar venda'}
                </button>
              </div>
            </form>

            <div className="border-t border-slate-200 px-5 py-4 text-xs text-slate-500">
              Use o campo de data/hora para lançar vendas retroativas.
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
