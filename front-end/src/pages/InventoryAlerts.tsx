import { useCallback, useEffect, useMemo, useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  History,
  Home,
  Loader2,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Truck,
  UserCog,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react'
import Logo from '../components/Logo'
import { inventoryApi, InventoryAlert } from '../api/inventory'
import { useAuth } from '../context/AuthContext'

const navItems: Array<{ label: string; icon: LucideIcon; to: string; key: string; adminOnly?: boolean }> = [
  { label: 'Visão geral', icon: Home, to: '/dashboard', key: 'dashboard' },
  { label: 'Clientes', icon: Users, to: '/clientes', key: 'clientes' },
  { label: 'Produtos', icon: Package, to: '/produtos', key: 'produtos' },
  { label: 'Alertas', icon: Bell, to: '/alertas', key: 'alertas' },
  { label: 'Expedição & Lotes', icon: Truck, to: '/expedicao', key: 'expedicao' },
  { label: 'Portal B2B', icon: ShoppingBag, to: '/portal-b2b', key: 'portal-b2b' },
  { label: 'Vendas', icon: TrendingUp, to: '/vendas', key: 'vendas' },
  { label: 'WhatsApp', icon: MessageCircle, to: '/whatsapp', key: 'whatsapp' },
  { label: 'Financeiro', icon: Wallet, to: '/financeiro', key: 'financeiro' },
  { label: 'Usuários', icon: UserCog, to: '/usuarios', key: 'usuarios', adminOnly: true },
  { label: 'Logs', icon: History, to: '/logs', key: 'logs', adminOnly: true },
]

const quantityFmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })
const dateFmt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' })

type AlertFilter = 'all' | 'stock' | 'expiration'

function severityPresentation(alert: InventoryAlert) {
  if (alert.type === 'stock') {
    if (alert.severity === 'critical') {
      return { label: 'Crítico', style: 'border-rose-200 bg-rose-50 text-rose-700' }
    }
    if (alert.severity === 'low') {
      return { label: 'Baixo', style: 'border-amber-200 bg-amber-50 text-amber-700' }
    }
    return { label: 'Atenção', style: 'border-yellow-200 bg-yellow-50 text-yellow-700' }
  }
  if (alert.severity === 'expired') {
    return { label: 'Vencido', style: 'border-rose-200 bg-rose-50 text-rose-700' }
  }
  return { label: 'Vence em breve', style: 'border-amber-200 bg-amber-50 text-amber-700' }
}

function formatExpiration(alert: Extract<InventoryAlert, { type: 'expiration' }>) {
  if (alert.daysUntilExpiration < 0) {
    const days = Math.abs(alert.daysUntilExpiration)
    return `Vencido há ${days} ${days === 1 ? 'dia' : 'dias'}`
  }
  if (alert.daysUntilExpiration === 0) return 'Vence hoje'
  return `Vence em ${alert.daysUntilExpiration} ${alert.daysUntilExpiration === 1 ? 'dia' : 'dias'}`
}

