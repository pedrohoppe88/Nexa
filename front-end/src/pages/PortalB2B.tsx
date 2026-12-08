import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  Clock,
  Eye,
  LogOut,
  Package,
  Plus,
  QrCode,
  RefreshCw,
  Repeat,
  Search,
  ShoppingCart,
  ShoppingBag,
  MessageCircle,
  Send,
  Trash2,
  TrendingUp,
  Truck,
  Wallet,
  X,
  UserCog,
  History,
} from 'lucide-react'
import * as QRCode from 'qrcode'
import Logo from '../components/Logo'
import { useAuth } from '../context/AuthContext'
import { b2bApi, ShowcaseProduct, B2BOrder } from '../api/b2b'

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export default function PortalB2B() {
  const { user, token, logout } = useAuth()

  const [activeTab, setActiveTab] = useState<'vitrine' | 'pedidos'>('vitrine')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Dados
  const [showcase, setShowcase] = useState<ShowcaseProduct[]>([])
  const [myOrders, setMyOrders] = useState<B2BOrder[]>([])

  // Busca e Filtros
  const [search, setSearch] = useState('')

  // Carrinho
  const [cart, setCart] = useState<Array<{ product: ShowcaseProduct; quantity: number }>>([])
  const [qtyDrafts, setQtyDrafts] = useState<Record<number, string>>({})
  const [notes, setNotes] = useState('')
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false)
  const [payingOrderId, setPayingOrderId] = useState<number | null>(null)

  // Modal QR Code do Rastreio
  const [trackingOrder, setTrackingOrder] = useState<B2BOrder | null>(null)
  const [qrCodeUrl, setQrCodeUrl] = useState<string | null>(null)

  const loadData = async () => {
    if (!token) return
    try {
      setLoading(true)
      setError(null)
      const [showcaseRes, ordersRes] = await Promise.all([
        b2bApi.getShowcase(token),
        b2bApi.listOrders(token),
      ])
      setShowcase(showcaseRes.showcase || [])
      setMyOrders(ordersRes.orders || [])
    } catch (err: any) {
      setError(err?.message || 'Falha ao carregar vitrine B2B.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [token])

  // Adicionar ao carrinho
  const addToCart = (product: ShowcaseProduct, qty: number = 1) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id)
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + qty } : item,
        )
      }
      return [...prev, { product, quantity: qty }]
    })
    setSuccessMsg(`"${product.name}" adicionado à sua requisição!`)
  }

  // Remover do carrinho
  const removeFromCart = (productId: number) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId))
    setQtyDrafts((prev) => {
      if (!(productId in prev)) return prev
      const next = { ...prev }
      delete next[productId]
      return next
    })
  }

  // Alterar quantidade no carrinho
  const updateCartQty = (productId: number, qty: number) => {
    if (qty <= 0) {
      removeFromCart(productId)
      return
    }
    setCart((prev) =>
      prev.map((item) => (item.product.id === productId ? { ...item, quantity: qty } : item)),
    )
  }

  // Total do Carrinho
  const cartTotalCents = cart.reduce((acc, item) => acc + item.quantity * item.product.priceCents, 0)

  // Submeter Requisição
  const handleSendOrder = async () => {
    if (!token) return
    if (cart.length === 0) {
      setError('Adicione ao menos um insumo ao seu carrinho.')
      return
    }

    try {
      setIsSubmittingOrder(true)
      setError(null)
      await b2bApi.createOrder(token, {
        origin: 'PORTAL',
        notes,
        items: cart.map((it) => ({ productId: it.product.id, quantity: it.quantity })),
      })
      setSuccessMsg('Requisição B2B enviada com sucesso! Aguardando aprovação da fornecedora.')
      setCart([])
      setQtyDrafts({})
      setNotes('')
      setActiveTab('pedidos')
      loadData()
    } catch (err: any) {
      setError(err?.message || 'Falha ao submeter requisição de insumos.')
    } finally {
      setIsSubmittingOrder(false)
    }
  }

  const handlePayOrder = async (order: B2BOrder) => {
    if (!token) return
    try {
      setPayingOrderId(order.id)
      setError(null)
      const result = await b2bApi.payOrder(token, order.id)
      setSuccessMsg(result.message)
      await loadData()
    } catch (err: any) {
      setError(err?.message || 'Falha ao confirmar o pagamento simulado.')
    } finally {
      setPayingOrderId(null)
    }
  }

  // Refazer Pedido
  const handleReorder = async (order: B2BOrder) => {
    if (!order.items || order.items.length === 0) {
      // Buscar ordem completa
      try {
        const full = await b2bApi.getOrder(token!, order.id)
        if (full.order.items) {
          full.order.items.forEach((it) => {
            const p = showcase.find((s) => s.id === it.productId)
            if (p) addToCart(p, it.quantity)
          })
          setActiveTab('vitrine')
          setSuccessMsg(`Itens da Ordem #${order.id} carregados no carrinho!`)
        }
      } catch {
        setError('Não foi possível clonar itens do pedido.')
      }
    }
  }

  // Visualizar QR Code de Rastreio
  const handleViewTracking = async (ord: B2BOrder) => {
    setTrackingOrder(ord)
    if (ord.dispatch?.qrCodeData) {
      const url = await QRCode.toDataURL(ord.dispatch.qrCodeData, { width: 220, margin: 1 })
      setQrCodeUrl(url)
    } else {
      setQrCodeUrl(null)
    }
  }

  const filteredShowcase = showcase.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    (p.sku && p.sku.toLowerCase().includes(search.toLowerCase())) ||
    (p.category && p.category.toLowerCase().includes(search.toLowerCase())),
  )

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="h-16 flex items-center justify-between px-6 bg-white border-b border-slate-200">
          <div className="flex items-center gap-3">
            <Logo />
            <ShoppingBag className="h-6 w-6 text-indigo-600" />
            <h1 className="text-xl font-bold text-slate-900">Portal B2B do Cliente Comprador</h1>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden text-sm font-medium text-slate-600 sm:inline">{user?.name}</span>

            <button onClick={loadData} className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button onClick={logout} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600">
              <LogOut className="h-4 w-4" />
              Sair
            </button>
          </div>
        </header>

        {/* Abas */}
        <div className="bg-white border-b border-slate-200 px-6 flex justify-between items-center">
          <div className="flex gap-8">
            <button
              onClick={() => setActiveTab('vitrine')}
              className={`py-4 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                activeTab === 'vitrine' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Package className="w-4 h-4" />
              Vitrine de Insumos ({filteredShowcase.length})
            </button>
            <button
              onClick={() => setActiveTab('pedidos')}
              className={`py-4 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                activeTab === 'pedidos' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Clock className="w-4 h-4" />
              Minhas Requisições & Rastreio ({myOrders.length})
            </button>
          </div>

          {/* Contador de Carrinho */}
          <div className="flex items-center gap-2 text-sm font-bold text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-full">
            <ShoppingCart className="w-4 h-4" />
            {cart.length} item(ns) na requisição
          </div>
        </div>

        {/* Layout com Painel Central + Carrinho Lateral */}
        <div className="flex-1 flex overflow-hidden">
          {/* Coluna Esquerda: Conteúdo */}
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

            {/* ABA 1: VITRINE DE INSUMOS */}
            {activeTab === 'vitrine' && (
              <div className="space-y-6">
                {/* Barra de Busca */}
                <div className="flex items-center gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm max-w-md">
                  <Search className="w-5 h-5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Buscar insumos por nome, SKU ou categoria..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full bg-transparent border-none outline-none text-sm text-slate-800 placeholder-slate-400"
                  />
                  {search && <button onClick={() => setSearch('')}><X className="w-4 h-4 text-slate-400" /></button>}
                </div>

                {/* Grid de Produtos */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {filteredShowcase.map((prod) => (
                    <div key={prod.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex justify-between items-start">
                          <span className="text-xs uppercase font-bold text-slate-400 tracking-wider">
                            {prod.category || 'Insumo Geral'}
                          </span>
                          <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${prod.availableStock > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                            {prod.availableStock > 0 ? `${prod.availableStock} ${prod.unit} disponíveis` : 'Sem estoque livre'}
                          </span>
                        </div>

                        <h3 className="font-bold text-slate-900 text-lg leading-snug">{prod.name}</h3>
                        {prod.sku && <span className="text-xs font-mono text-slate-400">SKU: {prod.sku}</span>}

                        <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                          {prod.description || prod.technicalSpec || 'Insumo agrícola homologado com rastreabilidade digital garantida.'}
                        </p>
                      </div>

                      <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                        <div>
                          <span className="text-xs text-slate-400 font-medium">Preço Tabela B2B</span>
                          <div className="text-lg font-bold text-slate-900">{money.format(prod.priceCents / 100)} / {prod.unit}</div>
                        </div>

                        <button
                          onClick={() => addToCart(prod, 1)}
                          disabled={prod.availableStock <= 0}
                          className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-xl shadow-sm transition-colors flex items-center gap-1.5"
                        >
                          <Plus className="w-4 h-4" />
                          Adicionar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ABA 2: MINHAS REQUISIÇÕES & RASTREIO */}
            {activeTab === 'pedidos' && (
              <div className="space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead className="bg-slate-50 text-xs text-slate-500 uppercase tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Requisição #</th>
                        <th className="py-3 px-4">Data do Envio</th>
                        <th className="py-3 px-4">Qtd Itens</th>
                        <th className="py-3 px-4">Valor Congelado</th>
                        <th className="py-3 px-4">Status da Ordem</th>
                        <th className="py-3 px-4">Pagamento</th>
                        <th className="py-3 px-4 text-right">Rastreio & Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {myOrders.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-12 text-center text-slate-400">
                            Você ainda não realizou requisições de insumos.
                          </td>
                        </tr>
                      ) : (
                        myOrders.map((ord) => (
                          <tr key={ord.id} className="hover:bg-slate-50 transition-colors">
                            <td className="py-3.5 px-4 font-bold text-slate-900">#{ord.id}</td>
                            <td className="py-3.5 px-4 text-slate-600">{new Date(ord.createdAt).toLocaleDateString('pt-BR')}</td>
                            <td className="py-3.5 px-4 text-slate-700">{ord.itemsCount} insumo(s)</td>
                            <td className="py-3.5 px-4 font-bold text-slate-900">{money.format(ord.totalCents / 100)}</td>
                            <td className="py-3.5 px-4">
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                                ord.status === 'DESPACHADO' ? 'bg-emerald-100 text-emerald-800' :
                                ord.status === 'APROVADO_RESERVADO' ? 'bg-blue-100 text-blue-800' :
                                'bg-amber-100 text-amber-800'
                              }`}>
                                {ord.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              {ord.paymentStatus === 'pago' ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Pago
                                </span>
                              ) : (
                                <span className="text-xs font-medium text-slate-500">Aguardando pagamento</span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right space-x-2">
                              {ord.status === 'APROVADO_RESERVADO' && ord.paymentStatus !== 'pago' && (
                                <button
                                  onClick={() => handlePayOrder(ord)}
                                  disabled={payingOrderId === ord.id}
                                  className="px-2.5 py-1.5 bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60 rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                                  title="Pagamento demonstrativo; nenhum valor real será cobrado"
                                >
                                  <Wallet className="w-3.5 h-3.5" />
                                  {payingOrderId === ord.id ? 'Confirmando...' : 'Pagar (simulado)'}
                                </button>
                              )}
                              {ord.status === 'DESPACHADO' && (
                                <button
                                  onClick={() => handleViewTracking(ord)}
                                  className="px-2.5 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                                >
                                  <QrCode className="w-3.5 h-3.5" /> Ver Rastreio QR
                                </button>
                              )}
                              <button
                                onClick={() => handleReorder(ord)}
                                className="px-2.5 py-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                                title="Clonar insumos para uma nova requisição"
                              >
                                <Repeat className="w-3.5 h-3.5" /> Refazer Pedido
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </main>

          {/* Coluna Direita: Carrinho Fixo Lateral */}
          <aside className="w-96 border-l border-slate-200 bg-white flex flex-col justify-between">
            <div className="p-6 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-indigo-600" />
                Carrinho de Requisição
              </h2>
              <p className="text-xs text-slate-500 mt-1">Preços congelados no momento do envio.</p>
            </div>

            {/* Lista de Itens no Carrinho */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-slate-400">
                  <ShoppingCart className="w-12 h-12 text-slate-200 mb-2" />
                  <p className="text-sm">Seu carrinho está vazio.</p>
                  <p className="text-xs">Clique em "+ Adicionar" nos insumos da vitrine.</p>
                </div>
              ) : (
                cart.map((item) => (
                  <div key={item.product.id} className="p-3 rounded-xl border border-slate-100 bg-slate-50 space-y-2">
                    <div className="flex justify-between items-start">
                      <div className="font-semibold text-sm text-slate-900">{item.product.name}</div>
                      <button onClick={() => removeFromCart(item.product.id)} className="text-slate-400 hover:text-red-500">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex justify-between items-center text-xs text-slate-500">
                      <div>Preço: {money.format(item.product.priceCents / 100)} / {item.product.unit}</div>
                      <div className="font-bold text-slate-900">{money.format((item.quantity * item.product.priceCents) / 100)}</div>
                    </div>

                    {/* Controle de Quantidade */}
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="number"
                        min="1"
                        max={item.product.availableStock || 99999}
                        value={qtyDrafts[item.product.id] ?? String(item.quantity)}
                        onChange={(e) => {
                          const raw = e.target.value
                          if (raw === '') {
                            setQtyDrafts((prev) => ({ ...prev, [item.product.id]: '' }))
                            return
                          }
                          const parsed = Number(raw)
                          if (Number.isFinite(parsed) && parsed > 0) {
                            setQtyDrafts((prev) => {
                              if (!(item.product.id in prev)) return prev
                              const next = { ...prev }
                              delete next[item.product.id]
                              return next
                            })
                            updateCartQty(item.product.id, parsed)
                            return
                          }
                          setQtyDrafts((prev) => ({ ...prev, [item.product.id]: raw }))
                        }}
                        onBlur={() => {
                          const draft = qtyDrafts[item.product.id]
                          if (draft === undefined) return
                          const parsed = Number(draft)
                          if (draft !== '' && Number.isFinite(parsed) && parsed <= 0) {
                            updateCartQty(item.product.id, 0)
                            return
                          }
                          setQtyDrafts((prev) => {
                            const next = { ...prev }
                            delete next[item.product.id]
                            return next
                          })
                        }}
                        className="input py-1 px-2 text-xs w-20 text-center font-bold"
                      />
                      <span className="text-xs text-slate-500">{item.product.unit}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Rodapé e Fechamento */}
            <div className="p-6 border-t border-slate-200 bg-slate-50 space-y-4">
              <div className="flex justify-between items-center text-base font-bold text-slate-900">
                <span>Total Estimado:</span>
                <span className="text-xl text-indigo-700">{money.format(cartTotalCents / 100)}</span>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Observações da Requisição</label>
                <textarea
                  rows={2}
                  placeholder="Ex: Entrega prioritária no galpão norte..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="input text-xs"
                />
              </div>

              <button
                onClick={handleSendOrder}
                disabled={cart.length === 0 || isSubmittingOrder}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold rounded-xl shadow-md transition-colors flex items-center justify-center gap-2 text-sm"
              >
                {isSubmittingOrder ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Enviando Requisição...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Enviar Requisição de Insumos
                  </>
                )}
              </button>
            </div>
          </aside>
        </div>
      </div>

      {/* MODAL: QR CODE DE RASTREIO DO COMPRADOR */}
      {trackingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl">
            <h3 className="font-bold text-lg text-slate-900 flex items-center justify-center gap-2">
              <Truck className="w-5 h-5 text-emerald-600" />
              Rastreamento da Ordem #{trackingOrder.id}
            </h3>

            <p className="text-xs text-slate-500">
              Transportadora: <strong>{trackingOrder.carrier || 'Logística Homologada'}</strong><br />
              Código: <strong className="font-mono">{trackingOrder.trackingCode}</strong>
            </p>

            {qrCodeUrl && (
              <div className="flex justify-center p-3 bg-slate-50 rounded-xl border border-slate-200">
                <img src={qrCodeUrl} alt="QR Code" className="w-48 h-48" />
              </div>
            )}

            <button onClick={() => setTrackingOrder(null)} className="btn-primary w-full text-xs">
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
