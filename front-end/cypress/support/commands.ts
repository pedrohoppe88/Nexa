type AccountType = 'company' | 'buyer' | 'super_admin'

export const companyUser = {
  id: 101,
  name: 'QA Fornecedor',
  email: 'fornecedor.qa@example.test',
  company: 'Fornecedor QA',
  role: 'super_admin',
  accountType: 'company',
}

export const buyerUser = {
  id: 202,
  name: 'QA Comprador',
  email: 'comprador.qa@example.test',
  company: 'Fornecedor QA',
  role: 'user',
  accountType: 'buyer',
  clientId: 11,
}

export const qaClient = {
  id: 11,
  name: 'Cliente de Teste QA',
  email: 'cliente.qa@example.test',
  phone: '11999990000',
  clientType: 'Restaurante',
  cpfCnpj: '99888777000166',
  cep: '13000000',
  addressStreet: 'Rua QA',
  addressNumber: '10',
  addressNeighborhood: 'Centro',
  city: 'Campinas',
  state: 'SP',
  social: '@cliente.qa',
  status: 'ativo',
  totalSpendCents: 0,
  totalPurchasesCents: 0,
  lastContactAt: '2025-01-10T12:00:00Z',
  createdAt: '2025-01-10T12:00:00Z',
}

export const qaProduct = {
  id: 31,
  name: 'Insumo de Teste QA',
  sku: 'QA-INSUMO-31',
  barcode: '7890000000031',
  description: 'Produto isolado para testes automatizados.',
  category: 'Insumos',
  unit: 'un',
  priceCents: 12500,
  costCents: 8000,
  marginCents: 4500,
  marginPercentage: 56.25,
  stockQuantity: 40,
  stockMin: 5,
  status: 'ativo',
  promotionalPriceCents: 0,
  weightGrams: 0,
  variations: {},
  lotNumber: null,
  expirationDate: null,
  origin: null,
  technicalSpec: null,
  images: [],
  isKit: false,
  createdAt: '2025-01-10T12:00:00Z',
  updatedAt: '2025-01-10T12:00:00Z',
}

export const qaShowcaseProduct = {
  id: qaProduct.id,
  name: qaProduct.name,
  sku: qaProduct.sku,
  category: qaProduct.category,
  unit: qaProduct.unit,
  priceCents: qaProduct.priceCents,
  description: qaProduct.description,
  technicalSpec: null,
  availableStock: 40,
}

export const qaBatch = {
  id: 41,
  productId: qaProduct.id,
  productName: qaProduct.name,
  productUnit: qaProduct.unit,
  batchNumber: 'QA-LOTE-41',
  harvestYear: 2025,
  expirationDate: '2027-12-31',
  location: 'QA-A1',
  quantity: 40,
  reservedQuantity: 0,
  freeQuantity: 40,
  supplierOrigin: 'Origem de teste',
  createdAt: '2025-01-10T12:00:00Z',
}

export const qaOrder = {
  id: 51,
  clientId: qaClient.id,
  clientName: qaClient.name,
  clientEmail: qaClient.email,
  origin: 'PORTAL',
  status: 'AGUARDANDO_APROVACAO',
  paymentStatus: 'pendente',
  totalCents: 12500,
  notes: '',
  itemsCount: 1,
  items: [{
    id: 61,
    productId: qaProduct.id,
    productName: qaProduct.name,
    productUnit: qaProduct.unit,
    batchId: null,
    batchNumber: null,
    batchExpiration: null,
    quantity: 1,
    unitPriceCents: qaProduct.priceCents,
    totalItemCents: qaProduct.priceCents,
  }],
  createdAt: '2025-01-10T12:00:00Z',
  updatedAt: '2025-01-10T12:00:00Z',
  dispatch: null,
  trackingCode: null,
  carrier: null,
}

export const qaSale = {
  id: 71,
  clientId: qaClient.id,
  clientName: qaClient.name,
  purchasedAt: '2025-01-10',
  amountCents: 12500,
  status: 'pendente',
  paymentMethodId: null,
  installmentsCount: 1,
  estimatedProfitCents: 0,
  notes: 'Venda QA',
}

