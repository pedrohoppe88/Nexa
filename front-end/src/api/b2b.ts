/**
 * API client para o Módulo B2B: Lotes, Ordens de Saída, Despacho e Rastreabilidade.
 */

export interface Batch {
  id: number
  productId: number
  productName: string
  productUnit: string
  batchNumber: string
  harvestYear: number | null
  expirationDate: string | null
  location: string | null
  quantity: number
  reservedQuantity: number
  freeQuantity: number
  supplierOrigin: string | null
  createdAt: string
}

export interface BatchCreatePayload {
  productId: number
  batchNumber: string
  quantity: number
  expirationDate?: string | null
  supplierOrigin?: string | null
  location?: string | null
  harvestYear?: number | null
}

export interface ShowcaseProduct {
  id: number
  name: string
  sku: string | null
  category: string | null
  unit: string
  priceCents: number
  description: string | null
  technicalSpec: string | null
  availableStock: number
}

export interface B2BOrderItem {
  id?: number
  productId: number
  productName?: string
  productUnit?: string
  batchId?: number | null
  batchNumber?: string | null
  batchExpiration?: string | null
  quantity: number
  unitPriceCents: number
  totalItemCents?: number
}

export interface B2BDispatch {
  id: number
  carrier: string
  trackingCode: string
  qrCodeData: string
  dispatchedAt: string
  notes?: string | null
}

export interface B2BOrder {
  id: number
  clientId: number
  clientName: string
  clientEmail: string
  clientCpfCnpj?: string | null
  clientPhone?: string | null
  origin: 'PORTAL' | 'INTERNO'
  status: 'RASCUNHO' | 'AGUARDANDO_APROVACAO' | 'APROVADO_RESERVADO' | 'EM_CONFERENCIA' | 'DESPACHADO' | 'ENTREGUE' | 'CANCELADO'
  paymentStatus: 'pendente' | 'pago'
  paidAt?: string | null
  salePurchaseId?: number | null
  totalCents: number
  notes?: string | null
  itemsCount?: number
  items?: B2BOrderItem[]
  dispatch?: B2BDispatch | null
  createdAt: string
  updatedAt?: string
  trackingCode?: string | null
  carrier?: string | null
}

export interface ReverseTraceResult {
  found: boolean
  message?: string
  batch?: {
    id: number
    batchNumber: string
    productId: number
    productName: string
    productSku: string
    expirationDate: string | null
    supplierOrigin: string | null
    currentStock: number
    reservedStock: number
    totalDelivered: number
  }
  deliveries?: Array<{
    orderId: number
    clientId: number
    clientName: string
    clientEmail: string
    clientPhone: string
    quantityDelivered: number
    carrier: string
    trackingCode: string
    dispatchedAt: string
  }>
}

function apiBaseUrl() {
  const raw = (import.meta as any).env?.VITE_API_BASE_URL as string | undefined
  return (raw && raw.trim()) || ''
}

export class ApiRequestError extends Error {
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

export const b2bApi = {
  // Lotes
  listBatches: (token: string, productId?: number) =>
    requestJson<{ batches: Batch[] }>(
      productId ? `/api/b2b/lotes?productId=${productId}` : '/api/b2b/lotes',
      { method: 'GET', token },
    ),

  createBatch: (token: string, payload: BatchCreatePayload) =>
    requestJson<{ batch: Batch }>('/api/b2b/lotes', { method: 'POST', token, body: payload }),

  // Vitrine B2B
  getShowcase: (token: string) =>
    requestJson<{ showcase: ShowcaseProduct[] }>('/api/b2b/vitrine', { method: 'GET', token }),

  // Ordens de Saída
  listOrders: (token: string, params?: { clientId?: number; status?: string }) => {
    const q = new URLSearchParams()
    if (params?.clientId) q.append('clientId', String(params.clientId))
    if (params?.status) q.append('status', params.status)
    const qs = q.toString() ? `?${q.toString()}` : ''
    return requestJson<{ orders: B2BOrder[] }>(`/api/b2b/ordens${qs}`, { method: 'GET', token })
  },

  getOrder: (token: string, orderId: number) =>
    requestJson<{ order: B2BOrder }>(`/api/b2b/ordens/${orderId}`, { method: 'GET', token }),

  createOrder: (token: string, payload: { clientId?: number; items: Array<{ productId: number; quantity: number }>; notes?: string; origin?: string }) =>
    requestJson<{ order: B2BOrder }>('/api/b2b/ordens', { method: 'POST', token, body: payload }),

  approveOrder: (token: string, orderId: number) =>
    requestJson<{ order: B2BOrder; message: string }>(`/api/b2b/ordens/${orderId}/aprovar`, { method: 'POST', token }),

  payOrder: (token: string, orderId: number) =>
    requestJson<{ order: B2BOrder; message: string }>(`/api/b2b/ordens/${orderId}/pagar`, { method: 'POST', token }),

  dispatchOrder: (token: string, orderId: number, payload: { carrier: string; trackingCode: string; notes?: string }) =>
    requestJson<{ order: B2BOrder; message: string }>(`/api/b2b/ordens/${orderId}/despachar`, { method: 'POST', token, body: payload }),

  // Rastreabilidade Reversa
  reverseTrace: (token: string, batchIdentifier: string) =>
    requestJson<{ trace: ReverseTraceResult }>(`/api/b2b/rastreabilidade/${encodeURIComponent(batchIdentifier)}`, { method: 'GET', token }),
}
