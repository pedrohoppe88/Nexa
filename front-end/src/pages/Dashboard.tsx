import React, { FormEvent, useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Cloud,
  CreditCard,
  Home,
  Loader2,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  History,
  Search,
  Send,
  Settings,
  ShoppingBag,
  Users,
  TrendingUp,
  Truck,
  Wallet,
  X,
  UserCog,
} from 'lucide-react'
import Logo from '../components/Logo'
import { useAuth } from '../context/AuthContext'

function apiBaseUrl() {
  const raw = (import.meta as any).env?.VITE_API_BASE_URL as string | undefined
  return (raw && raw.trim()) || ''
}

type DashboardSeriesPoint = { month: string; revenueCents: number }
type DashboardRecentSale = {
  id: number
  clientId: number
  clientName: string
  purchasedAt: string | null
  amountCents: number
  notes?: string | null
}
type DashboardSummary = {
  clientsTotal: number
  revenueMonthCents: number
  salesMonthCount: number
  avgTicketMonthCents: number
  series: DashboardSeriesPoint[]
  recentSales: DashboardRecentSale[]
}

const tagColors: Record<string, string> = {
  venda: 'bg-emerald-100 text-emerald-700',
  lead: 'bg-agro-100 text-agro-700',
  pagamento: 'bg-amber-100 text-amber-700',
  suporte: 'bg-rose-100 text-rose-700',
  upgrade: 'bg-fuchsia-100 text-fuchsia-700',
}

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

function formatMoneyBRLFromCents(cents: number) {
  return money.format((Number.isFinite(cents) ? cents : 0) / 100)
}

function MiniChart({ data, labels, animate }: { data: number[]; labels: string[]; animate: boolean }) {
  const max = data.length ? Math.max(...data) : 0
  const min = data.length ? Math.min(...data) : 0
  const w = 600
  const h = 220
  const pad = 24
  const step = data.length > 1 ? (w - pad * 2) / (data.length - 1) : w - pad * 2
  const denom = max - min
  const points = (data.length ? data : [0]).map((v, i) => {
    const x = pad + i * step
    const y =
      denom === 0
        ? h / 2
        : h - pad - ((v - min) / denom) * (h - pad * 2)
    return [x, y] as const
  })
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ')
  const area = `${path} L ${points[points.length - 1][0]} ${h - pad} L ${points[0][0]} ${h - pad} Z`

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
      <defs>
        <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#36a142" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#36a142" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3].map((i) => (
        <line
          key={i}
          x1={pad}
          x2={w - pad}
          y1={pad + i * ((h - pad * 2) / 3)}
          y2={pad + i * ((h - pad * 2) / 3)}
          stroke="#e2e8f0"
          strokeDasharray="4 4"
        />
      ))}
      <path
        d={area}
        fill="url(#area)"
        style={{
          opacity: animate ? 1 : 0,
          transition: 'opacity 700ms ease',
        }}
      />
      <path
        d={path}
        pathLength={1}
        fill="none"
        stroke="#36a142"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={1}
        strokeDashoffset={animate ? 0 : 1}
        style={{
          transition: 'stroke-dashoffset 900ms ease',
        }}
      />
      {points.map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r="3.5"
          fill="white"
          stroke="#36a142"
          strokeWidth="2"
          style={{
            opacity: animate ? 1 : 0,
            transform: animate ? 'scale(1)' : 'scale(0)',
            transformOrigin: 'center',
            transformBox: 'fill-box',
            transition: 'transform 420ms ease, opacity 420ms ease',
            transitionDelay: `${140 + i * 70}ms`,
          }}
        />
      ))}
      {labels.map((m, i) => (
        <text
          key={m}
          x={pad + i * step}
          y={h - 4}
          textAnchor="middle"
          fontSize="10"
          fill="#94a3b8"
          fontFamily="Inter, system-ui"
        >
          {m}
        </text>
      ))}
    </svg>
  )
}

