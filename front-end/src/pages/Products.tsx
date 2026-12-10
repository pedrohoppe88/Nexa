import { FormEvent, useEffect, useMemo, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Bell,
  Home,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  History,
  Pencil,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  X,
  UserCog,
} from 'lucide-react'
import Logo from '../components/Logo'
import { useAuth } from '../context/AuthContext'
import { productsApi, Product, ProductStatus, ProductUnit, ApiRequestError } from '../api/products'

const UNITS: readonly ProductUnit[] = ['un', 'kg', 'g', 'l', 'ml', 'cx', 'pct', 'fd', 'dz', 'm', 'cm']

const navItems: Array<{ label: string; to?: string; icon: any; key: string; adminOnly?: boolean }> = [
  { label: 'Visão geral', icon: Home, to: '/dashboard', key: 'dashboard' },
  { label: 'Clientes', icon: Users, to: '/clientes', key: 'clientes' },
  { label: 'Produtos', icon: Package, to: '/produtos', key: 'produtos' },
  { label: 'Alertas', icon: Bell, to: '/alertas', key: 'alertas' },
  { label: 'Vendas', icon: ShoppingBag, to: '/vendas', key: 'vendas' },
  { label: 'WhatsApp', icon: MessageCircle, to: '/whatsapp', key: 'whatsapp' },
  { label: 'Financeiro', icon: Wallet, to: '/financeiro', key: 'financeiro' },
  { label: 'Usuários', icon: UserCog, to: '/usuarios', key: 'usuarios', adminOnly: true },
  { label: 'Logs', icon: History, to: '/logs', key: 'logs', adminOnly: true },
  { label: 'Relatórios', icon: TrendingUp, key: 'relatorios' },
  { label: 'Configurações', icon: Settings, key: 'configuracoes' },
]

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const quantityFmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })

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

function parseMoneyBRLToCents(raw: string): number | null {
  const txt = (raw || '').trim()
  if (!txt) return 0
  const normalized = txt.replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '')
  if (!normalized) return null
  const value = Number(normalized)
  if (!Number.isFinite(value) || value < 0) return null
  return Math.round(value * 100)
}

function parseQuantityBR(raw: string): number | null {
  const txt = (raw || '').trim()
  if (!txt) return 0
  const normalized = txt.replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '')
  if (!normalized) return null
  const value = Number(normalized)
  if (!Number.isFinite(value) || value < 0) return null
  if (value > 999_999_999) return null
  return Math.round(value * 1000) / 1000
}

function normalizeSku(raw: string) {
  return (raw || '').trim().toUpperCase().replace(/\s+/g, '-')
}

function isValidSku(raw: string) {
  if (!raw) return true
  return /^[A-Za-z0-9._-]{1,60}$/.test(raw)
}

function normalizeBarcode(raw: string) {
  return (raw || '').replace(/\D/g, '')
}

function isValidBarcode(raw: string) {
  if (!raw) return true
  const d = normalizeBarcode(raw)
  return d.length >= 6 && d.length <= 32
}

function unitLabel(unit: ProductUnit) {
  switch (unit) {
    case 'un':
      return 'unidade(s)'
    case 'kg':
      return 'quilograma(s)'
    case 'g':
      return 'grama(s)'
    case 'l':
      return 'litro(s)'
    case 'ml':
      return 'mililitro(s)'
    case 'cx':
      return 'caixa(s)'
    case 'pct':
      return 'pacote(s)'
    case 'fd':
      return 'fardo(s)'
    case 'dz':
      return 'dúzia(s)'
    case 'm':
      return 'metro(s)'
    case 'cm':
      return 'centímetro(s)'
    default:
      return unit
  }
}

function errorMessageFor(code: string) {
  switch (code) {
    case 'sku_exists':
      return 'Já existe um produto com este SKU.'
    case 'barcode_exists':
      return 'Já existe um produto com este código de barras.'
    case 'invalid_payload':
      return 'Verifique os campos do formulário.'
    case 'not_found':
      return 'Produto não encontrado.'
    default:
      return 'Não foi possível concluir a operação.'
  }
}

type FormState = {
  name: string
  sku: string
  barcode: string
  description: string
  category: string
  unit: ProductUnit
  price: string
  cost: string
  stockQuantity: string
  stockMin: string
  status: ProductStatus
  promotionalPrice: string
  weight: string
  lotNumber: string
  expirationDate: string
  origin: string
  technicalSpec: string
  isKit: boolean
}

