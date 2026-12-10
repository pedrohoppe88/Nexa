import React, { FormEvent, useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Home,
  Layers,
  Loader2,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShoppingBag,
  History,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  X,
  UserCog,
} from 'lucide-react'
import * as QRCode from 'qrcode'
import Logo from '../components/Logo'
import { useAuth } from '../context/AuthContext'
import { productsApi, ProductOption } from '../api/products'
import { b2bApi, Batch, B2BOrder, ReverseTraceResult } from '../api/b2b'

const navItems = [
  { label: 'Visão geral', icon: Home, to: '/dashboard', key: 'dashboard' },
  { label: 'Clientes', icon: Users, to: '/clientes', key: 'clientes' },
  { label: 'Produtos', icon: Package, to: '/produtos', key: 'produtos' },
  { label: 'Alertas', icon: AlertTriangle, to: '/alertas', key: 'alertas' },
  { label: 'Expedição & Lotes', icon: Truck, to: '/expedicao', key: 'expedicao' },
  { label: 'Portal B2B', icon: ShoppingBag, to: '/portal-b2b', key: 'portal-b2b' },
  { label: 'Vendas', icon: TrendingUp, to: '/vendas', key: 'vendas' },
  { label: 'WhatsApp', icon: MessageCircle, to: '/whatsapp', key: 'whatsapp' },
  { label: 'Financeiro', icon: Wallet, to: '/financeiro', key: 'financeiro' },
  { label: 'Usuários', icon: UserCog, to: '/usuarios', key: 'usuarios', adminOnly: true },
  { label: 'Logs', icon: History, to: '/logs', key: 'logs', adminOnly: true },
]

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export default function Expedicao() {
  const { user, token, logout } = useAuth()
  const navigate = useNavigate()

  const [activeTab, setActiveTab] = useState<'ordens' | 'lotes' | 'rastreabilidade'>('ordens')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Dados
  const [orders, setOrders] = useState<B2BOrder[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [products, setProducts] = useState<ProductOption[]>([])

  // Modal Novo Lote
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false)
  const [batchForm, setBatchForm] = useState({
    productId: 0,
    batchNumber: '',
    quantity: '',
    expirationDate: '',
    supplierOrigin: '',
    location: '',
  })
  const [isSubmittingBatch, setIsSubmittingBatch] = useState(false)

  // Modal Despacho
  const [dispatchOrderTarget, setDispatchOrderTarget] = useState<B2BOrder | null>(null)
  const [dispatchForm, setDispatchForm] = useState({ carrier: '', trackingCode: '', notes: '' })
  const [isSubmittingDispatch, setIsSubmittingDispatch] = useState(false)

  // Modal Detalhes da Ordem & QR Code
  const [selectedOrder, setSelectedOrder] = useState<B2BOrder | null>(null)
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null)

  // Rastreabilidade Reversa
  const [traceSearch, setTraceSearch] = useState('')
  const [traceResult, setTraceResult] = useState<ReverseTraceResult | null>(null)
  const [isSearchingTrace, setIsSearchingTrace] = useState(false)

  const [isSidebarOpen, setIsSidebarOpen] = useState(false)

  // Carregar dados iniciais
  const loadData = async () => {
    if (!token) return
    try {
      setLoading(true)
      setError(null)
      const [ordersRes, batchesRes, prodsRes] = await Promise.all([
        b2bApi.listOrders(token),
        b2bApi.listBatches(token),
        productsApi.options(token),
      ])
      setOrders(ordersRes.orders || [])
      setBatches(batchesRes.batches || [])
      setProducts(prodsRes.options || [])
    } catch (err: any) {
      setError(err?.message || 'Falha ao carregar dados de expedição.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [token])

  // Aprovação FEFO
  const handleApproveFEFO = async (orderId: number) => {
    if (!token) return
    try {
      setError(null)
      setSuccessMsg(null)
      const res = await b2bApi.approveOrder(token, orderId)
      setSuccessMsg(res.message || 'Ordem aprovada e lotes FEFO reservados com sucesso!')
      loadData()
    } catch (err: any) {
      setError(err?.message || 'Falha ao aprovar ordem com alocação FEFO.')
    }
  }

  // Despacho Logístico
  const handleConfirmDispatch = async (e: FormEvent) => {
    e.preventDefault()
    if (!token || !dispatchOrderTarget) return
    try {
      setIsSubmittingDispatch(true)
      setError(null)
      const res = await b2bApi.dispatchOrder(token, dispatchOrderTarget.id, dispatchForm)
      setSuccessMsg('Ordem despachada e estoque baixado com sucesso!')
      setDispatchOrderTarget(null)
      setDispatchForm({ carrier: '', trackingCode: '', notes: '' })
      loadData()
    } catch (err: any) {
      setError(err?.message || 'Falha ao processar despacho.')
    } finally {
      setIsSubmittingDispatch(false)
    }
  }

  // Criação de Lote
  const handleCreateBatch = async (e: FormEvent) => {
    e.preventDefault()
    if (!token) return
    try {
      setIsSubmittingBatch(true)
      setError(null)
      await b2bApi.createBatch(token, {
        productId: Number(batchForm.productId),
        batchNumber: batchForm.batchNumber,
        quantity: Number(batchForm.quantity),
        expirationDate: batchForm.expirationDate || null,
        supplierOrigin: batchForm.supplierOrigin || null,
        location: batchForm.location || null,
      })
      setSuccessMsg('Lote de insumo registrado com sucesso no estoque!')
      setIsBatchModalOpen(false)
      setBatchForm({ productId: 0, batchNumber: '', quantity: '', expirationDate: '', supplierOrigin: '', location: '' })
      loadData()
    } catch (err: any) {
      setError(err?.message || 'Falha ao registrar novo lote.')
    } finally {
      setIsSubmittingBatch(false)
    }
  }

  // Abrir Detalhes da Ordem
  const handleOpenOrderDetail = async (orderId: number) => {
    if (!token) return
    try {
      const res = await b2bApi.getOrder(token, orderId)
      setSelectedOrder(res.order)
      if (res.order.dispatch?.qrCodeData) {
        const qrUrl = await QRCode.toDataURL(res.order.dispatch.qrCodeData, { width: 180, margin: 1 })
        setQrCodeDataUrl(qrUrl)
      } else {
        setQrCodeDataUrl(null)
      }
    } catch (err: any) {
      setError(err?.message || 'Falha ao carregar detalhes da ordem.')
    }
  }

  // Busca de Rastreabilidade Reversa
  const handleSearchTrace = async (e: FormEvent) => {
    e.preventDefault()
    if (!token || !traceSearch.trim()) return
    try {
      setIsSearchingTrace(true)
      setError(null)
      const res = await b2bApi.reverseTrace(token, traceSearch)
      setTraceResult(res.trace)
    } catch (err: any) {
      setError(err?.message || 'Falha ao pesquisar rastreabilidade reversa.')
    } finally {
      setIsSearchingTrace(false)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'AGUARDANDO_APROVACAO':
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800"><Clock className="w-3.5 h-3.5" /> Aguardando Aprovação</span>
      case 'APROVADO_RESERVADO':
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800"><Boxes className="w-3.5 h-3.5" /> Aprovado (Reserva FEFO)</span>
      case 'DESPACHADO':
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800"><Truck className="w-3.5 h-3.5" /> Despachado</span>
      case 'CANCELADO':
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800"><X className="w-3.5 h-3.5" /> Cancelado</span>
      default:
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-800">{status}</span>
    }
  }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex w-64 flex-col border-r border-slate-200 bg-white">
        <div className="h-16 flex items-center px-6 border-b border-slate-100">
          <Logo />
        </div>
        <nav className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.key}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive ? 'bg-agro-50 text-agro-700 font-semibold' : 'text-slate-600 hover:bg-slate-100'
                }`
              }
            >
              <item.icon className="h-5 w-5" />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-4 border-t border-slate-100">
          <button onClick={logout} className="flex items-center gap-3 w-full px-3 py-2 text-sm font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors">
            <LogOut className="h-4 w-4" />
            Sair da conta
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="h-16 flex items-center justify-between px-6 bg-white border-b border-slate-200">
          <div className="flex items-center gap-4">
            <button onClick={() => setIsSidebarOpen(true)} className="lg:hidden p-2 text-slate-500 hover:bg-slate-100 rounded-lg">
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Truck className="h-6 w-6 text-agro-600" />
              Expedição, Lotes & Rastreabilidade B2B
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={loadData} className="p-2 text-slate-500 hover:text-agro-600 hover:bg-slate-100 rounded-lg transition-colors" title="Atualizar">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <span className="text-xs bg-slate-100 px-3 py-1.5 rounded-full text-slate-700 font-semibold">
              {user?.company || 'Empresa Fornecedora'}
            </span>
          </div>
        </header>

        {/* Subheader com Abas */}
        <div className="bg-white border-b border-slate-200 px-6">
          <div className="flex gap-8">
            <button
              onClick={() => setActiveTab('ordens')}
              className={`py-4 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                activeTab === 'ordens' ? 'border-agro-600 text-agro-700' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              Ordens de Saída & Despacho ({orders.length})
            </button>
            <button
              onClick={() => setActiveTab('lotes')}
              className={`py-4 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                activeTab === 'lotes' ? 'border-agro-600 text-agro-700' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Boxes className="w-4 h-4" />
              Lotes de Estoque Físico ({batches.length})
            </button>
            <button
              onClick={() => setActiveTab('rastreabilidade')}
              className={`py-4 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                activeTab === 'rastreabilidade' ? 'border-agro-600 text-agro-700' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <QrCode className="w-4 h-4" />
              Rastreabilidade Reversa (Recall)
            </button>
          </div>
        </div>

        {/* Body View */}
        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-500 shrink-0" />
                <span>{error}</span>
              </div>
              <button onClick={() => setError(null)}><X className="h-4 w-4" /></button>
            </div>
          )}

          {successMsg && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                <span>{successMsg}</span>
              </div>
              <button onClick={() => setSuccessMsg(null)}><X className="h-4 w-4" /></button>
            </div>
          )}

          {/* ABA 1: ORDENS DE SAÍDA */}
          {activeTab === 'ordens' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Ordens de Saída de Insumos</h2>
                  <p className="text-sm text-slate-500">Fluxo B2B: Requisição $\rightarrow$ Alocação FEFO $\rightarrow$ Despacho & Baixa no Estoque.</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Ordem #</th>
                      <th className="py-3 px-4">Cliente Comprador</th>
                      <th className="py-3 px-4">Origem</th>
                      <th className="py-3 px-4">Itens</th>
                      <th className="py-3 px-4">Total Congelado</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Pagamento</th>
                      <th className="py-3 px-4 text-right">Ações de Expedição</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-slate-400">
                          Nenhuma ordem de saída registrada até o momento.
                        </td>
                      </tr>
                    ) : (
                      orders.map((ord) => (
                        <tr key={ord.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3.5 px-4 font-bold text-slate-900">#{ord.id}</td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-900">{ord.clientName}</div>
                            <div className="text-xs text-slate-500">{ord.clientEmail}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={`text-xs px-2 py-0.5 rounded font-medium ${ord.origin === 'PORTAL' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-700'}`}>
                              {ord.origin}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600">{ord.itemsCount} item(ns)</td>
                          <td className="py-3.5 px-4 font-bold text-slate-900">{money.format(ord.totalCents / 100)}</td>
                          <td className="py-3.5 px-4">{getStatusBadge(ord.status)}</td>
                          <td className="py-3.5 px-4">
                            {ord.paymentStatus === 'pago' ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Pago - venda registrada
                              </span>
                            ) : (
                              <span className="text-xs font-medium text-slate-500">Aguardando comprador</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right space-x-2">
                            <button
                              onClick={() => handleOpenOrderDetail(ord.id)}
                              className="p-1.5 text-slate-600 hover:text-agro-700 hover:bg-slate-100 rounded-lg inline-flex items-center gap-1 text-xs"
                              title="Ver Detalhes e Romaneio"
                            >
                              <Eye className="w-4 h-4" /> Detalhes
                            </button>

                            {ord.status === 'AGUARDANDO_APROVACAO' && (
                              <button
                                onClick={() => handleApproveFEFO(ord.id)}
                                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1 shadow-sm transition-colors"
                              >
                                <Boxes className="w-3.5 h-3.5" /> Aprovar & Reservar FEFO
                              </button>
                            )}

                            {ord.status === 'APROVADO_RESERVADO' && (
                              <button
                                onClick={() => {
                                  setDispatchOrderTarget(ord)
                                  setDispatchForm({ carrier: 'Transportadora Própria', trackingCode: `TRK-${Date.now().toString().slice(-6)}`, notes: '' })
                                }}
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1 shadow-sm transition-colors"
                              >
                                <Truck className="w-3.5 h-3.5" /> Despachar Insumos
                              </button>
                            )}

                            {ord.status === 'DESPACHADO' && ord.trackingCode && (
                              <span className="text-xs text-slate-500 font-mono bg-slate-100 px-2 py-1 rounded">
                                Rastreio: {ord.trackingCode}
                              </span>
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

          {/* ABA 2: GESTÃO DE LOTES FÍSICOS */}
          {activeTab === 'lotes' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Lotes Físicos de Insumos</h2>
                  <p className="text-sm text-slate-500">Controle granular por lote, validade, alocação FEFO e saldo livre.</p>
                </div>
                <button
                  onClick={() => setIsBatchModalOpen(true)}
                  className="btn-primary flex items-center gap-2 text-sm"
                >
                  <Plus className="w-4 h-4" />
                  + Entrada de Novo Lote
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Código do Lote</th>
                      <th className="py-3 px-4">Produto / Insumo</th>
                      <th className="py-3 px-4">Validade</th>
                      <th className="py-3 px-4">Fornecedor / Origem</th>
                      <th className="py-3 px-4 text-center">Qtd Total</th>
                      <th className="py-3 px-4 text-center">Qtd Reservada</th>
                      <th className="py-3 px-4 text-right">Saldo Livre</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {batches.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400">
                          Nenhum lote físico cadastrado. Clique no botão acima para registrar a entrada de estoque.
                        </td>
                      </tr>
                    ) : (
                      batches.map((b) => (
                        <tr key={b.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-slate-900">{b.batchNumber}</td>
                          <td className="py-3.5 px-4 font-semibold text-slate-800">{b.productName}</td>
                          <td className="py-3.5 px-4">
                            {b.expirationDate ? (
                              <span className="flex items-center gap-1 text-slate-700">
                                <Calendar className="w-3.5 h-3.5 text-slate-400" /> {b.expirationDate}
                              </span>
                            ) : (
                              <span className="text-slate-400">Sem validade</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-slate-600">{b.supplierOrigin || 'Produção Própria'}</td>
                          <td className="py-3.5 px-4 text-center text-slate-700">{b.quantity} {b.productUnit}</td>
                          <td className="py-3.5 px-4 text-center text-amber-600 font-semibold">{b.reservedQuantity} {b.productUnit}</td>
                          <td className="py-3.5 px-4 text-right font-bold text-emerald-700">{b.freeQuantity} {b.productUnit}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ABA 3: RASTREABILIDADE REVERSA */}
          {activeTab === 'rastreabilidade' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Rastreabilidade Reversa de Insumos</h2>
                <p className="text-sm text-slate-500">Localize instantaneamente todos os clientes destinatários e rotas de entrega de qualquer lote.</p>
              </div>

              {/* Barra de Busca de Lote */}
              <form onSubmit={handleSearchTrace} className="flex gap-3 max-w-xl">
                <input
                  type="text"
                  placeholder="Digite o código do lote (ex: LOTE-SOJA-2026)..."
                  value={traceSearch}
                  onChange={(e) => setTraceSearch(e.target.value)}
                  className="input flex-1 font-mono"
                  required
                />
                <button type="submit" disabled={isSearchingTrace} className="btn-primary flex items-center gap-2">
                  {isSearchingTrace ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  Rastrear Lote
                </button>
              </form>

              {/* Resultado do Rastreamento */}
              {traceResult && (
                traceResult.found ? (
                  <div className="space-y-6">
                    {/* Card do Lote */}
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div>
                        <span className="text-xs text-slate-400 uppercase font-semibold">Lote Pesquisado</span>
                        <div className="text-lg font-mono font-bold text-slate-900">{traceResult.batch?.batchNumber}</div>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 uppercase font-semibold">Insumo</span>
                        <div className="text-lg font-semibold text-slate-900">{traceResult.batch?.productName}</div>
                        <div className="text-xs text-slate-500">SKU: {traceResult.batch?.productSku}</div>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 uppercase font-semibold">Estoque Restante</span>
                        <div className="text-lg font-bold text-emerald-700">{traceResult.batch?.currentStock} un</div>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 uppercase font-semibold">Total Expedido aos Clientes</span>
                        <div className="text-lg font-bold text-indigo-700">{traceResult.batch?.totalDelivered} un</div>
                      </div>
                    </div>

                    {/* Timeline de Entregas */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-6 space-y-4">
                      <h3 className="font-bold text-slate-900 flex items-center gap-2">
                        <Truck className="w-5 h-5 text-agro-600" />
                        Histórico de Destinatários e Despachos ({traceResult.deliveries?.length || 0})
                      </h3>

                      {traceResult.deliveries && traceResult.deliveries.length > 0 ? (
                        <div className="divide-y divide-slate-100">
                          {traceResult.deliveries.map((deliv, idx) => (
                            <div key={idx} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                              <div>
                                <div className="font-bold text-slate-900">{deliv.clientName}</div>
                                <div className="text-xs text-slate-500">{deliv.clientEmail} • {deliv.clientPhone}</div>
                                <div className="text-xs text-slate-400 mt-1">Ordem de Saída #{deliv.orderId} • Despachado em: {new Date(deliv.dispatchedAt).toLocaleString('pt-BR')}</div>
                              </div>
                              <div className="flex items-center gap-6">
                                <div className="text-right">
                                  <div className="text-sm font-bold text-slate-900">{deliv.quantityDelivered} unidades</div>
                                  <div className="text-xs text-slate-500">{deliv.carrier}</div>
                                </div>
                                <span className="font-mono text-xs bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
                                  {deliv.trackingCode}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-slate-500 py-4">Nenhum cliente recebeu insumos deste lote ainda.</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-500">
                    Nenhum lote foi encontrado com o identificador "{traceSearch}".
                  </div>
                )
              )}
            </div>
          )}
        </main>
      </div>

      {/* MODAL: ENTRADA DE NOVO LOTE */}
      {isBatchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Boxes className="w-5 h-5 text-agro-600" />
                Registrar Entrada de Lote Físico
              </h3>
              <button onClick={() => setIsBatchModalOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>

            <form onSubmit={handleCreateBatch} className="space-y-4">
              <div>
                <label className="label">Produto / Insumo *</label>
                <select
                  required
                  value={batchForm.productId}
                  onChange={(e) => setBatchForm({ ...batchForm, productId: Number(e.target.value) })}
                  className="input"
                >
                  <option value={0}>Selecione um produto...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Código do Lote *</label>
                  <input
                    required
                    type="text"
                    placeholder="Ex: LT-2026-01"
                    value={batchForm.batchNumber}
                    onChange={(e) => setBatchForm({ ...batchForm, batchNumber: e.target.value })}
                    className="input font-mono"
                  />
                </div>
                <div>
                  <label className="label">Quantidade Física *</label>
                  <input
                    required
                    type="number"
                    step="0.001"
                    min="0.001"
                    placeholder="Ex: 50"
                    value={batchForm.quantity}
                    onChange={(e) => setBatchForm({ ...batchForm, quantity: e.target.value })}
                    className="input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Data de Validade</label>
                  <input
                    type="date"
                    value={batchForm.expirationDate}
                    onChange={(e) => setBatchForm({ ...batchForm, expirationDate: e.target.value })}
                    className="input"
                  />
                </div>
                <div>
                  <label className="label">Localização (Galpão/Box)</label>
                  <input
                    type="text"
                    placeholder="Ex: Setor A - Baia 2"
                    value={batchForm.location}
                    onChange={(e) => setBatchForm({ ...batchForm, location: e.target.value })}
                    className="input"
                  />
                </div>
              </div>

              <div>
                <label className="label">Fornecedor / Fazenda de Origem</label>
                <input
                  type="text"
                  placeholder="Ex: Fazenda Santa Cruz / Sementes Agro"
                  value={batchForm.supplierOrigin}
                  onChange={(e) => setBatchForm({ ...batchForm, supplierOrigin: e.target.value })}
                  className="input"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setIsBatchModalOpen(false)} className="btn-ghost">Cancelar</button>
                <button type="submit" disabled={isSubmittingBatch} className="btn-primary">
                  {isSubmittingBatch ? 'Salvando...' : 'Salvar Entrada'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DESPACHAR ORDEM */}
      {dispatchOrderTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Truck className="w-5 h-5 text-emerald-600" />
                Despacho da Ordem #{dispatchOrderTarget.id}
              </h3>
              <button onClick={() => setDispatchOrderTarget(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>

            <p className="text-sm text-slate-600">
              O despacho fará a <strong>baixa definitiva dos lotes reservados</strong> no estoque e gerará a etiqueta digital de conferência com QR Code.
            </p>

            <form onSubmit={handleConfirmDispatch} className="space-y-4">
              <div>
                <label className="label">Transportadora / Modal Logístico *</label>
                <input
                  required
                  type="text"
                  value={dispatchForm.carrier}
                  onChange={(e) => setDispatchForm({ ...dispatchForm, carrier: e.target.value })}
                  className="input"
                />
              </div>
              <div>
                <label className="label">Código de Rastreio *</label>
                <input
                  required
                  type="text"
                  value={dispatchForm.trackingCode}
                  onChange={(e) => setDispatchForm({ ...dispatchForm, trackingCode: e.target.value })}
                  className="input font-mono"
                />
              </div>
              <div>
                <label className="label">Observações da Carga (Opcional)</label>
                <textarea
                  rows={2}
                  value={dispatchForm.notes}
                  onChange={(e) => setDispatchForm({ ...dispatchForm, notes: e.target.value })}
                  className="input"
                  placeholder="Ex: Carga embalada em pallets impermeabilizados..."
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setDispatchOrderTarget(null)} className="btn-ghost">Cancelar</button>
                <button type="submit" disabled={isSubmittingDispatch} className="btn-primary bg-emerald-600 hover:bg-emerald-700">
                  {isSubmittingDispatch ? 'Despachando...' : 'Confirmar Saída'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DETALHES DA ORDEM & ROMANEIO COM QR CODE */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Romaneio da Ordem #{selectedOrder.id}</h3>
                <span className="text-xs text-slate-500">Destinatário: {selectedOrder.clientName}</span>
              </div>
              <button onClick={() => setSelectedOrder(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>

            {/* Status & Valores */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 bg-slate-50 p-4 rounded-xl">
              <div>
                <span className="text-xs text-slate-400 uppercase font-semibold">Status</span>
                <div>{getStatusBadge(selectedOrder.status)}</div>
              </div>
              <div>
                <span className="text-xs text-slate-400 uppercase font-semibold">Valor Congelado</span>
                <div className="font-bold text-slate-900">{money.format(selectedOrder.totalCents / 100)}</div>
              </div>
              <div>
                <span className="text-xs text-slate-400 uppercase font-semibold">Origem</span>
                <div className="font-semibold text-slate-700">{selectedOrder.origin}</div>
              </div>
              <div>
                <span className="text-xs text-slate-400 uppercase font-semibold">Pagamento</span>
                <div className={`font-semibold ${selectedOrder.paymentStatus === 'pago' ? 'text-emerald-700' : 'text-slate-600'}`}>
                  {selectedOrder.paymentStatus === 'pago' ? 'Pago - venda registrada' : 'Pendente'}
                </div>
              </div>
              <div>
                <span className="text-xs text-slate-400 uppercase font-semibold">Data Requisição</span>
                <div className="text-xs text-slate-700">{new Date(selectedOrder.createdAt).toLocaleDateString('pt-BR')}</div>
              </div>
            </div>

            {/* Tabela de Itens e Lotes */}
            <div>
              <h4 className="font-bold text-slate-900 text-sm mb-2 flex items-center gap-2">
                <Boxes className="w-4 h-4 text-agro-600" />
                Itens e Lotes Alocados (FEFO)
              </h4>
              <div className="border border-slate-200 rounded-xl overflow-hidden text-sm">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Produto</th>
                      <th className="py-2.5 px-3">Lote Reservado</th>
                      <th className="py-2.5 px-3 text-center">Quantidade</th>
                      <th className="py-2.5 px-3 text-right">Preço Congelado</th>
                      <th className="py-2.5 px-3 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedOrder.items?.map((it, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{it.productName}</td>
                        <td className="py-2.5 px-3 font-mono text-xs text-indigo-700">
                          {it.batchNumber ? `${it.batchNumber} (Val: ${it.batchExpiration || 'N/A'})` : 'Pendente de Alocação'}
                        </td>
                        <td className="py-2.5 px-3 text-center">{it.quantity} {it.productUnit}</td>
                        <td className="py-2.5 px-3 text-right">{money.format(it.unitPriceCents / 100)}</td>
                        <td className="py-2.5 px-3 text-right font-semibold">{money.format((it.totalItemCents || 0) / 100)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Se despachado: Etiqueta QR Code */}
            {selectedOrder.dispatch && qrCodeDataUrl && (
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-emerald-600" />
                    Etiqueta Digital de Expedição
                  </h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Transportadora: <strong>{selectedOrder.dispatch.carrier}</strong><br />
                    Código de Rastreio: <strong>{selectedOrder.dispatch.trackingCode}</strong><br />
                    Despachado em: {new Date(selectedOrder.dispatch.dispatchedAt).toLocaleString('pt-BR')}
                  </p>
                </div>
                <img src={qrCodeDataUrl} alt="QR Code Rastreio" className="w-24 h-24 border border-white rounded-lg shadow-sm" />
              </div>
            )}

            <div className="flex justify-end">
              <button onClick={() => setSelectedOrder(null)} className="btn-primary">Fechar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