const navItems: Array<{ label: string; to?: string; icon: any; key: string; adminOnly?: boolean }> = [
  { label: 'Visão geral', icon: Home, to: '/dashboard', key: 'dashboard' },
  { label: 'Clientes', icon: Users, to: '/clientes', key: 'clientes' },
  { label: 'Produtos', icon: Package, to: '/produtos', key: 'produtos' },
  { label: 'Expedição & Lotes', icon: Truck, to: '/expedicao', key: 'expedicao' },
  { label: 'Vendas', icon: ShoppingBag, to: '/vendas', key: 'vendas' },
  { label: 'WhatsApp', icon: MessageCircle, to: '/whatsapp', key: 'whatsapp' },
  { label: 'Financeiro', icon: Wallet, to: '/financeiro', key: 'financeiro' },
  { label: 'Usuários', icon: UserCog, to: '/usuarios', key: 'usuarios', adminOnly: true },
  { label: 'Logs', icon: History, to: '/logs', key: 'logs', adminOnly: true },
  { label: 'Relatórios', icon: TrendingUp, key: 'relatorios' },
  { label: 'Configurações', icon: Settings, key: 'configuracoes' },
]

function conditionEmoji(desc: string): string {
  const d = desc.toLowerCase()
  if (d.includes('tempestade') && d.includes('granizo')) return '🌨️'
  if (d.includes('tempestade')) return '⛈️'
  if (d.includes('pancadas fortes')) return '🌩️'
  if (d.includes('pancadas')) return '🌦️'
  if (d.includes('chuva forte')) return '🌧️'
  if (d.includes('chuva')) return '🌧️'
  if (d.includes('garoa')) return '🌦️'
  if (d.includes('neve')) return '❄️'
  if (d.includes('neblina')) return '🌫️'
  if (d.includes('nublado')) return '☁️'
  if (d.includes('parcialmente') || d.includes('principalmente')) return '⛅'
  if (d.includes('limpo')) return '☀️'
  return '🌤️'
}

function tempColor(t: number): string {
  if (t >= 35) return 'text-red-500'
  if (t >= 28) return 'text-orange-400'
  if (t >= 20) return 'text-amber-500'
  if (t >= 10) return 'text-agro-600'
  return 'text-sky-600'
}

function renderMd(text: string): React.ReactNode[] {
  const inlineMd = (s: string): React.ReactNode[] =>
    s.split(/(\*\*[^*]+\*\*)/).map((c, j) =>
      c.startsWith('**') && c.endsWith('**')
        ? <strong key={j} className="font-semibold text-slate-800">{c.slice(2, -2)}</strong>
        : <span key={j}>{c}</span>
    )

  return text.split('\n').map((line, i) => {
    if (!line.trim()) return <div key={i} className="h-1.5" />
    if (/^\*\*[^*]+\*\*[:\s]*$/.test(line.trim()))
      return <p key={i} className="font-semibold text-agro-700 text-sm mt-3 mb-0.5">{line.trim().replace(/\*\*/g, '')}</p>
    if (line.match(/^[-•]\s/))
      return (
        <div key={i} className="flex gap-1.5 text-sm text-slate-600 leading-snug">
          <span className="text-agro-400 mt-px shrink-0">•</span>
          <span>{inlineMd(line.slice(2))}</span>
        </div>
      )
    if (/^\d+\.\s/.test(line)) {
      const m = line.match(/^(\d+)\.\s(.+)/)!
      return (
        <div key={i} className="flex gap-1.5 text-sm text-slate-600 leading-snug">
          <span className="text-agro-400 font-medium min-w-[1rem] mt-px shrink-0">{m[1]}.</span>
          <span>{inlineMd(m[2])}</span>
        </div>
      )
    }
    return <p key={i} className="text-sm text-slate-600 leading-relaxed">{inlineMd(line)}</p>
  })
}