const emptyForm: FormState = {
  name: '',
  sku: '',
  barcode: '',
  description: '',
  category: '',
  unit: 'un',
  price: '',
  cost: '',
  stockQuantity: '',
  stockMin: '',
  status: 'ativo',
  promotionalPrice: '',
  weight: '',
  lotNumber: '',
  expirationDate: '',
  origin: '',
  technicalSpec: '',
  isKit: false,
}

function productToForm(product: Product): FormState {
  return {
    name: product.name,
    sku: product.sku || '',
    barcode: product.barcode || '',
    description: product.description || '',
    category: product.category || '',
    unit: product.unit,
    price: (product.priceCents / 100).toFixed(2).replace('.', ','),
    cost: (product.costCents / 100).toFixed(2).replace('.', ','),
    stockQuantity: quantityFmt.format(product.stockQuantity),
    stockMin: quantityFmt.format(product.stockMin),
    status: product.status,
    promotionalPrice: product.promotionalPriceCents > 0 
      ? (product.promotionalPriceCents / 100).toFixed(2).replace('.', ',')
      : '',
    weight: product.weightGrams > 0 ? product.weightGrams.toString() : '',
    lotNumber: product.lotNumber || '',
    expirationDate: product.expirationDate || '',
    origin: product.origin || '',
    technicalSpec: product.technicalSpec || '',
    isKit: product.isKit,
  }
}

