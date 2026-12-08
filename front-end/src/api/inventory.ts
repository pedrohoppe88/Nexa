export type StockAlertSeverity = 'critical' | 'low' | 'medium'
export type ExpirationAlertSeverity = 'expired' | 'expiring'

export interface StockAlert {
  id: string
  type: 'stock'
  severity: StockAlertSeverity
  productId: number
  productName: string
  sku: string | null
  quantity: number
  stockMin: number
  unit: string
  suggestedRestockQuantity: number
}

export interface ExpirationAlert {
  id: string
  type: 'expiration'
  severity: ExpirationAlertSeverity
  productId: number
  productName: string
  sku: string | null
  batchId: number
  batchNumber: string
  expirationDate: string
  daysUntilExpiration: number
  quantity: number
  unit: string
}

export type InventoryAlert = StockAlert | ExpirationAlert

function apiBaseUrl() {
  const raw = (import.meta as any).env?.VITE_API_BASE_URL as string | undefined
  return (raw && raw.trim()) || ''
}

export const inventoryApi = {
  async getAlerts(token: string): Promise<{ alerts: InventoryAlert[]; expiryWindowDays: number }> {
    const response = await fetch(`${apiBaseUrl()}/api/inventory/alerts`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      credentials: 'include',
    })
    let data: {
      error?: string
      alerts?: InventoryAlert[]
      expiryWindowDays?: number
    }
    try {
      data = await response.json()
    } catch {
      throw new Error('A resposta de alertas do servidor é inválida.')
    }
    if (!response.ok) {
      throw new Error(data.error || 'Não foi possível carregar os alertas.')
    }
    if (!Array.isArray(data.alerts) || typeof data.expiryWindowDays !== 'number') {
      throw new Error('A resposta de alertas do servidor está incompleta.')
    }
    return { alerts: data.alerts, expiryWindowDays: data.expiryWindowDays }
  },
}