function responseFor(path: string, method: string, accountType: AccountType) {
  if (path === '/api/health') return { ok: true }
  if (path === '/api/auth/refresh' || path === '/api/auth/login' || path === '/api/auth/register') {
    return {
      accessToken: 'cypress-isolated-token',
      user: accountType === 'buyer' ? buyerUser : companyUser,
    }
  }
  if (path === '/api/dashboard/summary') {
    return {
      summary: {
        clientsTotal: 1,
        revenueMonthCents: 12500,
        salesMonthCount: 1,
        avgTicketMonthCents: 12500,
        series: [{ month: '2025-01', revenueCents: 12500 }],
        recentSales: [],
      },
    }
  }
  if (path === '/api/clients' && method === 'GET') {
    return {
      clients: [qaClient],
      pagination: {
        page: 1,
        pageSize: 50,
        totalItems: 1,
        totalPages: 1,
        statusCounts: { active: 1, inactive: 0 },
      },
    }
    if (path === '/api/clients/options' && method === 'GET') {
      return { options: [{ id: qaClient.id, name: qaClient.name, email: qaClient.email }] }
    }
  }
  if (path.match(/^\/api\/clients\/\d+$/) && method === 'GET') return { client: qaClient }
  if (path.match(/^\/api\/clients\/\d+\/purchases$/)) return { purchases: [] }
  if (path === '/api/sales' && method === 'GET') {
    return {
      sales: [qaSale],
      pagination: { page: 1, pageSize: 50, totalItems: 1, totalPages: 1 },
    }
  }
  if (path === '/api/products' && method === 'GET') {
    return {
      products: [qaProduct],
      pagination: {
        page: 1,
        pageSize: 50,
        totalItems: 1,
        totalPages: 1,
        statusCounts: { active: 1, inactive: 0 },
        stockCounts: { critical: 0, low: 0, medium: 0 },
        stockValueCents: qaProduct.costCents * qaProduct.stockQuantity,
      },
      categories: [qaProduct.category],
    }
    if (path === '/api/products/options' && method === 'GET') {
      return { options: [{ id: qaProduct.id, name: qaProduct.name, unit: qaProduct.unit }] }
    }
  }
  if (path === '/api/inventory/alerts' && method === 'GET') return { alerts: [], expiryWindowDays: 30 }
  if (path === '/api/finance/categories') return { categories: [] }
  if (path === '/api/finance/transactions') return { transactions: [] }
  if (path === '/api/finance/summary') {
    return { summary: { incomeCents: 0, expenseCents: 0, netCents: 0 } }
  }
  if (path === '/api/finance/payment-methods') return { paymentMethods: [] }
  if (path === '/api/finance/receivables') return { receivables: [] }
  if (path === '/api/finance/payables') return { payables: [] }
  if (path === '/api/b2b/vitrine') return { showcase: [qaShowcaseProduct] }
  if (path === '/api/b2b/ordens') return { orders: [qaOrder] }
  if (path.match(/^\/api\/b2b\/ordens\/\d+$/)) return { order: qaOrder }
  if (path === '/api/b2b/lotes') return { batches: [qaBatch] }
  if (path === '/api/admin/users') {
    return {
      users: [
        companyUser,
        { id: 102, name: 'Outro Usuário QA', email: 'outro.qa@example.test', company: 'Fornecedor QA', role: 'user' },
      ],
    }
  }
  if (path === '/api/audit-logs') return { logs: [] }
  if (path === '/api/whatsapp/status') return { ok: true, state: 'offline' }
  if (path === '/api/whatsapp/qr') return { qr: null, connected: false }
  if (method === 'POST' && path.includes('/api/b2b/ordens')) return { order: qaOrder }
  if (method === 'POST' && path.includes('/api/b2b/')) return { batch: qaBatch }
  if (method === 'POST' && path.includes('/purchases')) return { purchase: { id: 71 } }
  if (method === 'POST' && path.includes('/portal-access')) return { ok: true }
  if (method === 'POST' && path.includes('/api/clients')) return { client: qaClient }
  if (method === 'POST' && path.includes('/api/products')) return { product: qaProduct }
  if (method === 'POST' && path.includes('/api/finance/transactions')) return { transaction: { id: 81 } }
  if (method === 'POST' && path.includes('/api/finance/payment-methods')) return { paymentMethod: { id: 91 } }
  if (method === 'POST' && path.endsWith('/pay')) return { ok: true }
  if (method === 'POST' && path.includes('/api/ai/chat')) return { reply: 'Resposta de IA simulada para QA.' }
  if (method === 'POST' && path === '/api/whatsapp/send') return { ok: true, delivery: 'sent' }
  if (method === 'DELETE') return { ok: true }
  if (method === 'PUT') return { client: qaClient }
  return {}
}

Cypress.Commands.add('stubApi', (accountType: AccountType = 'company') => {
  cy.intercept({ pathname: /^\/api\// }, (request) => {
    const url = new URL(request.url)
    request.reply({
      statusCode: 200,
      body: responseFor(url.pathname, request.method, accountType),
    })
  }).as('api')
})

Cypress.Commands.add('visitAs', (path: string, accountType: AccountType | 'anonymous' = 'company') => {
  if (accountType === 'anonymous') {
    cy.intercept('POST', '**/api/auth/refresh', {
      statusCode: 401,
      body: { error: 'unauthenticated' },
    })
  }
  cy.visit(path, {
    onBeforeLoad(window) {
      window.localStorage.clear()
      if (accountType !== 'anonymous') {
        const user = accountType === 'buyer' ? buyerUser : companyUser
        window.localStorage.setItem('nexa.auth.user', JSON.stringify(user))
      }
    },
  })
})

declare global {
  namespace Cypress {
    interface Chainable {
      stubApi(accountType?: AccountType): Chainable<void>
      visitAs(path: string, accountType?: AccountType | 'anonymous'): Chainable<void>
    }
  }
}

export {}