export default function Products() {
  const { user, logout, token } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'todos' | ProductStatus>('todos')
  const [categoryFilter, setCategoryFilter] = useState<string>('todas')
  const [products, setProducts] = useState<Product[]>([])
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 50,
    totalItems: 0,
    totalPages: 0,
    statusCounts: { active: 0, inactive: 0 },
    stockCounts: { critical: 0, low: 0, medium: 0 },
    stockValueCents: 0,
  })
  const [categories, setCategories] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [modalTab, setModalTab] = useState<'info' | 'precos' | 'estoque' | 'detalhes'>('info')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editInitial, setEditInitial] = useState<FormState | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  function handleSessionExpired() {
    logout()
    navigate('/login', { replace: true })
  }

  function handleApiError(err: unknown, fallback: string): string | null {
    if (!(err instanceof ApiRequestError)) return fallback
    if (err.status === 401 || err.code === 'unauthorized' || err.status === 403) {
      handleSessionExpired()
      return null
    }
    if (err.status === 429) return 'Muitas requisições. Aguarde alguns instantes e tente novamente.'
    if (err.status === 503) {
      navigate('/status/503', { replace: true, state: { from: location.pathname + location.search } })
      return null
    }
    if (err.status >= 500) {
      navigate(`/status/${err.status}`, { replace: true, state: { from: location.pathname + location.search } })
      return null
    }
    return errorMessageFor(err.code) || fallback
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
    productsApi.list(token, {
      page,
      pageSize: 50,
      q: debouncedQuery.trim() || undefined,
      status: statusFilter === 'todos' ? undefined : statusFilter,
      category: categoryFilter === 'todas' ? undefined : categoryFilter,
    })
      .then((data) => {
        if (cancelled) return
        setProducts(Array.isArray(data.products) ? data.products : [])
        setPagination(data.pagination)
        setCategories(data.categories)
        setLoading(false)
      })
      .catch((err) => {
        if (cancelled) return
        setProducts([])
        setLoading(false)
        const message = handleApiError(err, 'Não foi possível carregar os produtos.')
        if (message) setPageError(message)
      })
    return () => {
      cancelled = true
    }
  }, [token, page, debouncedQuery, statusFilter, categoryFilter])

  const filtered = products
  const totals = {
    active: pagination.statusCounts.active,
    inactive: pagination.statusCounts.inactive,
    criticalStock: pagination.stockCounts.critical,
    lowStock: pagination.stockCounts.low,
    mediumStock: pagination.stockCounts.medium,
    stockValueCents: pagination.stockValueCents,
  }

  const initials = initialsFromName(user?.name || 'U')

  const isEditing = editingId !== null
  const hasChanges = useMemo(() => {
    if (!isEditing || !editInitial) return true
    return JSON.stringify(form) !== JSON.stringify(editInitial)
  }, [form, editInitial, isEditing])

  function openCreateModal() {
    setEditingId(null)
    setEditInitial(null)
    setFormError(null)
    setModalTab('info')
    setForm(emptyForm)
    setModalOpen(true)
  }

  function openEditModal(product: Product) {
    const initial = productToForm(product)
    setEditingId(product.id)
    setEditInitial(initial)
    setForm(initial)
    setFormError(null)
    setModalTab('info')
    setModalOpen(true)
  }

  function closeModal() {
    if (saving) return
    setModalOpen(false)
    setModalTab('info')
    setEditingId(null)
    setEditInitial(null)
    setFormError(null)
    setForm(emptyForm)
  }

  function openDeleteModal(product: Product) {
    setDeleteTarget(product)
    setDeleteError(null)
    setDeleteBusy(false)
  }

  function closeDeleteModal() {
    if (deleteBusy) return
    setDeleteTarget(null)
    setDeleteError(null)
  }

  function update<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!token) return

    const name = form.name.trim()
    if (name.length < 2 || name.length > 160) {
      setFormError('Nome deve ter entre 2 e 160 caracteres.')
      return
    }

    const sku = normalizeSku(form.sku)
    if (!isValidSku(sku)) {
      setFormError('SKU deve conter apenas letras, números, "." "_" ou "-".')
      return
    }

    const barcode = normalizeBarcode(form.barcode)
    if (form.barcode.trim() && !isValidBarcode(barcode)) {
      setFormError('Código de barras deve conter entre 6 e 32 dígitos.')
      return
    }

    const description = form.description.trim()
    if (description.length > 2000) {
      setFormError('Descrição muito longa (máximo 2000 caracteres).')
      return
    }

    const category = form.category.trim()
    if (category.length > 80) {
      setFormError('Categoria muito longa (máximo 80 caracteres).')
      return
    }

    const priceCents = parseMoneyBRLToCents(form.price)
    if (priceCents === null) {
      setFormError('Preço de venda inválido.')
      return
    }
    const costCents = parseMoneyBRLToCents(form.cost)
    if (costCents === null) {
      setFormError('Preço de custo inválido.')
      return
    }

    const promotionalPriceCents = parseMoneyBRLToCents(form.promotionalPrice) || 0
    if (promotionalPriceCents > priceCents && priceCents > 0) {
      setFormError('O preço promocional não pode ser maior que o preço normal.')
      return
    }

    const weightGrams = parseInt(form.weight) || 0
    if (form.weight && (isNaN(weightGrams) || weightGrams < 0)) {
      setFormError('Peso inválido.')
      return
    }

    const stockQuantity = parseQuantityBR(form.stockQuantity)
    if (stockQuantity === null) {
      setFormError('Estoque atual inválido.')
      return
    }
    const stockMin = parseQuantityBR(form.stockMin)
    if (stockMin === null) {
      setFormError('Estoque mínimo inválido.')
      return
    }

    const payload = {
      name,
      sku: sku || null,
      barcode: barcode || null,
      description: description || null,
      category: category || null,
      unit: form.unit,
      priceCents,
      costCents,
      stockQuantity,
      stockMin,
      status: form.status,
      promotionalPriceCents,
      weightGrams,
      lotNumber: form.lotNumber.trim() || null,
      expirationDate: form.expirationDate || null,
      origin: form.origin.trim() || null,
      technicalSpec: form.technicalSpec.trim() || null,
      isKit: form.isKit,
    }

    setSaving(true)
    setFormError(null)
    try {
      if (isEditing && editingId !== null) {
        const res = await productsApi.update(token, editingId, payload)
        setProducts((prev) => prev.map((p) => (p.id === editingId ? res.product : p)))
      } else {
        const res = await productsApi.create(token, payload)
        setProducts((prev) => [...prev, res.product])
      }
      setModalOpen(false)
      setEditingId(null)
      setEditInitial(null)
      setForm(emptyForm)
    } catch (err) {
      const message = handleApiError(err, 'Não foi possível salvar o produto.')
      if (message) setFormError(message)
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!token || !deleteTarget) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await productsApi.delete(token, deleteTarget.id)
      setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id))
      setDeleteTarget(null)
    } catch (err) {
      const message = handleApiError(err, 'Não foi possível excluir o produto.')
      if (message) setDeleteError(message)
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div data-testid="products-page" className="flex min-h-screen bg-slate-50">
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
                id="products-header-search"
                data-testid="products-header-search-input"
                className="input w-80 pl-10"
                placeholder="Buscar por nome, SKU, código ou categoria..."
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
              type="button"
              onClick={() => navigate('/alertas')}
              aria-label="Abrir alertas de inventário"
              title="Alertas de inventário"
              className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100"
            >
              <Bell className="h-5 w-5" />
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

        <main data-testid="products-main" className="flex-1 space-y-6 p-5 lg:p-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 data-testid="products-page-title" className="text-2xl font-bold text-slate-900">
                Produtos
              </h1>
              <p className="text-sm text-slate-500">
                Cadastre, organize e acompanhe seu portfólio de produtos e estoque.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                id="products-new-btn"
                data-testid="products-new-btn"
                type="button"
                className="btn-primary"
                onClick={openCreateModal}
              >
                <Plus className="h-4 w-4" />
                Novo produto
              </button>
              <NavLink
                to="/alertas"
                data-testid="products-alerts-link"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Bell className="h-4 w-4" />
                Alertas de estoque
              </NavLink>
            </div>
          </div>

          {pageError && (
            <div
              data-testid="products-page-error"
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700"
            >
              {pageError}
            </div>
          )}

          <section
            data-testid="products-totals-section"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6"
          >
            <div data-testid="products-total-active" className="card">
              <p className="text-sm text-slate-500">Ativos</p>
              <p data-testid="products-total-active-value" className="mt-1 text-2xl font-bold text-slate-900">
                {totals.active}
              </p>
              <p className="mt-1 text-sm text-slate-500">disponíveis para venda</p>
            </div>
            <div data-testid="products-total-inactive" className="card">
              <p className="text-sm text-slate-500">Inativos</p>
              <p data-testid="products-total-inactive-value" className="mt-1 text-2xl font-bold text-slate-900">
                {totals.inactive}
              </p>
              <p className="mt-1 text-sm text-slate-500">fora da vitrine</p>
            </div>
            <div data-testid="products-total-low-stock" className="card">
              <p className="text-sm text-slate-500">Estoque baixo</p>
              <p data-testid="products-total-low-stock-value" className="mt-1 text-2xl font-bold text-amber-600">
                {totals.lowStock}
              </p>
              <p className="mt-1 text-sm text-slate-500">acima de zero até o mínimo</p>
            </div>
            <div data-testid="products-total-critical-stock" className="card">
              <p className="text-sm text-slate-500">Estoque crítico</p>
              <p data-testid="products-total-critical-stock-value" className="mt-1 text-2xl font-bold text-rose-600">
                {totals.criticalStock}
              </p>
              <p className="mt-1 text-sm text-slate-500">sem saldo disponível</p>
            </div>
            <div data-testid="products-total-medium-stock" className="card">
              <p className="text-sm text-slate-500">Atenção</p>
              <p data-testid="products-total-medium-stock-value" className="mt-1 text-2xl font-bold text-yellow-600">
                {totals.mediumStock}
              </p>
              <p className="mt-1 text-sm text-slate-500">até 2× o estoque mínimo</p>
            </div>
            <div data-testid="products-total-stock-value" className="card">
              <p className="text-sm text-slate-500">Valor em estoque</p>
              <p
                data-testid="products-total-stock-value-amount"
                className="mt-1 text-2xl font-bold text-slate-900"
              >
                {formatMoneyBRLFromCents(totals.stockValueCents)}
              </p>
              <p className="mt-1 text-sm text-slate-500">baseado no custo</p>
            </div>
          </section>

          <section data-testid="products-list-card" className="card p-0">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-5 md:flex-row md:items-center md:justify-between">
              <div className="relative md:hidden">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="products-search-mobile"
                  data-testid="products-search-mobile-input"
                  className="input pl-10"
                  placeholder="Buscar produtos..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="products-status-filter" className="sr-only">Filtrar por status</label>
                <select
                  id="products-status-filter"
                  data-testid="products-status-filter-select"
                  className="input"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as 'todos' | ProductStatus)
                    setPage(1)
                  }}
                >
                  <option value="todos">Todos os status</option>
                  <option value="ativo">Ativos</option>
                  <option value="inativo">Inativos</option>
                </select>
                <label htmlFor="products-category-filter" className="sr-only">Filtrar por categoria</label>
                <select
                  id="products-category-filter"
                  data-testid="products-category-filter-select"
                  className="input"
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value)
                    setPage(1)
                  }}
                >
                  <option value="todas">Todas as categorias</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div data-testid="products-count" className="text-sm text-slate-500">
                {loading ? 'Carregando...' : `${pagination.totalItems} produtos`}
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
              <table data-testid="products-table" className="min-w-full divide-y divide-slate-100 text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Produto</th>
                    <th className="px-5 py-3 font-semibold">SKU / Código</th>
                    <th className="px-5 py-3 font-semibold">Categoria</th>
                    <th className="px-5 py-3 font-semibold text-right">Estoque</th>
                    <th className="px-5 py-3 font-semibold text-right">Preço</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody data-testid="products-table-body" className="divide-y divide-slate-100 bg-white">
                  {loading ? (
                    [...Array(6)].map((_, i) => (
                      <tr key={i} data-testid={`products-row-skeleton-${i}`}>
                        {[...Array(7)].map((__, j) => (
                          <td key={j} className="px-5 py-4">
                            <div className="h-4 w-full max-w-[160px] animate-pulse rounded bg-slate-100" />
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : filtered.length ? (
                    filtered.map((p) => {
                      const critical = p.stockQuantity <= 0 && p.status === 'ativo'
                      const low = p.stockQuantity > 0 && p.stockQuantity <= p.stockMin && p.status === 'ativo'
                      const medium =
                        p.stockMin > 0 &&
                        p.stockQuantity > p.stockMin &&
                        p.stockQuantity <= p.stockMin * 2 &&
                        p.status === 'ativo'
                      const stockLevel = critical ? 'critical' : low ? 'low' : medium ? 'medium' : 'normal'
                      return (
                        <tr
                          key={p.id}
                          data-testid={`products-row-${p.id}`}
                          data-status={p.status}
                          data-low-stock={critical || low}
                          data-stock-level={stockLevel}
                          className="hover:bg-slate-50"
                        >
                          <td className="px-5 py-4">
                            <div
                              data-testid={`products-row-${p.id}-name`}
                              className="font-medium text-slate-900"
                            >
                              {p.name}
                            </div>
                            {p.description && (
                              <div className="line-clamp-1 text-xs text-slate-500">{p.description}</div>
                            )}
                          </td>
                          <td className="px-5 py-4 text-slate-700">
                            <div data-testid={`products-row-${p.id}-sku`} className="font-medium">
                              {p.sku || <span className="text-slate-400">—</span>}
                            </div>
                            <div data-testid={`products-row-${p.id}-barcode`} className="text-xs text-slate-500">
                              {p.barcode || ''}
                            </div>
                          </td>
                          <td data-testid={`products-row-${p.id}-category`} className="px-5 py-4 text-slate-700">
                            {p.category || <span className="text-slate-400">—</span>}
                          </td>
                          <td className="px-5 py-4 text-right">
                            <div
                              data-testid={`products-row-${p.id}-stock`}
                              className={`font-semibold ${
                                critical ? 'text-rose-600' : low ? 'text-amber-600' : medium ? 'text-yellow-700' : 'text-slate-900'
                              }`}
                            >
                              {quantityFmt.format(p.stockQuantity)} {p.unit}
                            </div>
                            <div className="text-xs text-slate-500">mín {quantityFmt.format(p.stockMin)}</div>
                            {stockLevel !== 'normal' && (
                              <span
                                data-testid={`products-row-${p.id}-stock-alert`}
                                className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                                  critical
                                    ? 'bg-rose-50 text-rose-700'
                                    : low
                                      ? 'bg-amber-50 text-amber-700'
                                      : 'bg-yellow-50 text-yellow-700'
                                }`}
                              >
                                {critical ? 'Crítico' : low ? 'Baixo' : 'Atenção'}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4 text-right">
                            <div
                              data-testid={`products-row-${p.id}-price`}
                              className="font-semibold text-slate-900"
                            >
                              {formatMoneyBRLFromCents(p.priceCents)}
                            </div>
                            <div className="text-xs text-slate-500">
                              custo {formatMoneyBRLFromCents(p.costCents)}
                            </div>
                            <div className="mt-1 text-[10px] font-bold uppercase tracking-tight text-emerald-600">
                              margem {p.marginPercentage}%
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              data-testid={`products-row-${p.id}-status-badge`}
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                                p.status === 'ativo'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {p.status === 'ativo' ? 'Ativo' : 'Inativo'}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                data-testid={`products-row-${p.id}-edit-btn`}
                                type="button"
                                className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
                                title="Editar"
                                onClick={() => openEditModal(p)}
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                data-testid={`products-row-${p.id}-delete-btn`}
                                type="button"
                                className="rounded-xl p-2 text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                                title="Excluir"
                                onClick={() => openDeleteModal(p)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  ) : (
                    <tr data-testid="products-empty-row">
                      <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                        Nenhum produto encontrado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>

      {modalOpen && (
        <div
          data-testid="products-form-modal"
          data-mode={isEditing ? 'edit' : 'create'}
          data-tab={modalTab}
          role="dialog"
          aria-modal="true"
          aria-labelledby="products-form-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="flex w-full max-w-5xl max-h-[85vh] flex-col overflow-hidden rounded-2xl bg-white shadow-soft">
            <div className="p-6 pb-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2
                    id="products-form-modal-title"
                    data-testid="products-form-modal-title"
                    className="text-lg font-bold text-slate-900"
                  >
                    {isEditing ? 'Editar produto' : 'Novo produto'}
                  </h2>
                  <p className="text-sm text-slate-500">
                    {isEditing ? 'Atualize as informações do produto.' : 'Cadastre um novo item no catálogo.'}
                  </p>
                </div>
                <button
                  data-testid="products-form-modal-close-btn"
                  type="button"
                  className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
                  onClick={closeModal}
                  disabled={saving}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div
                  data-testid="products-form-tabs"
                  role="tablist"
                  className="inline-flex rounded-xl bg-slate-100 p-1"
                >
                  <button
                    data-testid="products-form-tab-info"
                    data-active={modalTab === 'info'}
                    role="tab"
                    type="button"
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                      modalTab === 'info'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    onClick={() => setModalTab('info')}
                  >
                    Informações
                  </button>
                  <button
                    data-testid="products-form-tab-precos"
                    data-active={modalTab === 'precos'}
                    role="tab"
                    type="button"
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                      modalTab === 'precos'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    onClick={() => setModalTab('precos')}
                  >
                    Preços
                  </button>
                  <button
                    data-testid="products-form-tab-estoque"
                    data-active={modalTab === 'estoque'}
                    role="tab"
                    type="button"
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                      modalTab === 'estoque'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    onClick={() => setModalTab('estoque')}
                  >
                    Estoque
                  </button>
                  <button
                    data-testid="products-form-tab-detalhes"
                    data-active={modalTab === 'detalhes'}
                    role="tab"
                    type="button"
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                      modalTab === 'detalhes'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    onClick={() => setModalTab('detalhes')}
                  >
                    Detalhes
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-6 pb-6 pr-5">
              <form
                id="products-form"
                data-testid="products-form"
                data-tab={modalTab}
                className="space-y-4"
                onSubmit={handleSubmit}
              >
                {formError && (
                  <div
                    data-testid="products-form-error"
                    role="alert"
                    className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />
                    <span>{formError}</span>
                  </div>
                )}

                {modalTab === 'info' && (
                  <>
                    <div>
                      <label className="label" htmlFor="products-form-name">
                        Nome <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="products-form-name"
                        name="name"
                        data-testid="products-form-name-input"
                        className="input"
                        placeholder="Ex.: Refrigerante Cola 2L"
                        value={form.name}
                        onChange={(e) => update('name', e.target.value)}
                        maxLength={160}
                        disabled={saving}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="label" htmlFor="products-form-sku">SKU</label>
                        <input
                          id="products-form-sku"
                          name="sku"
                          data-testid="products-form-sku-input"
                          className="input"
                          placeholder="Ex.: REF-COLA-2L"
                          value={form.sku}
                          onChange={(e) => update('sku', e.target.value)}
                          onBlur={() => update('sku', normalizeSku(form.sku))}
                          maxLength={60}
                          disabled={saving}
                        />
                        <p className="mt-1 text-xs text-slate-500">
                          Letras, números, ponto, hífen ou underscore. Será convertido para maiúsculas.
                        </p>
                      </div>
                      <div>
                        <label className="label" htmlFor="products-form-barcode">Código de barras</label>
                        <input
                          id="products-form-barcode"
                          name="barcode"
                          data-testid="products-form-barcode-input"
                          className="input"
                          placeholder="Ex.: 7891234567890"
                          value={form.barcode}
                          onChange={(e) => update('barcode', normalizeBarcode(e.target.value))}
                          inputMode="numeric"
                          maxLength={32}
                          disabled={saving}
                        />
                        <p className="mt-1 text-xs text-slate-500">Entre 6 e 32 dígitos.</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="label" htmlFor="products-form-category">Categoria</label>
                        <input
                          id="products-form-category"
                          name="category"
                          data-testid="products-form-category-input"
                          className="input"
                          placeholder="Ex.: Bebidas"
                          value={form.category}
                          onChange={(e) => update('category', e.target.value)}
                          maxLength={80}
                          disabled={saving}
                          list="products-form-category-options"
                        />
                        <datalist id="products-form-category-options">
                          {categories.map((c) => (
                            <option key={c} value={c} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="label" htmlFor="products-form-unit">
                          Unidade <span className="text-rose-600">*</span>
                        </label>
                        <select
                          id="products-form-unit"
                          name="unit"
                          data-testid="products-form-unit-select"
                          className="input"
                          value={form.unit}
                          onChange={(e) => update('unit', e.target.value as ProductUnit)}
                          disabled={saving}
                          required
                        >
                          {UNITS.map((u) => (
                            <option key={u} value={u}>
                              {u} — {unitLabel(u)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="label" htmlFor="products-form-status">Status</label>
                      <select
                        id="products-form-status"
                        name="status"
                        data-testid="products-form-status-select"
                        className="input"
                        value={form.status}
                        onChange={(e) => update('status', e.target.value as ProductStatus)}
                        disabled={saving}
                      >
                        <option value="ativo">Ativo</option>
                        <option value="inativo">Inativo</option>
                      </select>
                    </div>
                  </>
                )}

                {modalTab === 'precos' && (
                  <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="label" htmlFor="products-form-price">
                          Preço de venda (R$) <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="products-form-price"
                          name="price"
                          data-testid="products-form-price-input"
                          className="input"
                          placeholder="0,00"
                          value={form.price}
                          onChange={(e) => update('price', e.target.value)}
                          inputMode="decimal"
                          disabled={saving}
                          required
                        />
                      </div>
                      <div>
                        <label className="label" htmlFor="products-form-cost">Preço de custo (R$)</label>
                        <input
                          id="products-form-cost"
                          name="cost"
                          data-testid="products-form-cost-input"
                          className="input"
                          placeholder="0,00"
                          value={form.cost}
                          onChange={(e) => update('cost', e.target.value)}
                          inputMode="decimal"
                          disabled={saving}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="label" htmlFor="products-form-promo">Preço promocional (R$)</label>
                        <input
                          id="products-form-promo"
                          name="promotionalPrice"
                          className="input"
                          placeholder="0,00"
                          value={form.promotionalPrice}
                          onChange={(e) => update('promotionalPrice', e.target.value)}
                          inputMode="decimal"
                          disabled={saving}
                        />
                      </div>
                      <div>
                        <label className="label" htmlFor="products-form-weight">Peso (gramas)</label>
                        <input
                          id="products-form-weight"
                          name="weight"
                          className="input"
                          placeholder="Ex.: 500"
                          value={form.weight}
                          onChange={(e) => update('weight', e.target.value)}
                          inputMode="numeric"
                          disabled={saving}
                        />
                      </div>
                    </div>
                  </>
                )}

                {modalTab === 'estoque' && (
                  <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="label" htmlFor="products-form-stock">Estoque atual</label>
                        <input
                          id="products-form-stock"
                          name="stockQuantity"
                          data-testid="products-form-stock-input"
                          className="input"
                          placeholder="0"
                          value={form.stockQuantity}
                          onChange={(e) => update('stockQuantity', e.target.value)}
                          inputMode="decimal"
                          disabled={saving}
                        />
                      </div>
                      <div>
                        <label className="label" htmlFor="products-form-stock-min">Estoque mínimo</label>
                        <input
                          id="products-form-stock-min"
                          name="stockMin"
                          data-testid="products-form-stock-min-input"
                          className="input"
                          placeholder="0"
                          value={form.stockMin}
                          onChange={(e) => update('stockMin', e.target.value)}
                          inputMode="decimal"
                          disabled={saving}
                        />
                        <p className="mt-1 text-xs text-slate-500">
                          Avisaremos quando o estoque atingir esse valor.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="label" htmlFor="products-form-lot">Lote</label>
                        <input
                          id="products-form-lot"
                          name="lotNumber"
                          className="input"
                          placeholder="Ex.: LOT123"
                          value={form.lotNumber}
                          onChange={(e) => update('lotNumber', e.target.value)}
                          disabled={saving}
                        />
                      </div>
                      <div>
                        <label className="label" htmlFor="products-form-expiry">Data de validade</label>
                        <input
                          id="products-form-expiry"
                          name="expirationDate"
                          type="date"
                          className="input"
                          value={form.expirationDate}
                          onChange={(e) => update('expirationDate', e.target.value)}
                          disabled={saving}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="label" htmlFor="products-form-origin">Origem</label>
                      <input
                        id="products-form-origin"
                        name="origin"
                        className="input"
                        placeholder="Ex.: Importado / Nacional"
                        value={form.origin}
                        onChange={(e) => update('origin', e.target.value)}
                        disabled={saving}
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        id="products-form-iskit"
                        name="isKit"
                        type="checkbox"
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                        checked={form.isKit}
                        onChange={(e) => update('isKit', e.target.checked)}
                        disabled={saving}
                      />
                      <label htmlFor="products-form-iskit" className="text-sm font-medium text-slate-700">
                        Este produto é um kit (conjunto de itens)
                      </label>
                    </div>
                  </>
                )}

                {modalTab === 'detalhes' && (
                  <>
                    <div>
                      <label className="label" htmlFor="products-form-description">Descrição</label>
                      <textarea
                        id="products-form-description"
                        name="description"
                        data-testid="products-form-description-input"
                        className="input min-h-[96px] resize-y"
                        placeholder="Detalhes, especificações, observações..."
                        value={form.description}
                        onChange={(e) => update('description', e.target.value)}
                        maxLength={2000}
                        disabled={saving}
                      />
                    </div>

                    <div>
                      <label className="label" htmlFor="products-form-tech">Ficha técnica</label>
                      <textarea
                        id="products-form-tech"
                        name="technicalSpec"
                        className="input min-h-[96px] resize-y"
                        placeholder="Especificações detalhadas do produto..."
                        value={form.technicalSpec}
                        onChange={(e) => update('technicalSpec', e.target.value)}
                        disabled={saving}
                      />
                    </div>
                  </>
                )}
              </form>
            </div>

            <div className="border-t border-slate-200 bg-white px-6 py-4">
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  data-testid="products-form-cancel-btn"
                  type="button"
                  className="btn-ghost border border-slate-200"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancelar
                </button>
                <button
                  id="products-form-submit-btn"
                  data-testid="products-form-submit-btn"
                  type="submit"
                  form="products-form"
                  className="btn-primary"
                  disabled={saving || (isEditing && !hasChanges)}
                >
                  {!isEditing && <Plus className="h-4 w-4" />}
                  {saving ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Criar produto'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          data-testid="products-delete-modal"
          data-target-id={deleteTarget.id}
          role="dialog"
          aria-modal="true"
          aria-labelledby="products-delete-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center"
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2
                id="products-delete-modal-title"
                data-testid="products-delete-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                Excluir produto
              </h2>
              <button
                data-testid="products-delete-modal-close-btn"
                className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
                onClick={closeDeleteModal}
                disabled={deleteBusy}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 px-5 py-5">
              {deleteError && (
                <div
                  data-testid="products-delete-error"
                  role="alert"
                  className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                >
                  {deleteError}
                </div>
              )}
              <p className="text-sm text-slate-700">
                Tem certeza que deseja excluir <span className="font-semibold">{deleteTarget.name}</span>? Esta ação
                não pode ser desfeita.
              </p>

              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                <button
                  data-testid="products-delete-cancel-btn"
                  type="button"
                  className="btn-ghost"
                  onClick={closeDeleteModal}
                  disabled={deleteBusy}
                >
                  Cancelar
                </button>
                <button
                  data-testid="products-delete-confirm-btn"
                  type="button"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:bg-rose-700 disabled:opacity-60"
                  onClick={confirmDelete}
                  disabled={deleteBusy}
                >
                  {deleteBusy ? 'Excluindo...' : 'Excluir'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
