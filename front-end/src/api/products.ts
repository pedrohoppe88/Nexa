/**
 * API client for Products module.
 */

export type ProductStatus = 'ativo' | 'inativo'

export type ProductUnit =
  | 'un'
  | 'kg'
  | 'g'
  | 'l'
  | 'ml'
  | 'cx'
  | 'pct'
  | 'fd'
  | 'dz'
  | 'm'
  | 'cm'

export interface Product {
  id: number
  name: string
  sku: string | null
  barcode: string | null
  description: string | null
  category: string | null
  unit: ProductUnit
  priceCents: number
  costCents: number
  marginCents: number
  marginPercentage: number
  stockQuantity: number
  stockMin: number
  status: ProductStatus
  promotionalPriceCents: number
  weightGrams: number
  variations: Record<string, any>
  lotNumber: string | null
  expirationDate: string | null
  origin: string | null
  technicalSpec: string | null
  images: string[]
  isKit: boolean
  createdAt: string | null
  updatedAt: string | null
}

export interface ProductUpsertPayload {
  name: string
  sku: string | null
  barcode: string | null
  description: string | null
  category: string | null
  unit: string
  priceCents: number
  costCents: number
  stockQuantity: number
  stockMin: number
  status: string
  promotionalPriceCents: number
  weightGrams: number
  lotNumber: string | null
  expirationDate: string | null
  origin: string | null
  technicalSpec: string | null
  isKit: boolean
}

export interface ProductsPagination {
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
  statusCounts: {
    active: number
    inactive: number
  }
  stockCounts: {
    critical: number
    low: number
    medium: number
  }
  stockValueCents: number
}

export interface ProductsListParams {
  page?: number
  pageSize?: number
  q?: string
  status?: ProductStatus
  category?: string
}

export interface ProductsListResponse {
  products: Product[]
  pagination: ProductsPagination
  categories: string[]
}

export interface ProductOption {
  id: number
  name: string
  unit: ProductUnit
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

export const productsApi = {
  list: (token: string, params: ProductsListParams = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '') query.set(key, String(value))
    })
    return requestJson<ProductsListResponse>(`/api/products?${query.toString()}`, { method: 'GET', token })
  },

  options: (token: string) =>
    requestJson<{ options: ProductOption[] }>('/api/products/options', { method: 'GET', token }),

  get: (token: string, id: number) => 
    requestJson<{ product: Product }>(`/api/products/${id}`, { method: 'GET', token }),

  create: (token: string, payload: ProductUpsertPayload) => 
    requestJson<{ product: Product }>('/api/products', { method: 'POST', token, body: payload }),

  update: (token: string, id: number, payload: ProductUpsertPayload) => 
    requestJson<{ product: Product }>(`/api/products/${id}`, { method: 'PUT', token, body: payload }),

  delete: (token: string, id: number) => 
    requestJson<{ ok: boolean }>(`/api/products/${id}`, { method: 'DELETE', token }),
}
