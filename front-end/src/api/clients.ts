export interface Client {
  id: number
  name: string
  email: string
  clientType?: string | null
}

export interface ClientsPagination {
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
  statusCounts: {
    active: number
    inactive: number
  }
}

export interface ClientsListResponse {
  clients: Client[]
  pagination: ClientsPagination
}

export interface ClientsListParams {
  page?: number
  pageSize?: number
  q?: string
  status?: 'ativo' | 'inativo'
}

export interface ClientOption {
  id: number
  name: string
  email: string
}

function apiBaseUrl() {
  const raw = (import.meta as any).env?.VITE_API_BASE_URL as string | undefined
  return (raw && raw.trim()) || ''
}

async function requestJson<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`${apiBaseUrl()}${path}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    credentials: 'include',
  })
  const data = (await response.json().catch(() => ({}))) as { error?: string }
  if (!response.ok) {
    throw new Error(data.error || 'request_failed')
  }
  return data as T
}

export const clientsApi = {
  list: (token: string, params: ClientsListParams = {}) =>
    requestJson<ClientsListResponse>(
      `/api/clients?${new URLSearchParams(
        Object.entries(params).reduce<Record<string, string>>((values, [key, value]) => {
          if (value !== undefined && value !== '') values[key] = String(value)
          return values
        }, {}),
      ).toString()}`,
      token,
    ),
  options: (token: string) =>
    requestJson<{ options: ClientOption[] }>('/api/clients/options', token),
}