export default function InventoryAlerts() {
  const { user, token, logout } = useAuth()
  const [alerts, setAlerts] = useState<InventoryAlert[]>([])
  const [expiryWindowDays, setExpiryWindowDays] = useState(30)
  const [filter, setFilter] = useState<AlertFilter>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const loadAlerts = useCallback(async () => {
    if (!token) {
      setError('Sua sessão não está disponível. Entre novamente para consultar os alertas.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const result = await inventoryApi.getAlerts(token)
      setAlerts(result.alerts)
      setExpiryWindowDays(result.expiryWindowDays)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Não foi possível carregar os alertas.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void loadAlerts()
  }, [loadAlerts])

  const totals = useMemo(() => ({
    critical: alerts.filter((alert) => alert.type === 'stock' && alert.severity === 'critical').length,
    low: alerts.filter((alert) => alert.type === 'stock' && alert.severity === 'low').length,
    medium: alerts.filter((alert) => alert.type === 'stock' && alert.severity === 'medium').length,
    expired: alerts.filter((alert) => alert.type === 'expiration' && alert.severity === 'expired').length,
    expiring: alerts.filter((alert) => alert.type === 'expiration' && alert.severity === 'expiring').length,
  }), [alerts])

  const visibleAlerts = alerts.filter((alert) => filter === 'all' || alert.type === filter)
  const initials = (user?.name || 'U')
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div data-testid="inventory-alerts-page" className="flex min-h-screen bg-slate-50">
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
            className="text-slate-500 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav data-testid="app-sidebar-nav" className="mt-8 space-y-1">
          {navItems.filter((item) => !item.adminOnly || user?.role === 'super_admin').map(({ label, icon: Icon, to, key }) => (
            <NavLink
              key={key}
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
          ))}
        </nav>
      </aside>

      {sidebarOpen && (
        <button
          data-testid="app-sidebar-backdrop"
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Fechar menu"
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          data-testid="app-header"
          className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/80 px-5 py-3 backdrop-blur"
        >
          <div className="flex items-center gap-3">
            <button
              data-testid="app-sidebar-open-btn"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="hidden text-sm font-medium text-slate-500 sm:block">Inventário</span>
          </div>
          <div className="flex items-center gap-2">
            <div
              data-testid="app-user-info"
              className="hidden items-center gap-3 rounded-xl border border-slate-200 px-2.5 py-1.5 sm:flex"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-agro-600 text-xs font-bold text-white">
                {initials}
              </div>
              <div className="leading-tight">
                <p data-testid="app-user-name" className="text-sm font-semibold text-slate-900">{user?.name}</p>
                <p data-testid="app-user-company" className="text-xs text-slate-500">{user?.company || user?.email}</p>
              </div>
            </div>
            <button
              data-testid="app-logout-btn"
              onClick={logout}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
              title="Sair"
              aria-label="Sair"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main data-testid="inventory-alerts-main" className="flex-1 space-y-6 p-5 lg:p-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 data-testid="inventory-alerts-title" className="text-2xl font-bold text-slate-900">Alertas de inventário</h1>
              <p className="text-sm text-slate-500">
                Acompanhe níveis de estoque e lotes vencidos ou próximos do vencimento.
              </p>
            </div>
            <button
              data-testid="inventory-alerts-refresh-btn"
              type="button"
              onClick={() => void loadAlerts()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Atualizar
            </button>
          </div>

          {error && (
            <div data-testid="inventory-alerts-error" role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
              {error}
            </div>
          )}

          <section data-testid="inventory-alerts-summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <SummaryCard testId="inventory-alerts-total-critical" label="Estoque crítico" value={totals.critical} style="text-rose-700" />
            <SummaryCard testId="inventory-alerts-total-low" label="Estoque baixo" value={totals.low} style="text-amber-700" />
            <SummaryCard testId="inventory-alerts-total-medium" label="Atenção" value={totals.medium} style="text-yellow-700" />
            <SummaryCard testId="inventory-alerts-total-expired" label="Lotes vencidos" value={totals.expired} style="text-rose-700" />
            <SummaryCard testId="inventory-alerts-total-expiring" label={`Vencendo em ${expiryWindowDays} dias`} value={totals.expiring} style="text-amber-700" />
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-bold text-slate-900">Alertas ativos</h2>
                <p className="text-sm text-slate-500">A sugestão de reposição não cria pedidos automaticamente.</p>
              </div>
              <div className="flex gap-2" role="group" aria-label="Filtrar alertas">
                {([
                  ['all', 'Todos'],
                  ['stock', 'Estoque'],
                  ['expiration', 'Validade'],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    data-testid={`inventory-alerts-filter-${value}`}
                    aria-pressed={filter === value}
                    onClick={() => setFilter(value)}
                    className={`rounded-lg px-3 py-2 text-sm font-medium ${
                      filter === value ? 'bg-agro-50 text-agro-700' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {loading && alerts.length === 0 ? (
              <div data-testid="inventory-alerts-loading" className="flex items-center justify-center gap-2 px-5 py-16 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                Carregando alertas...
              </div>
            ) : visibleAlerts.length === 0 ? (
              <div data-testid="inventory-alerts-empty" className="flex flex-col items-center px-5 py-16 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h3 className="mt-4 font-semibold text-slate-900">
                  {alerts.length === 0 ? 'Nenhum alerta ativo' : 'Nenhum alerta neste filtro'}
                </h3>
                <p className="mt-1 max-w-md text-sm text-slate-500">
                  {alerts.length === 0
                    ? 'O estoque está dentro dos níveis configurados e não há lotes vencidos ou próximos do vencimento.'
                    : 'Escolha outro filtro para ver os alertas disponíveis.'}
                </p>
              </div>
            ) : (
              <ul data-testid="inventory-alerts-list" className="divide-y divide-slate-100">
                {visibleAlerts.map((alert) => {
                  const presentation = severityPresentation(alert)
                  return (
                    <li key={alert.id} data-testid={`inventory-alert-${alert.id}`} className="flex flex-col gap-4 px-5 py-5 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          alert.severity === 'critical' || alert.severity === 'expired'
                            ? 'bg-rose-50 text-rose-600'
                            : 'bg-amber-50 text-amber-600'
                        }`}>
                          {alert.type === 'stock' ? <Package className="h-5 w-5" /> : <CalendarDays className="h-5 w-5" />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-slate-900">{alert.productName}</h3>
                            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${presentation.style}`}>
                              {presentation.label}
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-slate-500">
                            SKU {alert.sku || 'não informado'}
                            {alert.type === 'expiration' && ` · Lote ${alert.batchNumber}`}
                          </p>
                          {alert.type === 'stock' ? (
                            <p className="mt-2 text-sm text-slate-700">
                              Saldo: <strong>{quantityFmt.format(alert.quantity)} {alert.unit}</strong>
                              {' · '}Mínimo: {quantityFmt.format(alert.stockMin)} {alert.unit}
                            </p>
                          ) : (
                            <p className="mt-2 text-sm text-slate-700">
                              {formatExpiration(alert)} · Validade: {dateFmt.format(new Date(`${alert.expirationDate}T00:00:00Z`))}
                              {' · '}Saldo do lote: {quantityFmt.format(alert.quantity)} {alert.unit}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 lg:justify-end">
                        {alert.type === 'stock' && (
                          <div data-testid={`inventory-alert-${alert.id}-restock`} className="rounded-xl bg-slate-50 px-4 py-2 text-sm">
                            <span className="text-slate-500">Reposição sugerida</span>
                            <div className="font-bold text-slate-900">
                              {alert.stockMin > 0
                                ? `${quantityFmt.format(alert.suggestedRestockQuantity)} ${alert.unit}`
                                : 'Configure o estoque mínimo'}
                            </div>
                          </div>
                        )}
                        <NavLink to="/produtos" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                          Ver produtos
                        </NavLink>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </main>
      </div>
    </div>
  )
}

function SummaryCard({ testId, label, value, style }: { testId: string; label: string; value: number; style: string }) {
  return (
    <div data-testid={testId} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${style}`}>{value}</p>
    </div>
  )
}
