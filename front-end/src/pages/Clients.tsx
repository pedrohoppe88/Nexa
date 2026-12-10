import { FormEvent, useEffect, useMemo, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  Home,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Package,
  History,
  KeyRound,
  Pencil,
  Phone,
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

type ClientStatus = 'ativo' | 'inativo'

type ClientType = 'Pessoa física' | 'Restaurante' | 'Mercado' | 'Empório' | 'Distribuidor'

type ClientPreferences = {
  text?: string
}

type Purchase = {
  id: number
  purchasedAt: string | null
  amountCents: number
  notes?: string | null
}

type Client = {
  id: number
  name: string
  email: string
  phone?: string | null
  cpfCnpj?: string | null
  clientType?: ClientType | null
  birthDate?: string | null
  city?: string | null
  state?: string | null
  cep?: string | null
  addressStreet?: string | null
  addressNumber?: string | null
  addressComplement?: string | null
  addressNeighborhood?: string | null
  address?: string | null
  social?: string | null
  preferences?: ClientPreferences | null
  status: ClientStatus
  lastContactAt: string
  totalSpendCents: number
  purchasesCount?: number
  avgTicketCents?: number
  recurrenceDays?: number | null
  lastPurchaseAt?: string | null
}

type ClientsPagination = {
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
  statusCounts: {
    active: number
    inactive: number
  }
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
const clientTypes: readonly ClientType[] = ['Pessoa física', 'Restaurante', 'Mercado', 'Empório', 'Distribuidor']
const emailDomains = [
  'gmail.com',
  'outlook.com',
  'hotmail.com',
  'yahoo.com',
  'icloud.com',
  'live.com',
  'proton.me',
  'protonmail.com',
  'uol.com.br',
  'bol.com.br',
  'terra.com.br',
] as const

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

function normalizeClientName(raw: string) {
  const trimmed = raw.trim().replace(/\s+/g, ' ')
  if (!trimmed) return ''

  const isWholeStringUpper =
    trimmed.includes(' ') &&
    trimmed === trimmed.toLocaleUpperCase('pt-BR') &&
    trimmed !== trimmed.toLocaleLowerCase('pt-BR')

  const cap = (value: string) => {
    const isAllUpperToken =
      value.length >= 2 &&
      value === value.toLocaleUpperCase('pt-BR') &&
      value !== value.toLocaleLowerCase('pt-BR')
    if (isAllUpperToken && !isWholeStringUpper) return value
    const lower = value.toLocaleLowerCase('pt-BR')
    if (!lower) return ''
    return lower.slice(0, 1).toLocaleUpperCase('pt-BR') + lower.slice(1)
  }

  const capToken = (token: string) =>
    token
      .split('-')
      .map((part) => part.split("'").map(cap).join("'"))
      .join('-')

  return trimmed.split(' ').map(capToken).join(' ')
}

function normalizePhoneBR(raw: string) {
  const digits = (raw || '').replace(/\D/g, '')
  if (!digits) return ''
  const withoutCountry = digits.length >= 12 && digits.startsWith('55') ? digits.slice(2) : digits
  if (withoutCountry.length === 11) {
    const ddd = withoutCountry.slice(0, 2)
    const first = withoutCountry.slice(2, 7)
    const last = withoutCountry.slice(7, 11)
    return `(${ddd}) ${first}-${last}`
  }
  if (withoutCountry.length === 10) {
    const ddd = withoutCountry.slice(0, 2)
    const first = withoutCountry.slice(2, 6)
    const last = withoutCountry.slice(6, 10)
    return `(${ddd}) ${first}-${last}`
  }
  return raw.trim()
}

function phoneDigitsBR(raw: string) {
  const digits = (raw || '').replace(/\D/g, '')
  if (!digits) return ''
  const withoutCountry = digits.length >= 12 && digits.startsWith('55') ? digits.slice(2) : digits
  return withoutCountry
}

function isValidPhoneBR(raw: string) {
  const d = phoneDigitsBR(raw)
  return d.length === 10 || d.length === 11
}

function normalizeCpfCnpj(raw: string) {
  return (raw || '').replace(/\D/g, '')
}

function formatCpfCnpj(raw: string) {
  const d = normalizeCpfCnpj(raw)
  if (d.length === 11) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`
  if (d.length === 14)
    return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12, 14)}`
  return raw.trim()
}

function isValidCpfCnpj(raw: string) {
  const d = normalizeCpfCnpj(raw)
  return d.length === 11 || d.length === 14
}

function isValidCpf(raw: string) {
  return normalizeCpfCnpj(raw).length === 11
}

function isValidCnpj(raw: string) {
  return normalizeCpfCnpj(raw).length === 14
}

function normalizeStateBR(raw: string) {
  return (raw || '').trim().toUpperCase()
}

function normalizeCepBR(raw: string) {
  return (raw || '').replace(/\D/g, '')
}

function formatCepBR(raw: string) {
  const d = normalizeCepBR(raw)
  if (d.length === 8) return `${d.slice(0, 5)}-${d.slice(5, 8)}`
  return raw.trim()
}

function isValidCepBR(raw: string) {
  return normalizeCepBR(raw).length === 8
}

function formatMoneyBRLFromCents(cents: number) {
  return money.format((Number.isFinite(cents) ? cents : 0) / 100)
}

function validatePortalPassword(password: string, confirm: string, mismatchMessage: string): string | null {
  if (password !== confirm) return mismatchMessage
  if (
    password.length < 12 ||
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/[0-9]/.test(password) ||
    !/[^A-Za-z0-9\s]/.test(password)
  ) {
    return 'A senha do portal precisa ter 12 caracteres, incluindo maiúscula, minúscula, número e símbolo.'
  }
  return null
}

function parseMoneyBRLToCents(raw: string) {
  const txt = (raw || '').trim()
  if (!txt) return null
  const normalized = txt.replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '')
  const value = Number(normalized)
  if (!Number.isFinite(value) || value < 0) return null
  return Math.round(value * 100)
}

export default function Clients() {
  const { user, logout, token } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'todos' | ClientStatus>('todos')
  const [clients, setClients] = useState<Client[]>([])
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState<ClientsPagination>({
    page: 1,
    pageSize: 50,
    totalItems: 0,
    totalPages: 0,
    statusCounts: { active: 0, inactive: 0 },
  })
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [modalTab, setModalTab] = useState<'pessoais' | 'endereco' | 'interacoes' | 'vendas'>('pessoais')

  const [editingId, setEditingId] = useState<number | null>(null)
  const [editInitial, setEditInitial] = useState<{
    id: number
    name: string
    email: string
    phone: string
    cpfCnpj: string
    clientType: ClientType
    birthDate: string
    city: string
    state: string
    cep: string
    addressStreet: string
    addressNumber: string
    addressComplement: string
    addressNeighborhood: string
    preferencesText: string
    social: string
    status: ClientStatus
  } | null>(null)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Client | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [portalAccessTarget, setPortalAccessTarget] = useState<Client | null>(null)
  const [portalPassword, setPortalPassword] = useState('')
  const [portalPasswordConfirm, setPortalPasswordConfirm] = useState('')
  const [portalAccessBusy, setPortalAccessBusy] = useState(false)
  const [portalAccessError, setPortalAccessError] = useState<string | null>(null)
  const [portalAccessSuccess, setPortalAccessSuccess] = useState<string | null>(null)
  const [portalAccessCredentialPassword, setPortalAccessCredentialPassword] = useState('')

  const [newClientName, setNewClientName] = useState('')
  const [newClientEmail, setNewClientEmail] = useState('')
  const [newClientPhone, setNewClientPhone] = useState('')
  const [newClientCpfCnpj, setNewClientCpfCnpj] = useState('')
  const [newClientType, setNewClientType] = useState<ClientType>('Pessoa física')
  const [newClientBirthDate, setNewClientBirthDate] = useState('')
  const [newClientCity, setNewClientCity] = useState('')
  const [newClientState, setNewClientState] = useState('')
  const [newClientCep, setNewClientCep] = useState('')
  const [newClientAddressStreet, setNewClientAddressStreet] = useState('')
  const [newClientAddressNumber, setNewClientAddressNumber] = useState('')
  const [newClientAddressComplement, setNewClientAddressComplement] = useState('')
  const [newClientAddressNeighborhood, setNewClientAddressNeighborhood] = useState('')
  const [newClientPreferencesText, setNewClientPreferencesText] = useState('')
  const [newClientSocial, setNewClientSocial] = useState('')
  const [newClientStatus, setNewClientStatus] = useState<ClientStatus>('ativo')
  const [newClientPortalAccess, setNewClientPortalAccess] = useState(true)
  const [newClientPortalPassword, setNewClientPortalPassword] = useState('')
  const [newClientPortalPasswordConfirm, setNewClientPortalPasswordConfirm] = useState('')
  const [clientCreateBusy, setClientCreateBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [cpfCnpjError, setCpfCnpjError] = useState<string | null>(null)
  const [cepLookupBusy, setCepLookupBusy] = useState(false)
  const [cepLookupError, setCepLookupError] = useState<string | null>(null)

  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [purchasesLoading, setPurchasesLoading] = useState(false)
  const [newPurchaseDate, setNewPurchaseDate] = useState('')
  const [newPurchaseAmount, setNewPurchaseAmount] = useState('')
  const [newPurchaseNotes, setNewPurchaseNotes] = useState('')
  const [purchaseError, setPurchaseError] = useState<string | null>(null)

  const emailSuggestions = useMemo(() => {
    const raw = (newClientEmail || '').trim()
    const at = raw.indexOf('@')
    if (at < 0) return []
    const local = raw.slice(0, at)
    const typedDomain = raw.slice(at + 1).toLowerCase()
    const domains = emailDomains
      .filter((d) => d.startsWith(typedDomain))
      .slice(0, 8)
      .map((d) => `${local}@${d}`)
    if (!domains.length) return []
    return domains
  }, [newClientEmail])

  const cpfCnpjLabel = useMemo(
    () => (newClientType === 'Pessoa física' ? 'CPF' : 'CNPJ'),
    [newClientType],
  )
  const cpfCnpjPlaceholder = useMemo(
    () => (newClientType === 'Pessoa física' ? '000.000.000-00' : '00.000.000/0000-00'),
    [newClientType],
  )

  function cpfCnpjErrorMessage(digits: string, clientType: ClientType) {
    if (!digits) return null
    if (clientType === 'Pessoa física' && digits.length !== 11) return 'Para Pessoa física, informe um CPF válido.'
    if (clientType !== 'Pessoa física' && digits.length !== 14)
      return 'Para este tipo de cliente, informe um CNPJ válido.'
    return null
  }

  useEffect(() => {
    const digits = normalizeCpfCnpj(newClientCpfCnpj)
    setCpfCnpjError(cpfCnpjErrorMessage(digits, newClientType))
  }, [newClientCpfCnpj, newClientType])

  useEffect(() => {
    if (newClientType !== 'Pessoa física') setNewClientBirthDate('')
  }, [newClientType])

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
    const params = new URLSearchParams({
      page: String(page),
      pageSize: '50',
    })
    if (debouncedQuery.trim()) params.set('q', debouncedQuery.trim())
    if (statusFilter !== 'todos') params.set('status', statusFilter)

    requestJson<{ clients: Client[]; pagination: ClientsPagination }>(`/api/clients?${params.toString()}`, {
      method: 'GET',
      token,
    })
      .then((data) => {
        if (cancelled) return
        setClients(Array.isArray(data.clients) ? data.clients : [])
        setPagination(data.pagination)
        setLoading(false)
      })
      .catch((err) => {
        if (cancelled) return
        setClients([])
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
        setPageError('Não foi possível carregar os clientes.')
      })
    return () => {
      cancelled = true
    }
  }, [token, page, debouncedQuery, statusFilter])

  const filtered = clients
  const totalActive = pagination.statusCounts.active
  const totalInactive = pagination.statusCounts.inactive

  const initials = initialsFromName(user?.name || 'U')

  const isEditing = editingId !== null
  const editingClient = useMemo(
    () => (editingId !== null ? clients.find((c) => c.id === editingId) || null : null),
    [clients, editingId],
  )
  const hasEditChanges = useMemo(() => {
    if (!isEditing || !editInitial) return true
    const current = {
      name: normalizeClientName(newClientName),
      email: newClientEmail.trim().toLowerCase(),
      phone: normalizePhoneBR(newClientPhone),
      cpfCnpj: normalizeCpfCnpj(newClientCpfCnpj),
      clientType: newClientType,
      birthDate: newClientBirthDate.trim(),
      city: newClientCity.trim(),
      state: normalizeStateBR(newClientState),
      cep: normalizeCepBR(newClientCep),
      addressStreet: newClientAddressStreet.trim(),
      addressNumber: newClientAddressNumber.trim(),
      addressComplement: newClientAddressComplement.trim(),
      addressNeighborhood: newClientAddressNeighborhood.trim(),
      preferencesText: newClientPreferencesText.trim(),
      social: newClientSocial.trim(),
      status: newClientStatus,
    }
    return (
      current.name !== editInitial.name ||
      current.email !== editInitial.email ||
      current.phone !== editInitial.phone ||
      current.cpfCnpj !== editInitial.cpfCnpj ||
      current.clientType !== editInitial.clientType ||
      current.birthDate !== editInitial.birthDate ||
      current.city !== editInitial.city ||
      current.state !== editInitial.state ||
      current.cep !== editInitial.cep ||
      current.addressStreet !== editInitial.addressStreet ||
      current.addressNumber !== editInitial.addressNumber ||
      current.addressComplement !== editInitial.addressComplement ||
      current.addressNeighborhood !== editInitial.addressNeighborhood ||
      current.preferencesText !== editInitial.preferencesText ||
      current.social !== editInitial.social ||
      current.status !== editInitial.status
    )
  }, [
    editInitial,
    isEditing,
    newClientAddressComplement,
    newClientAddressNeighborhood,
    newClientAddressNumber,
    newClientAddressStreet,
    newClientBirthDate,
    newClientCep,
    newClientCity,
    newClientCpfCnpj,
    newClientEmail,
    newClientName,
    newClientPhone,
    newClientPreferencesText,
    newClientSocial,
    newClientState,
    newClientStatus,
    newClientType,
  ])
  const canSave = !isEditing || hasEditChanges

  function openCreateModal() {
    setEditingId(null)
    setEditInitial(null)
    setFormError(null)
    setModalTab('pessoais')
    setNewClientName('')
    setNewClientEmail('')
    setNewClientPhone('')
    setNewClientCpfCnpj('')
    setNewClientType('Pessoa física')
    setNewClientBirthDate('')
    setNewClientCity('')
    setNewClientState('')
    setNewClientCep('')
    setNewClientAddressStreet('')
    setNewClientAddressNumber('')
    setNewClientAddressComplement('')
    setNewClientAddressNeighborhood('')
    setNewClientPreferencesText('')
    setNewClientSocial('')
    setNewClientStatus('ativo')
    setNewClientPortalAccess(true)
    setNewClientPortalPassword('')
    setNewClientPortalPasswordConfirm('')
    setClientCreateBusy(false)
    setCepLookupError(null)
    setCepLookupBusy(false)
    setPurchases([])
    setPurchasesLoading(false)
    setNewPurchaseDate('')
    setNewPurchaseAmount('')
    setNewPurchaseNotes('')
    setPurchaseError(null)
    setModalOpen(true)
  }

  function openEditModal(client: Client) {
    const normalizedName = normalizeClientName(client.name || '')
    const normalizedPhone = normalizePhoneBR(client.phone || '')
    const normalizedEmail = (client.email || '').trim().toLowerCase()
    const normalizedCpfCnpj = normalizeCpfCnpj(client.cpfCnpj || '')
    const normalizedClientType = (client.clientType || 'Pessoa física') as ClientType
    const normalizedBirthDate = (client.birthDate || '').trim()
    const normalizedCity = (client.city || '').trim()
    const normalizedState = normalizeStateBR(client.state || '')
    const normalizedCep = normalizeCepBR(client.cep || '')
    const normalizedStreet = (client.addressStreet || '').trim()
    const normalizedNumber = (client.addressNumber || '').trim()
    const normalizedComplement = (client.addressComplement || '').trim()
    const normalizedNeighborhood = (client.addressNeighborhood || '').trim()
    const normalizedPreferencesText = String((client.preferences as any)?.text || '').trim()
    const normalizedSocial = (client.social || '').trim()
    const normalizedStatus = (client.status || 'ativo') as ClientStatus

    setEditingId(client.id)
    setModalTab('pessoais')
    setEditInitial({
      id: client.id,
      name: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone,
      cpfCnpj: normalizedCpfCnpj,
      clientType: normalizedClientType,
      birthDate: normalizedBirthDate,
      city: normalizedCity,
      state: normalizedState,
      cep: normalizedCep,
      addressStreet: normalizedStreet,
      addressNumber: normalizedNumber,
      addressComplement: normalizedComplement,
      addressNeighborhood: normalizedNeighborhood,
      preferencesText: normalizedPreferencesText,
      social: normalizedSocial,
      status: normalizedStatus,
    })
    setFormError(null)
    setNewClientName(normalizedName)
    setNewClientEmail(normalizedEmail)
    setNewClientPhone(normalizedPhone)
    setNewClientCpfCnpj(formatCpfCnpj(normalizedCpfCnpj))
    setNewClientType(normalizedClientType)
    setNewClientBirthDate(normalizedBirthDate)
    setNewClientCity(normalizedCity)
    setNewClientState(normalizedState)
    setNewClientCep(formatCepBR(normalizedCep))
    setNewClientAddressStreet(normalizedStreet)
    setNewClientAddressNumber(normalizedNumber)
    setNewClientAddressComplement(normalizedComplement)
    setNewClientAddressNeighborhood(normalizedNeighborhood)
    setNewClientPreferencesText(normalizedPreferencesText)
    setNewClientSocial(normalizedSocial)
    setNewClientStatus(normalizedStatus)
    setCepLookupError(null)
    setCepLookupBusy(false)
    setPurchases([])
    setPurchasesLoading(false)
    setNewPurchaseDate('')
    setNewPurchaseAmount('')
    setNewPurchaseNotes('')
    setPurchaseError(null)
    setModalOpen(true)
    void fetchPurchases(client.id)
  }

  function closeModal() {
    setModalOpen(false)
    setModalTab('pessoais')
    setEditingId(null)
    setEditInitial(null)
    setFormError(null)
    setNewClientName('')
    setNewClientEmail('')
    setNewClientPhone('')
    setNewClientCpfCnpj('')
    setNewClientType('Pessoa física')
    setNewClientBirthDate('')
    setNewClientCity('')
    setNewClientState('')
    setNewClientCep('')
    setNewClientAddressStreet('')
    setNewClientAddressNumber('')
    setNewClientAddressComplement('')
    setNewClientAddressNeighborhood('')
    setNewClientPreferencesText('')
    setNewClientSocial('')
    setNewClientStatus('ativo')
    setNewClientPortalAccess(false)
    setNewClientPortalPassword('')
    setNewClientPortalPasswordConfirm('')
    setClientCreateBusy(false)
    setCepLookupError(null)
    setCepLookupBusy(false)
    setPurchases([])
    setPurchasesLoading(false)
    setNewPurchaseDate('')
    setNewPurchaseAmount('')
    setNewPurchaseNotes('')
    setPurchaseError(null)
  }

  function openDeleteModal(client: Client) {
    setDeleteTarget(client)
    setDeleteError(null)
    setDeleteBusy(false)
    setDeleteModalOpen(true)
  }

  function closeDeleteModal() {
    if (deleteBusy) return
    setDeleteModalOpen(false)
    setDeleteTarget(null)
    setDeleteError(null)
  }

  async function refreshClient(clientId: number) {
    if (!token) return
    try {
      const res = await requestJson<{ client: Client }>(`/api/clients/${clientId}`, { method: 'GET', token })
      setClients((prev) => prev.map((c) => (c.id === clientId ? res.client : c)))
    } catch (err) {
      if (err instanceof ApiRequestError && (err.status === 401 || err.status === 403)) handleSessionExpired()
    }
  }

  async function fetchPurchases(clientId: number) {
    if (!token) return
    setPurchasesLoading(true)
    setPurchaseError(null)
    try {
      const res = await requestJson<{ purchases: Purchase[] }>(`/api/clients/${clientId}/purchases`, { method: 'GET', token })
      setPurchases(Array.isArray(res.purchases) ? res.purchases : [])
    } catch (err) {
      if (err instanceof ApiRequestError && (err.status === 401 || err.status === 403)) {
        handleSessionExpired()
        return
      }
      setPurchaseError('Não foi possível carregar o histórico de compras.')
    } finally {
      setPurchasesLoading(false)
    }
  }

  async function addPurchase() {
    if (!token || editingId === null) return
    setPurchaseError(null)
    const cents = parseMoneyBRLToCents(newPurchaseAmount)
    if (!newPurchaseDate) {
      setPurchaseError('Informe a data da compra.')
      return
    }
    if (cents === null) {
      setPurchaseError('Informe um valor válido.')
      return
    }
    const purchasedAt = `${newPurchaseDate}T00:00:00Z`
    try {
      const res = await requestJson<{ purchase: Purchase }>(`/api/clients/${editingId}/purchases`, {
        method: 'POST',
        token,
        body: {
          purchasedAt,
          amountCents: cents,
          notes: newPurchaseNotes.trim() || null,
        },
      })
      setPurchases((prev) => [res.purchase, ...prev])
      setNewPurchaseDate('')
      setNewPurchaseAmount('')
      setNewPurchaseNotes('')
      await refreshClient(editingId)
    } catch (err) {
      if (err instanceof ApiRequestError && (err.status === 401 || err.status === 403)) {
        handleSessionExpired()
        return
      }
      setPurchaseError('Não foi possível salvar a compra.')
    }
  }

  async function deletePurchase(purchaseId: number) {
    if (!token || editingId === null) return
    const ok = window.confirm('Remover esta compra?')
    if (!ok) return
    try {
      await requestJson<{ ok: boolean }>(`/api/clients/${editingId}/purchases/${purchaseId}`, { method: 'DELETE', token })
      setPurchases((prev) => prev.filter((p) => p.id !== purchaseId))
      await refreshClient(editingId)
    } catch (err) {
      if (err instanceof ApiRequestError && (err.status === 401 || err.status === 403)) {
        handleSessionExpired()
        return
      }
      setPurchaseError('Não foi possível remover a compra.')
    }
  }

  async function lookupCep(cepDigits: string) {
    if (!cepDigits || cepDigits.length !== 8) return
    setCepLookupBusy(true)
    setCepLookupError(null)
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cepDigits}/json/`, { method: 'GET' })
      const data = (await res.json().catch(() => ({}))) as any
      if (!res.ok || data?.erro) {
        setCepLookupError('CEP não encontrado.')
        return
      }
      setNewClientAddressStreet(String(data?.logradouro || ''))
      setNewClientAddressNeighborhood(String(data?.bairro || ''))
      setNewClientCity(String(data?.localidade || ''))
      setNewClientState(String(data?.uf || ''))
      if (!newClientAddressComplement.trim()) setNewClientAddressComplement(String(data?.complemento || ''))
    } catch {
      setCepLookupError('Não foi possível buscar o CEP.')
    } finally {
      setCepLookupBusy(false)
    }
  }

  async function onSaveClient(e: FormEvent) {
    e.preventDefault()
    const name = normalizeClientName(newClientName)
    const email = newClientEmail.trim().toLowerCase()
    const phone = normalizePhoneBR(newClientPhone)
    const cpfCnpjDigits = normalizeCpfCnpj(newClientCpfCnpj)
    const clientType = newClientType
    const isPessoaFisica = clientType === 'Pessoa física'
    const birthDate = isPessoaFisica ? newClientBirthDate.trim() : ''
    const city = newClientCity.trim()
    const state = normalizeStateBR(newClientState)
    const cep = normalizeCepBR(newClientCep)
    const addressStreet = newClientAddressStreet.trim()
    const addressNumber = newClientAddressNumber.trim()
    const addressComplement = newClientAddressComplement.trim()
    const addressNeighborhood = newClientAddressNeighborhood.trim()
    const preferencesText = newClientPreferencesText.trim()
    const preferences: ClientPreferences = preferencesText ? { text: preferencesText } : {}
    const social = newClientSocial.trim()

    if (!token) {
      handleSessionExpired()
      return
    }
    if (!name) {
      setFormError('Informe o nome do cliente.')
      return
    }
    if (!phone || !isValidPhoneBR(phone)) {
      setFormError('Informe um telefone/WhatsApp válido.')
      return
    }
    if (!email || !email.includes('@')) {
      setFormError('Informe um e-mail válido.')
      return
    }
    if (!cpfCnpjDigits) {
      setFormError('Informe o CPF ou CNPJ.')
      return
    }
    if (clientType === 'Pessoa física' && !isValidCpf(cpfCnpjDigits)) {
      setFormError('Para Pessoa física, informe um CPF válido.')
      return
    }
    if (clientType !== 'Pessoa física' && !isValidCnpj(cpfCnpjDigits)) {
      setFormError('Para este tipo de cliente, informe um CNPJ válido.')
      return
    }
    if (!clientType) {
      setFormError('Selecione o tipo de cliente.')
      return
    }
    if (isPessoaFisica && !birthDate) {
      setFormError('Informe a data de nascimento.')
      return
    }
    if (!city) {
      setFormError('Informe a cidade.')
      return
    }
    if (!state || state.length !== 2) {
      setFormError('Informe o estado (UF).')
      return
    }
    if (!cep || !isValidCepBR(cep)) {
      setFormError('Informe um CEP válido.')
      return
    }
    if (!addressStreet) {
      setFormError('Informe o logradouro.')
      return
    }
    if (!addressNumber) {
      setFormError('Informe o número.')
      return
    }
    if (!addressNeighborhood) {
      setFormError('Informe o bairro.')
      return
    }
    if (!social) {
      setFormError('Informe o Instagram ou rede social.')
      return
    }
    const exists = clients.some((c) => c.email.toLowerCase() === email && c.id !== editingId)
    if (exists) {
      setFormError('Já existe um cliente com este e-mail.')
      return
    }
    const cpfExists = clients.some(
      (c) => normalizeCpfCnpj(c.cpfCnpj || '') === cpfCnpjDigits && c.id !== editingId,
    )
    if (cpfExists) {
      setFormError('Já existe um cliente com este CPF/CNPJ.')
      return
    }
    if (isEditing && !hasEditChanges) return
    if (!isEditing && newClientPortalAccess) {
      const portalErr = validatePortalPassword(
        newClientPortalPassword,
        newClientPortalPasswordConfirm,
        'As senhas do Portal B2B não coincidem.',
      )
      if (portalErr) {
        setFormError(portalErr)
        return
      }
    }

    setFormError(null)
    setClientCreateBusy(true)
    try {
      if (isEditing) {
        const res = await requestJson<{ client: Client }>(`/api/clients/${editingId}`, {
          method: 'PUT',
          token,
          body: {
            name,
            email,
            phone: phone || null,
            cpfCnpj: cpfCnpjDigits,
            clientType,
            birthDate: isPessoaFisica ? birthDate : null,
            city,
            state,
            cep,
            addressStreet,
            addressNumber,
            addressComplement: addressComplement || null,
            addressNeighborhood,
            preferences,
            social,
            status: newClientStatus,
          },
        })
        setClients((prev) => prev.map((c) => (c.id === editingId ? res.client : c)))
        closeModal()
        return
      }

      const res = await requestJson<{ client: Client }>('/api/clients', {
        method: 'POST',
        token,
        body: {
          name,
          email,
          phone: phone || null,
          cpfCnpj: cpfCnpjDigits,
          clientType,
          birthDate: isPessoaFisica ? birthDate : null,
          city,
          state,
          cep,
          addressStreet,
          addressNumber,
          addressComplement: addressComplement || null,
          addressNeighborhood,
          preferences,
          social,
          status: newClientStatus,
        },
      })
      setClients((prev) => [res.client, ...prev])
      closeModal()
      if (newClientPortalAccess) {
        setPortalAccessBusy(true)
        setPortalAccessError(null)
        setPortalAccessSuccess(null)
        setPortalAccessCredentialPassword('')
        setPortalAccessCredentialPassword('')
        try {
          const access = await requestJson<{ access: { action: 'created' | 'updated' }; loginPath: string }>(
            `/api/clients/${res.client.id}/portal-access`,
            { method: 'POST', token, body: { password: newClientPortalPassword } },
          )
          setPortalAccessTarget(res.client)
          setPortalAccessCredentialPassword(newClientPortalPassword)
          setPortalAccessSuccess(
            `Acesso ${access.access.action === 'created' ? 'criado' : 'atualizado'}.`,
          )
        } catch (accessError) {
          setPortalAccessTarget(res.client)
          setPortalPassword(newClientPortalPassword)
          setPortalPasswordConfirm(newClientPortalPassword)
          if (accessError instanceof ApiRequestError && accessError.code === 'weak_password') {
            setPortalAccessError('Use uma senha com pelo menos 12 caracteres, incluindo maiúscula, minúscula, número e símbolo.')
          } else if (accessError instanceof ApiRequestError && accessError.code === 'client_inactive') {
            setPortalAccessError('Ative o cadastro do cliente antes de criar o acesso.')
          } else if (accessError instanceof ApiRequestError && accessError.code === 'email_exists') {
            setPortalAccessError('Este e-mail já está associado a outra conta. Atualize o cadastro do cliente.')
          } else if (accessError instanceof ApiRequestError && accessError.status === 401) {
            setPortalAccessTarget(null)
            handleSessionExpired()
          } else {
            setPortalAccessError('Cliente cadastrado, mas não foi possível criar o acesso. Tente novamente por esta janela.')
          }
        } finally {
          setPortalAccessBusy(false)
        }
      }
    } catch (err) {
      if (err instanceof ApiRequestError && (err.status === 401 || err.code === 'unauthorized')) {
        handleSessionExpired()
        return
      }
      if (err instanceof ApiRequestError && err.code === 'email_exists') {
        setFormError('Já existe um cliente com este e-mail.')
        return
      }
      if (err instanceof ApiRequestError && err.code === 'cpf_cnpj_exists') {
        setFormError('Já existe um cliente com este CPF/CNPJ.')
        return
      }
      if (err instanceof ApiRequestError && err.code === 'invalid_payload') {
        setFormError('Verifique os dados informados.')
        return
      }
      setFormError('Não foi possível salvar o cliente.')
    } finally {
      setClientCreateBusy(false)
    }
  }

  async function onConfirmDelete() {
    if (!token || !deleteTarget) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await requestJson<{ ok: boolean }>(`/api/clients/${deleteTarget.id}`, { method: 'DELETE', token })
      setClients((prev) => prev.filter((c) => c.id !== deleteTarget.id))
      setDeleteModalOpen(false)
      setDeleteTarget(null)
    } catch (err) {
      if (err instanceof ApiRequestError && (err.status === 401 || err.code === 'unauthorized')) {
        setDeleteModalOpen(false)
        setDeleteTarget(null)
        handleSessionExpired()
        return
      }
      setDeleteError('Não foi possível excluir o cliente.')
    } finally {
      setDeleteBusy(false)
    }
  }

  async function onSavePortalAccess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || !portalAccessTarget) return
    const portalErr = validatePortalPassword(
      portalPassword,
      portalPasswordConfirm,
      'As senhas informadas não coincidem.',
    )
    if (portalErr) {
      setPortalAccessError(portalErr)
      return
    }

    setPortalAccessBusy(true)
    setPortalAccessError(null)
    setPortalAccessSuccess(null)
    try {
      const result = await requestJson<{ access: { action: 'created' | 'updated' }; loginPath: string }>(
        `/api/clients/${portalAccessTarget.id}/portal-access`,
        { method: 'POST', token, body: { password: portalPassword } },
      )
      setPortalAccessCredentialPassword(portalPassword)
      setPortalPassword('')
      setPortalPasswordConfirm('')
      setPortalAccessSuccess(
        `Acesso ${result.access.action === 'created' ? 'criado' : 'atualizado'}.`,
      )
    } catch (err) {
      if (err instanceof ApiRequestError && (err.status === 401 || err.code === 'unauthorized')) {
        setPortalAccessTarget(null)
        handleSessionExpired()
        return
      }
      if (err instanceof ApiRequestError && err.code === 'weak_password') {
        setPortalAccessError('Use uma senha com pelo menos 12 caracteres, incluindo maiúscula, minúscula, número e símbolo.')
        return
      }
      if (err instanceof ApiRequestError && err.code === 'client_inactive') {
        setPortalAccessError('Ative o cadastro do cliente antes de criar o acesso.')
        return
      }
      if (err instanceof ApiRequestError && err.code === 'email_exists') {
        setPortalAccessError('Este e-mail já está associado a outra conta. Atualize o cadastro do cliente.')
        return
      }
      setPortalAccessError('Não foi possível criar o acesso do cliente. Tente novamente.')
    } finally {
      setPortalAccessBusy(false)
    }
  }

  function closePortalAccessModal() {
    setPortalAccessTarget(null)
    setPortalPassword('')
    setPortalPasswordConfirm('')
    setPortalAccessError(null)
    setPortalAccessSuccess(null)
    setPortalAccessCredentialPassword('')
  }

  return (
    <div data-testid="clients-page" className="flex min-h-screen bg-slate-50">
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
                id="clients-header-search"
                data-testid="clients-header-search-input"
                className="input w-80 pl-10"
                placeholder="Buscar por nome, e-mail, CPF/CNPJ, tipo ou cidade..."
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

        <main data-testid="clients-main" className="flex-1 space-y-6 p-5 lg:p-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 data-testid="clients-page-title" className="text-2xl font-bold text-slate-900">
                Clientes
              </h1>
              <p className="text-sm text-slate-500">Gerencie sua base de clientes e acompanhe status e contatos.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                id="clients-new-btn"
                data-testid="clients-new-btn"
                type="button"
                className="btn-primary"
                onClick={openCreateModal}
              >
                <Plus className="h-4 w-4" />
                Novo cliente
              </button>
            </div>
          </div>

          {pageError && (
            <div
              data-testid="clients-page-error"
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700"
            >
              {pageError}
            </div>
          )}

          <section
            data-testid="clients-totals-section"
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <button
              data-testid="clients-total-todos-btn"
              data-active={statusFilter === 'todos'}
              type="button"
              className={`card text-left transition hover:border-slate-300 ${
                statusFilter === 'todos' ? 'border-agro-300 bg-agro-50/40' : ''
              }`}
              onClick={() => {
                setStatusFilter('todos')
                setPage(1)
              }}
            >
              <p className="text-sm text-slate-500">Total</p>
              <p data-testid="clients-total-todos-value" className="mt-1 text-2xl font-bold text-slate-900">
                {pagination.statusCounts.active + pagination.statusCounts.inactive}
              </p>
            </button>
            <button
              data-testid="clients-total-ativo-btn"
              data-active={statusFilter === 'ativo'}
              type="button"
              className={`card text-left transition hover:border-slate-300 ${
                statusFilter === 'ativo' ? 'border-agro-300 bg-agro-50/40' : ''
              }`}
              onClick={() => {
                setStatusFilter('ativo')
                setPage(1)
              }}
            >
              <p className="text-sm text-slate-500">Ativos</p>
              <p data-testid="clients-total-ativo-value" className="mt-1 text-2xl font-bold text-slate-900">
                {totalActive}
              </p>
            </button>
            <button
              data-testid="clients-total-inativo-btn"
              data-active={statusFilter === 'inativo'}
              type="button"
              className={`card text-left transition hover:border-slate-300 ${
                statusFilter === 'inativo' ? 'border-agro-300 bg-agro-50/40' : ''
              }`}
              onClick={() => {
                setStatusFilter('inativo')
                setPage(1)
              }}
            >
              <p className="text-sm text-slate-500">Inativos</p>
              <p data-testid="clients-total-inativo-value" className="mt-1 text-2xl font-bold text-slate-900">
                {totalInactive}
              </p>
            </button>
          </section>

          <section data-testid="clients-list-card" className="card p-0">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-5 md:flex-row md:items-center md:justify-between">
              <div className="relative md:hidden">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="clients-search-mobile"
                  data-testid="clients-search-mobile-input"
                  className="input pl-10"
                  placeholder="Buscar por nome, e-mail, CPF/CNPJ, tipo ou cidade..."
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setPage(1)
                  }}
                />
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <span data-testid="clients-count" className="font-semibold text-slate-900">
                  {pagination.totalItems}
                </span>
                resultados
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl">
              <table data-testid="clients-table" className="min-w-full divide-y divide-slate-100 text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Cliente</th>
                    <th className="px-5 py-3 font-semibold">Tipo</th>
                    <th className="px-5 py-3 font-semibold">Cidade/UF</th>
                    <th className="px-5 py-3 font-semibold">Contato</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Último contato</th>
                    <th className="px-5 py-3 font-semibold text-right">Total</th>
                    <th className="px-5 py-3 font-semibold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody data-testid="clients-table-body" className="divide-y divide-slate-100 bg-white">
                  {loading && (
                    <tr data-testid="clients-loading-row">
                      <td colSpan={8} className="px-5 py-10 text-center text-sm text-slate-500">
                        Carregando clientes...
                      </td>
                    </tr>
                  )}

                  {filtered.map((c) => (
                    <tr
                      key={c.id}
                      data-testid={`clients-row-${c.id}`}
                      data-status={c.status}
                      className="hover:bg-slate-50"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-700">
                            {initialsFromName(c.name)}
                          </div>
                          <div className="leading-tight">
                            <p
                              data-testid={`clients-row-${c.id}-name`}
                              className="font-semibold text-slate-900"
                            >
                              {c.name}
                            </p>
                            <p className="text-xs text-slate-500">{c.email}</p>
                          </div>
                        </div>
                      </td>
                      <td data-testid={`clients-row-${c.id}-type`} className="px-5 py-3 text-slate-700">
                        {c.clientType || '—'}
                      </td>
                      <td data-testid={`clients-row-${c.id}-location`} className="px-5 py-3 text-slate-700">
                        {(c.city || c.state) && (
                          <span>
                            {c.city || '—'}
                            {c.state ? ` / ${c.state}` : ''}
                          </span>
                        )}
                        {!c.city && !c.state && '—'}
                      </td>
                      <td className="px-5 py-3">
                        <div className="space-y-1 text-slate-700">
                          <div className="flex items-center gap-2">
                            <Mail className="h-4 w-4 text-slate-400" />
                            <span data-testid={`clients-row-${c.id}-email`} className="truncate">
                              {c.email}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Phone className="h-4 w-4 text-slate-400" />
                            <span data-testid={`clients-row-${c.id}-phone`}>{c.phone || '—'}</span>
                          </div>
                          <div className="text-xs text-slate-500">{c.cpfCnpj ? `CPF/CNPJ: ${c.cpfCnpj}` : '—'}</div>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span
                          data-testid={`clients-row-${c.id}-status-badge`}
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                            c.status === 'ativo'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {c.status === 'ativo' ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-slate-600">{day.format(new Date(c.lastContactAt))}</td>
                      <td
                        data-testid={`clients-row-${c.id}-total`}
                        className="px-5 py-3 text-right font-semibold text-slate-900"
                      >
                        {money.format(c.totalSpendCents / 100)}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1">
                          <button
                            data-testid={`clients-row-${c.id}-portal-access-btn`}
                            type="button"
                            className="rounded-xl p-2 text-indigo-600 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-40"
                            title="Criar ou redefinir acesso ao Portal B2B"
                            aria-label={`Criar ou redefinir acesso ao Portal B2B para ${c.name}`}
                            disabled={c.status !== 'ativo' || !c.email}
                            onClick={() => {
                              setPortalAccessTarget(c)
                              setPortalPassword('')
                              setPortalPasswordConfirm('')
                              setPortalAccessError(null)
                              setPortalAccessSuccess(null)
                              setPortalAccessCredentialPassword('')
                            }}
                          >
                            <KeyRound className="h-4 w-4" />
                          </button>
                          <button
                            data-testid={`clients-row-${c.id}-edit-btn`}
                            type="button"
                            className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
                            title="Editar"
                            onClick={() => openEditModal(c)}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            data-testid={`clients-row-${c.id}-delete-btn`}
                            type="button"
                            className="rounded-xl p-2 text-rose-600 hover:bg-rose-50"
                            title="Excluir"
                            onClick={() => openDeleteModal(c)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {!loading && !filtered.length && (
                    <tr data-testid="clients-empty-row">
                      <td colSpan={8} className="px-5 py-10 text-center text-sm text-slate-500">
                        Nenhum cliente encontrado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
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
          </section>
        </main>
      </div>

      {modalOpen && (
        <div
          data-testid="clients-form-modal"
          data-mode={isEditing ? 'edit' : 'create'}
          data-tab={modalTab}
          role="dialog"
          aria-modal="true"
          aria-labelledby="clients-form-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="flex w-full max-w-5xl max-h-[85vh] flex-col overflow-hidden rounded-2xl bg-white shadow-soft">
            <div className="p-6 pb-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2
                    id="clients-form-modal-title"
                    data-testid="clients-form-modal-title"
                    className="text-lg font-bold text-slate-900"
                  >
                    {isEditing ? 'Editar cliente' : 'Novo cliente'}
                  </h2>
                  <p className="text-sm text-slate-500">
                    {isEditing ? 'Atualize os dados do cliente.' : 'Cadastre um novo cliente.'}
                  </p>
                </div>
                <button
                  data-testid="clients-form-modal-close-btn"
                  type="button"
                  className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
                  onClick={closeModal}
                  disabled={clientCreateBusy}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div
                  data-testid="clients-form-tabs"
                  role="tablist"
                  className="inline-flex rounded-xl bg-slate-100 p-1"
                >
                  <button
                    data-testid="clients-form-tab-pessoais"
                    data-active={modalTab === 'pessoais'}
                    role="tab"
                    type="button"
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                      modalTab === 'pessoais'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    onClick={() => setModalTab('pessoais')}
                  >
                    Dados pessoais
                  </button>
                  <button
                    data-testid="clients-form-tab-endereco"
                    data-active={modalTab === 'endereco'}
                    role="tab"
                    type="button"
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                      modalTab === 'endereco'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    onClick={() => setModalTab('endereco')}
                  >
                    Endereço
                  </button>
                  {isEditing && (
                    <>
                      <button
                        data-testid="clients-form-tab-interacoes"
                        data-active={modalTab === 'interacoes'}
                        role="tab"
                        type="button"
                        className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                          modalTab === 'interacoes'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                        onClick={() => setModalTab('interacoes')}
                      >
                        Interações
                      </button>
                      <button
                        data-testid="clients-form-tab-vendas"
                        data-active={modalTab === 'vendas'}
                        role="tab"
                        type="button"
                        className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                          modalTab === 'vendas'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                        onClick={() => setModalTab('vendas')}
                      >
                        Vendas
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-6 pb-6 pr-5">
              {modalTab === 'interacoes' ? (
                <div className="space-y-4">
                  {!isEditing || !editingClient ? (

                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                      Salve o cliente para acessar o histórico de interações.

                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200 p-4">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <h3 className="text-base font-bold text-slate-900">Interações</h3>

                        <div className="text-sm text-slate-500">
                          Ticket médio:{' '}
                          <span className="font-semibold text-slate-900">
                            {formatMoneyBRLFromCents(editingClient.avgTicketCents || 0)}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="rounded-xl bg-slate-50 p-3">
                          <div className="text-xs font-semibold text-slate-500">Histórico</div>
                          <div className="text-lg font-bold text-slate-900">{editingClient.purchasesCount || 0}</div>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-3">
                          <div className="text-xs font-semibold text-slate-500">Recorrência</div>
                          <div className="text-lg font-bold text-slate-900">
                            {editingClient.recurrenceDays ? `${editingClient.recurrenceDays} dias` : '—'}
                          </div>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-3">
                          <div className="text-xs font-semibold text-slate-500">Última compra</div>
                          <div className="text-lg font-bold text-slate-900">
                            {editingClient.lastPurchaseAt ? day.format(new Date(editingClient.lastPurchaseAt)) : '—'}
                          </div>
                        </div>
                      </div>

                      <div data-testid="clients-form-purchases-add" className="mt-4">
                      <div className="text-sm font-semibold text-slate-900">Adicionar interação</div>

                        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div>
                            <label className="label" htmlFor="clients-form-purchase-date">
                              Data
                            </label>
                            <input
                              id="clients-form-purchase-date"
                              name="purchaseDate"
                              data-testid="clients-form-purchase-date-input"
                              type="date"
                              className="input"
                              value={newPurchaseDate}
                              onChange={(e) => setNewPurchaseDate(e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="label" htmlFor="clients-form-purchase-amount">
                              Valor (R$)
                            </label>
                            <input
                              id="clients-form-purchase-amount"
                              name="purchaseAmount"
                              data-testid="clients-form-purchase-amount-input"
                              className="input"
                              value={newPurchaseAmount}
                              onChange={(e) => setNewPurchaseAmount(e.target.value)}
                              placeholder="150,00"
                            />
                          </div>
                          <div className="sm:col-span-1">
                            <label className="label" htmlFor="clients-form-purchase-notes">
                              Observações
                            </label>
                            <input
                              id="clients-form-purchase-notes"
                              name="purchaseNotes"
                              data-testid="clients-form-purchase-notes-input"
                              className="input"
                              value={newPurchaseNotes}
                              onChange={(e) => setNewPurchaseNotes(e.target.value)}
                              placeholder="Opcional"
                            />
                          </div>
                        </div>
                        {purchaseError && (
                          <p
                            data-testid="clients-form-purchase-error"
                            role="alert"
                            className="mt-2 text-sm font-medium text-rose-700"
                          >
                            {purchaseError}
                          </p>
                        )}
                        <div className="mt-2 flex justify-end">
                          <button
                            data-testid="clients-form-purchase-add-btn"
                            type="button"
                            className="btn-primary"
                            onClick={() => void addPurchase()}
                            disabled={purchasesLoading}
                          >
                            Adicionar
                          </button>
                        </div>
                      </div>

                      <div data-testid="clients-form-purchases-history" className="mt-4">
                      <div className="text-sm font-semibold text-slate-900">Histórico de interações</div>

                        {purchasesLoading ? (
                          <div
                            data-testid="clients-form-purchases-loading"
                            className="mt-2 text-sm text-slate-500"
                          >
                            Carregando...
                          </div>
                        ) : purchases.length === 0 ? (
                          <div
                            data-testid="clients-form-purchases-empty"
                            className="mt-2 text-sm text-slate-500"
                          >
                            Nenhuma compra cadastrada.
                          </div>
                        ) : (
                          <div data-testid="clients-form-purchases-list" className="mt-2 space-y-2">
                            {purchases.map((p) => (
                              <div
                                key={p.id}
                                data-testid={`clients-form-purchase-row-${p.id}`}
                                className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-slate-900">
                                    {p.purchasedAt ? day.format(new Date(p.purchasedAt)) : '—'} •{' '}
                                    {formatMoneyBRLFromCents(p.amountCents)}
                                  </div>
                                  {p.notes && <div className="truncate text-sm text-slate-500">{p.notes}</div>}
                                </div>
                                <button
                                  data-testid={`clients-form-purchase-row-${p.id}-remove-btn`}
                                  type="button"
                                  className="btn-ghost border border-slate-200 text-rose-700 hover:bg-rose-50"
                                  onClick={() => void deletePurchase(p.id)}
                                >
                                  Remover
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                </div>
              ) : (
                <form
                  id="clients-form"
                  data-testid="clients-form"
                  data-tab={modalTab}
                  className="space-y-4"
                  onSubmit={onSaveClient}
                  noValidate
                >
                  {modalTab === 'pessoais' ? (
                    <>
                      <div>
                        <label className="label" htmlFor="clients-form-name">
                          Nome completo
                        </label>
                        <input
                          id="clients-form-name"
                          name="name"
                          data-testid="clients-form-name-input"
                          className="input"
                          value={newClientName}
                          onChange={(e) => setNewClientName(e.target.value)}
                          onBlur={(e) => setNewClientName(normalizeClientName(e.target.value))}
                          placeholder="Ex.: Maria Silva"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="label" htmlFor="clients-form-email">
                            E-mail
                          </label>
                          <input
                            id="clients-form-email"
                            name="email"
                            data-testid="clients-form-email-input"
                            type="email"
                            className="input"
                            value={newClientEmail}
                            onChange={(e) => setNewClientEmail(e.target.value)}
                            list="clients-form-email-suggestions"
                            placeholder="maria@empresa.com"
                          />
                          {!!emailSuggestions.length && (
                            <datalist id="clients-form-email-suggestions">
                              {emailSuggestions.map((s) => (
                                <option key={s} value={s} />
                              ))}
                            </datalist>
                          )}
                        </div>
                        <div>
                          <label className="label" htmlFor="clients-form-phone">
                            Telefone / WhatsApp
                          </label>
                          <input
                            id="clients-form-phone"
                            name="phone"
                            data-testid="clients-form-phone-input"
                            className="input"
                            value={newClientPhone}
                            onChange={(e) => setNewClientPhone(e.target.value)}
                            onBlur={(e) => setNewClientPhone(normalizePhoneBR(e.target.value))}
                            placeholder="(11) 90000-0000"
                          />
                        </div>
                      </div>

                      {!isEditing && (
                        <section
                          data-testid="clients-form-portal-access"
                          className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4"
                        >
                          <label className="flex items-start gap-3">
                            <input
                              data-testid="clients-form-portal-access-checkbox"
                              type="checkbox"
                              className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                              checked={newClientPortalAccess}
                              onChange={(event) => setNewClientPortalAccess(event.target.checked)}
                            />
                            <span>
                              <span className="block text-sm font-semibold text-slate-900">
                                Criar login do Portal B2B junto com o cliente
                              </span>
                              <span className="mt-1 block text-xs text-slate-600">
                                O cliente entrará com este e-mail e a senha permanente que você definir.
                              </span>
                            </span>
                          </label>

                          {newClientPortalAccess && (
                            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                              <div>
                                <label className="label" htmlFor="clients-form-portal-password">
                                  Senha para o portal
                                </label>
                                <input
                                  id="clients-form-portal-password"
                                  data-testid="clients-form-portal-password-input"
                                  className="input"
                                  type="password"
                                  autoComplete="new-password"
                                  value={newClientPortalPassword}
                                  onChange={(event) => setNewClientPortalPassword(event.target.value)}
                                  required
                                />
                              </div>
                              <div>
                                <label className="label" htmlFor="clients-form-portal-password-confirm">
                                  Confirme a senha
                                </label>
                                <input
                                  id="clients-form-portal-password-confirm"
                                  data-testid="clients-form-portal-password-confirm-input"
                                  className="input"
                                  type="password"
                                  autoComplete="new-password"
                                  value={newClientPortalPasswordConfirm}
                                  onChange={(event) => setNewClientPortalPasswordConfirm(event.target.value)}
                                  required
                                />
                              </div>
                              <p className="text-xs text-slate-500 sm:col-span-2">
                                Mínimo de 12 caracteres, com letra maiúscula, minúscula, número e símbolo.
                              </p>
                            </div>
                          )}
                        </section>
                      )}

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="label" htmlFor="clients-form-type">
                            Tipo de cliente
                          </label>
                          <div className="relative">
                            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <select
                              id="clients-form-type"
                              name="clientType"
                              data-testid="clients-form-type-select"
                              className="input appearance-none pr-10"
                              value={newClientType}
                              onChange={(e) => setNewClientType(e.target.value as ClientType)}
                            >
                              {clientTypes.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div>
                          <label className="label" htmlFor="clients-form-cpf-cnpj">
                            {cpfCnpjLabel}
                          </label>
                          <input
                            id="clients-form-cpf-cnpj"
                            name="cpfCnpj"
                            data-testid="clients-form-cpf-cnpj-input"
                            className="input"
                            value={newClientCpfCnpj}
                            onChange={(e) => {
                              setNewClientCpfCnpj(e.target.value)
                              setCpfCnpjError(null)
                            }}
                            onBlur={(e) => {
                              const formatted = formatCpfCnpj(e.target.value)
                              setNewClientCpfCnpj(formatted)
                              const digits = normalizeCpfCnpj(formatted)
                              setCpfCnpjError(cpfCnpjErrorMessage(digits, newClientType))
                            }}
                            placeholder={cpfCnpjPlaceholder}
                            aria-invalid={!!cpfCnpjError}
                          />
                          {cpfCnpjError && (
                            <p
                              data-testid="clients-form-cpf-cnpj-error"
                              role="alert"
                              className="mt-1 text-xs font-medium text-rose-700"
                            >
                              {cpfCnpjError}
                            </p>
                          )}
                        </div>
                      </div>

                      {newClientType === 'Pessoa física' ? (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label className="label" htmlFor="clients-form-birth-date">
                              Data de nascimento
                            </label>
                            <input
                              id="clients-form-birth-date"
                              name="birthDate"
                              data-testid="clients-form-birth-date-input"
                              type="date"
                              className="input"
                              value={newClientBirthDate}
                              onChange={(e) => setNewClientBirthDate(e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="label" htmlFor="clients-form-social">
                              Instagram ou rede social
                            </label>
                            <input
                              id="clients-form-social"
                              name="social"
                              data-testid="clients-form-social-input"
                              className="input"
                              value={newClientSocial}
                              onChange={(e) => setNewClientSocial(e.target.value)}
                              placeholder="@seucliente"
                            />
                          </div>
                        </div>
                      ) : (
                        <div>
                          <label className="label" htmlFor="clients-form-social">
                            Instagram ou rede social
                          </label>
                          <input
                            id="clients-form-social"
                            name="social"
                            data-testid="clients-form-social-input"
                            className="input"
                            value={newClientSocial}
                            onChange={(e) => setNewClientSocial(e.target.value)}
                            placeholder="@seucliente"
                          />
                        </div>
                      )}

                      <div>
                        <label className="label" htmlFor="clients-form-preferences">
                          Preferências
                        </label>
                        <textarea
                          id="clients-form-preferences"
                          name="preferences"
                          data-testid="clients-form-preferences-input"
                          className="input min-h-24"
                          value={newClientPreferencesText}
                          onChange={(e) => setNewClientPreferencesText(e.target.value)}
                          placeholder="Ex.: prefere entregas pela manhã, compra itens orgânicos, etc."
                        />
                      </div>

                      {isEditing && (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label className="label" htmlFor="clients-form-status">
                              Status
                            </label>
                            <div className="relative">
                              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                              <select
                                id="clients-form-status"
                                name="status"
                                data-testid="clients-form-status-select"
                                className="input appearance-none pr-10"
                                value={newClientStatus}
                                onChange={(e) => setNewClientStatus(e.target.value as ClientStatus)}
                              >
                                <option value="ativo">Ativo</option>
                                <option value="inativo">Inativo</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div>
                          <label className="label" htmlFor="clients-form-cep">
                            CEP
                          </label>
                          <input
                            id="clients-form-cep"
                            name="cep"
                            data-testid="clients-form-cep-input"
                            className="input"
                            value={newClientCep}
                            onChange={(e) => {
                              setNewClientCep(e.target.value)
                              setCepLookupError(null)
                            }}
                            onBlur={(e) => {
                              const formatted = formatCepBR(e.target.value)
                              setNewClientCep(formatted)
                              const digits = normalizeCepBR(formatted)
                              void lookupCep(digits)
                            }}
                            placeholder="00000-000"
                          />
                          {cepLookupBusy && (
                            <p
                              data-testid="clients-form-cep-loading"
                              className="mt-1 text-xs font-medium text-slate-500"
                            >
                              Buscando CEP...
                            </p>
                          )}
                          {cepLookupError && (
                            <p
                              data-testid="clients-form-cep-error"
                              role="alert"
                              className="mt-1 text-xs font-medium text-rose-700"
                            >
                              {cepLookupError}
                            </p>
                          )}
                        </div>
                        <div className="sm:col-span-2">
                          <label className="label" htmlFor="clients-form-address-street">
                            Logradouro
                          </label>
                          <input
                            id="clients-form-address-street"
                            name="addressStreet"
                            data-testid="clients-form-address-street-input"
                            className="input"
                            value={newClientAddressStreet}
                            onChange={(e) => setNewClientAddressStreet(e.target.value)}
                            placeholder="Rua / Avenida"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div>
                          <label className="label" htmlFor="clients-form-address-number">
                            Número
                          </label>
                          <input
                            id="clients-form-address-number"
                            name="addressNumber"
                            data-testid="clients-form-address-number-input"
                            className="input"
                            value={newClientAddressNumber}
                            onChange={(e) => setNewClientAddressNumber(e.target.value)}
                            placeholder="Ex.: 123"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="label" htmlFor="clients-form-address-complement">
                            Complemento
                          </label>
                          <input
                            id="clients-form-address-complement"
                            name="addressComplement"
                            data-testid="clients-form-address-complement-input"
                            className="input"
                            value={newClientAddressComplement}
                            onChange={(e) => setNewClientAddressComplement(e.target.value)}
                            placeholder="Apto, bloco, sala..."
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="sm:col-span-1">
                          <label className="label" htmlFor="clients-form-address-neighborhood">
                            Bairro
                          </label>
                          <input
                            id="clients-form-address-neighborhood"
                            name="addressNeighborhood"
                            data-testid="clients-form-address-neighborhood-input"
                            className="input"
                            value={newClientAddressNeighborhood}
                            onChange={(e) => setNewClientAddressNeighborhood(e.target.value)}
                            placeholder="Ex.: Centro"
                          />
                        </div>
                        <div className="sm:col-span-1">
                          <label className="label" htmlFor="clients-form-city">
                            Cidade
                          </label>
                          <input
                            id="clients-form-city"
                            name="city"
                            data-testid="clients-form-city-input"
                            className="input"
                            value={newClientCity}
                            onChange={(e) => setNewClientCity(e.target.value)}
                            placeholder="Ex.: São Paulo"
                          />
                        </div>
                        <div className="sm:col-span-1">
                          <label className="label" htmlFor="clients-form-state">
                            Estado (UF)
                          </label>
                          <input
                            id="clients-form-state"
                            name="state"
                            data-testid="clients-form-state-input"
                            className="input"
                            value={newClientState}
                            onChange={(e) => setNewClientState(e.target.value)}
                            onBlur={(e) => setNewClientState(normalizeStateBR(e.target.value))}
                            placeholder="SP"
                            maxLength={2}
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {formError && (
                    <div
                      data-testid="clients-form-error"
                      role="alert"
                      className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                    >
                      {formError}
                    </div>
                  )}
                </form>
              )}
            </div>

            <div className="border-t border-slate-200 bg-white px-6 py-4">
              {modalTab === 'interacoes' ? (
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button
                    data-testid="clients-form-interactions-back-btn"
                    type="button"
                    className="btn-ghost border border-slate-200"
                    onClick={() => setModalTab('pessoais')}
                  >
                    Voltar
                  </button>
                  <button
                    data-testid="clients-form-interactions-close-btn"
                    type="button"
                    className="btn-primary"
                    onClick={closeModal}
                  >
                    Fechar
                  </button>
                </div>
              ) : (
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button
                    data-testid="clients-form-cancel-btn"
                    type="button"
                    className="btn-ghost border border-slate-200"
                    onClick={closeModal}
                    disabled={clientCreateBusy}
                  >
                    Cancelar
                  </button>
                  <button
                    id="clients-form-submit-btn"
                    data-testid="clients-form-submit-btn"
                    type="submit"
                    form="clients-form"
                    className="btn-primary"
                    disabled={!canSave || clientCreateBusy}
                  >
                    {!isEditing && <Plus className="h-4 w-4" />}
                    {clientCreateBusy ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Criar cliente'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {portalAccessTarget && (
        <div
          data-testid="client-portal-access-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="client-portal-access-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-soft">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h2 id="client-portal-access-title" className="text-lg font-bold text-slate-900">
                  Acesso ao Portal B2B
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Defina uma senha permanente para {portalAccessTarget.name}. O login será o e-mail {portalAccessTarget.email}.
                </p>
              </div>
            </div>

            {portalAccessSuccess ? (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                <p className="font-semibold">{portalAccessSuccess}</p>
                <p className="mt-2">Compartilhe estes dados com o cliente:</p>
                <dl className="mt-3 space-y-2">
                  <div>
                    <dt className="text-xs font-medium text-emerald-700">Endereço de acesso</dt>
                    <dd className="break-all font-semibold">{window.location.origin}/portal-b2b/login</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-emerald-700">Login (e-mail)</dt>
                    <dd className="font-semibold">{portalAccessTarget.email}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-emerald-700">Senha permanente</dt>
                    <dd className="font-mono font-semibold">{portalAccessCredentialPassword}</dd>
                  </div>
                </dl>
                <p className="mt-3 text-xs">
                  Anote ou repasse a senha agora. Ela não será exibida novamente após fechar esta janela.
                </p>
              </div>
            ) : (
              <form id="client-portal-access-form" className="mt-5 space-y-4" onSubmit={onSavePortalAccess}>
                <div>
                  <label className="label" htmlFor="client-portal-password">Senha permanente</label>
                  <input
                    id="client-portal-password"
                    data-testid="client-portal-password-input"
                    className="input"
                    type="password"
                    autoComplete="new-password"
                    value={portalPassword}
                    onChange={(event) => setPortalPassword(event.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="label" htmlFor="client-portal-password-confirm">Confirme a senha</label>
                  <input
                    id="client-portal-password-confirm"
                    data-testid="client-portal-password-confirm-input"
                    className="input"
                    type="password"
                    autoComplete="new-password"
                    value={portalPasswordConfirm}
                    onChange={(event) => setPortalPasswordConfirm(event.target.value)}
                    required
                  />
                </div>
                <p className="text-xs text-slate-500">
                  Mínimo de 12 caracteres, com letra maiúscula, minúscula, número e símbolo.
                </p>
                {portalAccessError && (
                  <p role="alert" data-testid="client-portal-access-error" className="text-sm text-rose-700">
                    {portalAccessError}
                  </p>
                )}
              </form>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                className="btn-ghost border border-slate-200"
                onClick={closePortalAccessModal}
              >
                Fechar
              </button>
              {!portalAccessSuccess && (
                <button
                  type="submit"
                  form="client-portal-access-form"
                  className="btn-primary"
                  disabled={portalAccessBusy || !portalPassword || !portalPasswordConfirm}
                >
                  {portalAccessBusy ? 'Salvando...' : 'Criar acesso'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {deleteModalOpen && deleteTarget && (
        <div
          data-testid="clients-delete-modal"
          data-target-id={deleteTarget.id}
          role="dialog"
          aria-modal="true"
          aria-labelledby="clients-delete-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-soft">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h2
                    id="clients-delete-modal-title"
                    data-testid="clients-delete-modal-title"
                    className="text-lg font-bold text-slate-900"
                  >
                    Excluir cliente
                  </h2>
                  <p className="text-sm text-slate-500">
                    Tem certeza que deseja excluir{' '}
                    <span data-testid="clients-delete-target-name" className="font-semibold text-slate-900">
                      {deleteTarget.name}
                    </span>
                    ? Essa ação não pode ser desfeita.
                  </p>
                </div>
              </div>
              <button
                data-testid="clients-delete-modal-close-btn"
                type="button"
                className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                onClick={closeDeleteModal}
                disabled={deleteBusy}
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {deleteError && (
              <div
                data-testid="clients-delete-error"
                role="alert"
                className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                {deleteError}
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                data-testid="clients-delete-cancel-btn"
                type="button"
                className="btn-ghost border border-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
                onClick={closeDeleteModal}
                disabled={deleteBusy}
              >
                Cancelar
              </button>
              <button
                data-testid="clients-delete-confirm-btn"
                type="button"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:bg-rose-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                onClick={onConfirmDelete}
                disabled={deleteBusy}
              >
                <Trash2 className="h-4 w-4" />
                {deleteBusy ? 'Excluindo...' : 'Excluir'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