function ClimaReplyCard({ reply }: { reply: string }) {
  const sepIdx = reply.indexOf('\n\n---\n')
  const weatherRaw = sepIdx >= 0 ? reply.slice(0, sepIdx) : reply
  const recsRaw = sepIdx >= 0 ? reply.slice(sepIdx + 6).trim() : ''

  const weatherLines = weatherRaw.split('\n').filter(l => l.trim())
  const headerLine = weatherLines[0] || ''
  const cityDisplay = headerLine.replace(/📍\s*/, '').replace(/\s*—.*$/, '').trim()

  const DAY_RE = /^(\w{3} \d{2}\/\d{2}):\s*(.+?)\s*\|\s*(-?\d+)~(-?\d+)°C\s*\|\s*Chuva:\s*([\d.]+)mm\s*\|\s*Vento:\s*([\d.]+)km\/h\s*\|\s*ETo:\s*([\d.]+)mm/
  const days = weatherLines.slice(1).map(line => {
    const m = line.match(DAY_RE)
    if (!m) return null
    return { label: m[1], desc: m[2], tmin: +m[3], tmax: +m[4], rain: +m[5], wind: +m[6], eto: +m[7] }
  }).filter(Boolean) as { label: string; desc: string; tmin: number; tmax: number; rain: number; wind: number; eto: number }[]

  return (
    <div className="mt-4 space-y-3">
      {/* Cabeçalho cidade */}
      <div className="flex items-center gap-2">
        <span className="text-base">📍</span>
        <span className="font-semibold text-slate-800 text-sm">{cityDisplay}</span>
        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-600">
          Previsão 7 dias
        </span>
      </div>

      {/* Cards dos dias */}
      {days.length > 0 && (
        <div className="grid grid-cols-7 gap-1">
          {days.map((day, i) => (
            <div
              key={i}
              className="flex flex-col items-center gap-0.5 rounded-xl border border-slate-100 bg-white px-1 py-2.5 shadow-sm text-center"
            >
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide leading-none">
                {day.label.split(' ')[0]}
              </span>
              <span className="text-[9px] text-slate-400 leading-none mb-0.5">
                {day.label.split(' ')[1]}
              </span>
              <span className="text-xl leading-none my-0.5">{conditionEmoji(day.desc)}</span>
              <span className={`text-xs font-bold leading-none ${tempColor(day.tmax)}`}>
                {day.tmax}°
              </span>
              <span className="text-[10px] text-slate-400 leading-none">{day.tmin}°</span>
              {day.rain > 0 && (
                <span className="text-[9px] text-sky-500 font-medium leading-none mt-1">
                  💧{day.rain}
                </span>
              )}
              <span className="text-[8px] text-earth-400 leading-none mt-0.5">
                {day.eto}mm
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Legenda ETo */}
      <p className="text-[10px] text-slate-400 italic">
        ETo = evapotranspiração da lavoura — referência diária para irrigação (mm/dia)
      </p>

      {/* Recomendações */}
      {recsRaw && (
        <div className="rounded-xl border border-agro-100 bg-agro-50 px-4 py-3 space-y-0.5">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm">🌱</span>
            <span className="text-sm font-semibold text-agro-800">Recomendações Agrícolas</span>
          </div>
          {renderMd(recsRaw)}
        </div>
      )}
    </div>
  )
}

export default function Dashboard() {
  const { user, logout, token } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [summaryError, setSummaryError] = useState<string | null>(null)
  const [animateIn, setAnimateIn] = useState(false)

  const [climaCity, setClimaCity] = useState('')
  const [climaCityLoaded, setClimaCityLoaded] = useState(false)
  const [climaLoading, setClimaLoading] = useState(false)
  const [climaReply, setClimaReply] = useState<string | null>(null)
  const [climaError, setClimaError] = useState<string | null>(null)
  const [aiModel, setAiModel] = useState<'local' | 'groq' | 'claude'>('groq')
  const [pendingModel, setPendingModel] = useState<'claude' | null>(null)

  useEffect(() => {
    if (!token || climaCityLoaded) return
    const loadClientCity = async () => {
      let page = 1
      let totalPages = 1

      while (page <= totalPages) {
        const res = await fetch(`${apiBaseUrl()}/api/clients?page=${page}&pageSize=100`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
          credentials: 'include',
        })
        if (!res.ok) return
        const data = (await res.json().catch(() => ({}))) as any
        const clients = Array.isArray(data?.clients) ? data.clients : []
        const city = clients.find((c: any) => c.city)?.city as string | undefined
        if (city) {
          setClimaCity(city)
          return
        }
        totalPages = Math.max(Number(data?.pagination?.totalPages) || 1, 1)
        page += 1
      }
    }

    loadClientCity()
      .catch(() => {})
      .finally(() => setClimaCityLoaded(true))
  }, [token, climaCityLoaded])

  async function onClimaSubmit(e: FormEvent) {
    e.preventDefault()
    if (!climaCity.trim() || !token) return
    setClimaLoading(true)
    setClimaReply(null)
    setClimaError(null)
    try {
      const res = await fetch(`${apiBaseUrl()}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          message: `Qual a previsão do tempo e recomendações agrícolas para ${climaCity.trim()}?`,
          phone: '',
          model: aiModel,
        }),
        credentials: 'include',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const detail = String(data?.detail || '')
        if (detail.includes('GROQ_API_KEY')) {
          setClimaError('GROQ_API_KEY não configurada no backend. Configure a chave no arquivo .env.')
        } else if (detail.includes('ANTHROPIC_API_KEY')) {
          setClimaError('ANTHROPIC_API_KEY não configurada no backend. Configure a chave no arquivo .env.')
        } else {
          setClimaError('Não foi possível obter a previsão. Tente novamente.')
        }
        return
      }
      setClimaReply(String(data?.reply || ''))
    } catch {
      setClimaError('Erro de conexão com o serviço de IA.')
    } finally {
      setClimaLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    if (!token) return

    setSummaryError(null)
    fetch(`${apiBaseUrl()}/api/dashboard/summary`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      credentials: 'include',
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as any
        if (!res.ok) {
          if (res.status === 401 || res.status === 403 || String(data?.error || '') === 'unauthorized') {
            logout()
            navigate('/login', { replace: true })
            return
          }
          if (res.status === 429) {
            setSummary(null)
            setSummaryError('Muitas requisições. Aguarde alguns instantes e tente novamente.')
            return
          }
          if (res.status === 503) {
            navigate('/status/503', { replace: true, state: { from: location.pathname + location.search } })
            return
          }
          if (res.status >= 500) {
            navigate(`/status/${res.status}`, { replace: true, state: { from: location.pathname + location.search } })
            return
          }
          throw new Error(String(data?.error || res.status))
        }
        const s = data?.summary as DashboardSummary | undefined
        if (!s || typeof s !== 'object') throw new Error('invalid_payload')
        if (!cancelled) setSummary(s)
      })
      .catch((err) => {
        if (cancelled) return
        setSummary(null)
        setSummaryError('Não foi possível carregar os dados do dashboard.')
      })
    return () => {
      cancelled = true
    }
  }, [token, logout, navigate])

  useEffect(() => {
    if (!summary) {
      setAnimateIn(false)
      return
    }
    setAnimateIn(false)
    const id = window.setTimeout(() => setAnimateIn(true), 30)
    return () => window.clearTimeout(id)
  }, [summary])

  const chart = (() => {
    const series = Array.isArray(summary?.series) ? summary!.series : []
    const data = series.map((p) => Number(p.revenueCents) || 0)
    const labels = series.map((p) => {
      const raw = String(p.month || '')
      const d = new Date(`${raw}-01T00:00:00`)
      if (!Number.isFinite(d.getTime())) return raw
      const txt = new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(d)
      const cleaned = txt.replace('.', '')
      return cleaned.slice(0, 1).toLocaleUpperCase('pt-BR') + cleaned.slice(1)
    })
    return { data, labels }
  })()

  const activity = (Array.isArray(summary?.recentSales) ? summary!.recentSales : []).map((s) => {
    const purchasedAt = s.purchasedAt ? new Date(s.purchasedAt) : null
    const now = new Date()
    const diffMs = purchasedAt ? now.getTime() - purchasedAt.getTime() : 0
    const minutes = Math.max(0, Math.floor(diffMs / 60000))
    const hours = Math.floor(minutes / 60)
    const days = Math.floor(hours / 24)
    const time =
      !purchasedAt || !Number.isFinite(purchasedAt.getTime())
        ? '—'
        : days >= 1
          ? `há ${days} d`
          : hours >= 1
            ? `há ${hours} h`
            : minutes >= 1
              ? `há ${minutes} min`
              : 'agora'

    return {
      name: s.clientName || 'Cliente',
      action: 'registrou uma venda',
      amount: formatMoneyBRLFromCents(Number(s.amountCents) || 0),
      time,
      tag: 'venda',
    }
  })

  const stats: Array<{
    label: string
    value: string
    delta?: string
    up?: boolean
    icon: any
    accent: string
  }> = [
    {
      label: 'Receita mensal',
      value: summary ? formatMoneyBRLFromCents(summary.revenueMonthCents) : '—',
      icon: Wallet,
      accent: 'from-agro-500 to-agro-700',
    },
    {
      label: 'Clientes',
      value: summary ? summary.clientsTotal.toLocaleString('pt-BR') : '—',
      icon: Users,
      accent: 'from-emerald-500 to-emerald-700',
    },
    {
      label: 'Pedidos',
      value: summary ? summary.salesMonthCount.toLocaleString('pt-BR') : '—',
      icon: ShoppingBag,
      accent: 'from-amber-500 to-amber-700',
    },
    {
      label: 'Ticket médio',
      value: summary ? formatMoneyBRLFromCents(summary.avgTicketMonthCents) : '—',
      icon: CreditCard,
      accent: 'from-fuchsia-500 to-fuchsia-700',
    },
  ]

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div data-testid="dashboard-page" className="flex min-h-screen bg-slate-50">
      {/* Sidebar */}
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
          {navItems
            .filter((item) => !item.adminOnly || user?.role === 'super_admin')
            .map(({ label, icon: Icon, to, key }) =>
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

        <div
          data-testid="app-sidebar-upgrade-card"
          className="absolute bottom-5 left-5 right-5 rounded-2xl bg-gradient-to-br from-agro-600 to-agro-800 p-4 text-white shadow-leaf"
        >
          <p className="text-sm font-semibold">Módulos disponíveis</p>
          <p className="mt-1 text-xs text-agro-100">
            Clima IA, Financeiro, Rastreabilidade e mais.
          </p>
          <button
            data-testid="app-sidebar-upgrade-btn"
            onClick={() => navigate('/planos')}
            className="mt-3 w-full rounded-lg bg-white/15 px-3 py-2 text-xs font-semibold hover:bg-white/25 transition-colors"
          >
            Ver planos e módulos
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          data-testid="app-sidebar-backdrop"
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main */}
      <div className="flex flex-1 flex-col">
        {/* Topbar */}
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
                id="dashboard-global-search"
                data-testid="app-global-search-input"
                className="input w-80 pl-10"
                placeholder="Buscar clientes, pedidos, relatórios..."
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

        <main data-testid="dashboard-main" className="flex-1 space-y-6 p-5 lg:p-8">
          {summaryError && (
            <div
              data-testid="dashboard-summary-error"
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700"
            >
              {summaryError}
            </div>
          )}
          {/* Stats */}
          <section
            data-testid="dashboard-stats-section"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {stats.map((s, i) => {
              const Icon = s.icon
              const statKey = ['revenue', 'clients', 'orders', 'avg-ticket'][i] ?? `stat-${i}`
              return (
                <div
                  key={s.label}
                  data-testid={`dashboard-stat-${statKey}`}
                  className={`card transition-all duration-500 ease-out ${
                    animateIn ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
                  }`}
                  style={{ transitionDelay: `${i * 80}ms` }}
                >
                  <div className="flex items-start justify-between">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${s.accent} text-white shadow-soft`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    {!!s.delta && (
                      <span
                        data-testid={`dashboard-stat-${statKey}-delta`}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                          s.up ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {s.up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                        {s.delta}
                      </span>
                    )}
                  </div>
                  <p
                    data-testid={`dashboard-stat-${statKey}-label`}
                    className="mt-4 text-sm text-slate-500"
                  >
                    {s.label}
                  </p>
                  <p
                    data-testid={`dashboard-stat-${statKey}-value`}
                    className="text-2xl font-bold text-slate-900"
                  >
                    {s.value}
                  </p>
                </div>
              )
            })}
          </section>

          {/* Chart + side */}
          <section
            data-testid="dashboard-chart-section"
            className="grid grid-cols-1 gap-4 lg:grid-cols-3"
          >
            <div data-testid="dashboard-revenue-card" className="card lg:col-span-2">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">Receita ao longo do ano</h3>
                  <p className="text-sm text-slate-500">Comparativo mensal do ano</p>
                </div>
                <div
                  data-testid="dashboard-period-selector"
                  className="flex gap-1 rounded-xl bg-slate-100 p-1 text-xs"
                >
                  {['Mês', 'Trimestre', 'Ano'].map((t, i) => {
                    const period = ['month', 'quarter', 'year'][i] ?? `p-${i}`
                    return (
                      <button
                        key={t}
                        data-testid={`dashboard-period-${period}-btn`}
                        data-active={i === 2}
                        className={`rounded-lg px-3 py-1.5 font-semibold ${
                          i === 2 ? 'bg-white text-slate-900 shadow' : 'text-slate-500'
                        }`}
                      >
                        {t}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div data-testid="dashboard-chart" className="mt-4">
                <MiniChart data={chart.data} labels={chart.labels} animate={animateIn} />
              </div>
            </div>

            <div data-testid="dashboard-goals-card" className="card">
              <h3 className="text-base font-semibold text-slate-900">Metas do mês</h3>
              <p className="text-sm text-slate-500">Acompanhe o progresso da equipe</p>

              <div className="mt-5 space-y-4">
                {[
                  { label: 'Receita', value: 78, color: 'bg-agro-500', key: 'revenue' },
                  { label: 'Novos clientes', value: 62, color: 'bg-emerald-500', key: 'new-clients' },
                  { label: 'Retenção', value: 91, color: 'bg-amber-500', key: 'retention' },
                  { label: 'NPS', value: 84, color: 'bg-fuchsia-500', key: 'nps' },
                ].map((g) => (
                  <div key={g.label} data-testid={`dashboard-goal-${g.key}`}>
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span
                        data-testid={`dashboard-goal-${g.key}-label`}
                        className="font-medium text-slate-700"
                      >
                        {g.label}
                      </span>
                      <span
                        data-testid={`dashboard-goal-${g.key}-value`}
                        className="text-slate-500"
                      >
                        {g.value}%
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full ${g.color} transition-[width] duration-700 ease-out`}
                        style={{ width: `${animateIn ? g.value : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Clima IA */}
          <section data-testid="dashboard-clima-card" className="card">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-700 text-white shadow-soft">
                <Cloud className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">Clima IA</h3>
                <p className="text-sm text-slate-500">Previsão e recomendações para sua lavoura</p>
              </div>
            </div>

            {/* Seletor de modelo */}
            <div className="mt-4 flex items-center gap-1.5">
              {([
                { key: 'local', label: 'Local', title: 'Busca semântica offline — grátis' },
                { key: 'groq', label: 'Groq', title: 'Llama 3.3 via Groq — rápido e grátis' },
                { key: 'claude', label: 'Claude', title: 'Claude 3 Haiku — usa créditos pagos ($5)' },
              ] as const).map(({ key, label, title }) => (
                <button
                  key={key}
                  type="button"
                  title={title}
                  onClick={() => {
                    if (key === 'claude') { setPendingModel('claude') } else { setAiModel(key) }
                  }}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                    aiModel === key
                      ? key === 'claude'
                        ? 'border-amber-400 bg-amber-50 text-amber-700'
                        : 'border-agro-500 bg-agro-50 text-agro-700'
                      : 'border-slate-200 text-slate-500 hover:border-slate-300 hover:text-slate-700'
                  }`}
                >
                  {key === 'claude' && <span className="text-[9px] font-bold text-amber-500">$</span>}
                  {label}
                  {aiModel === key && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                </button>
              ))}
            </div>

            <form onSubmit={onClimaSubmit} className="mt-3 flex gap-2">
              <input
                data-testid="dashboard-clima-city-input"
                className="input flex-1"
                placeholder="Digite a cidade (ex: Ribeirão Preto - SP)"
                value={climaCity}
                onChange={(e) => setClimaCity(e.target.value)}
              />
              <button
                data-testid="dashboard-clima-submit-btn"
                type="submit"
                className="btn-primary"
                disabled={climaLoading || !climaCity.trim()}
              >
                {climaLoading
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <Send className="h-4 w-4" />}
                {climaLoading ? 'Consultando...' : 'Consultar'}
              </button>
            </form>

            {/* Dialog de confirmação do Claude */}
            {pendingModel === 'claude' && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
                <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                  <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100">
                    <span className="text-xl">⚠️</span>
                  </div>
                  <h3 className="text-center text-base font-bold text-slate-900">Usar Claude (Anthropic)?</h3>
                  <p className="mt-2 text-center text-sm text-slate-500 leading-relaxed">
                    O Claude consome créditos pagos da API Anthropic.{' '}
                    <strong className="text-amber-700">O orçamento é de $5,00 USD</strong>, reservado para a apresentação final.
                  </p>
                  <p className="mt-2 rounded-xl bg-amber-50 border border-amber-100 px-3 py-2 text-center text-xs text-amber-700">
                    Para testes rotineiros use <strong>Groq</strong> ou <strong>Local</strong>.
                  </p>
                  <div className="mt-5 flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPendingModel(null)}
                      className="flex-1 rounded-xl bg-slate-100 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition-colors"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => { setAiModel('claude'); setPendingModel(null) }}
                      className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 transition-colors"
                    >
                      Confirmar
                    </button>
                  </div>
                </div>
              </div>
            )}

            {climaError && (
              <div
                data-testid="dashboard-clima-error"
                role="alert"
                className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                {climaError}
              </div>
            )}

            {climaReply && (
              <div data-testid="dashboard-clima-reply">
                <ClimaReplyCard reply={climaReply} />
              </div>
            )}
          </section>

          {/* Activity */}
          <section data-testid="dashboard-activity-card" className="card">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Atividade recente</h3>
                <p className="text-sm text-slate-500">As últimas movimentações na sua conta</p>
              </div>
              <button
                data-testid="dashboard-activity-view-all-btn"
                className="text-sm font-semibold text-agro-600 hover:text-agro-700"
              >
                Ver tudo
              </button>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-slate-100">
              <table data-testid="dashboard-activity-table" className="min-w-full divide-y divide-slate-100 text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Pessoa</th>
                    <th className="px-4 py-3 font-semibold">Ação</th>
                    <th className="px-4 py-3 font-semibold">Categoria</th>
                    <th className="px-4 py-3 font-semibold text-right">Valor</th>
                    <th className="px-4 py-3 font-semibold text-right">Quando</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {activity.map((a, i) => (
                    <tr
                      key={`${a.name}-${a.time}`}
                      data-testid={`dashboard-activity-row-${i}`}
                      className="hover:bg-slate-50"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-700">
                            {a.name
                              .split(' ')
                              .map((p) => p[0])
                              .join('')}
                          </div>
                          <span
                            data-testid={`dashboard-activity-row-${i}-name`}
                            className="font-medium text-slate-900"
                          >
                            {a.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{a.action}</td>
                      <td className="px-4 py-3">
                        <span
                          data-testid={`dashboard-activity-row-${i}-tag`}
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tagColors[a.tag]}`}
                        >
                          {a.tag}
                        </span>
                      </td>
                      <td
                        data-testid={`dashboard-activity-row-${i}-amount`}
                        className="px-4 py-3 text-right font-semibold text-slate-900"
                      >
                        {a.amount}
                      </td>
                      <td
                        data-testid={`dashboard-activity-row-${i}-time`}
                        className="px-4 py-3 text-right text-slate-500"
                      >
                        {a.time}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  )
}
