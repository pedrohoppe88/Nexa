export interface Client {
  id: number
  name: string
  email: string
  clientType?: string | null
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
  list: (token: string) => requestJson<{ clients: Client[] }>('/api/clients', token),
}
