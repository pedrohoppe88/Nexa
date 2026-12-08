import { qaProduct } from '../support/commands'

describe('Alertas de inventário', () => {
  beforeEach(() => {
    cy.stubApi('company')
    cy.intercept('GET', '**/api/inventory/alerts', {
      statusCode: 200,
      body: {
        expiryWindowDays: 30,
        alerts: [
          {
            id: 'stock-31',
            type: 'stock',
            severity: 'medium',
            productId: qaProduct.id,
            productName: qaProduct.name,
            sku: qaProduct.sku,
            quantity: 8,
            stockMin: 5,
            unit: 'un',
            suggestedRestockQuantity: 2,
          },
          {
            id: 'batch-41',
            type: 'expiration',
            severity: 'expired',
            productId: qaProduct.id,
            productName: qaProduct.name,
            sku: qaProduct.sku,
            batchId: 41,
            batchNumber: 'QA-LOTE-41',
            expirationDate: '2025-01-01',
            daysUntilExpiration: -2,
            quantity: 3,
            unit: 'un',
          },
        ],
      },
    }).as('inventoryAlerts')
  })

  it('TC-UI-INV-001 exibe alerta médio, sugestão de reposição e lote vencido', () => {
    cy.visitAs('/alertas')
    cy.wait('@inventoryAlerts')
    cy.get('[data-testid="inventory-alerts-title"]').should('contain.text', 'Alertas de inventário')
    cy.get('[data-testid="inventory-alerts-total-medium"]').should('contain.text', '1')
    cy.get('[data-testid="inventory-alert-stock-31"]').should('contain.text', 'Atenção')
    cy.get('[data-testid="inventory-alert-stock-31-restock"]').should('contain.text', '2 un')
    cy.get('[data-testid="inventory-alert-batch-41"]').should('contain.text', 'Vencido há 2 dias')
  })

  it('TC-UI-INV-002 filtra alertas por validade', () => {
    cy.visitAs('/alertas')
    cy.wait('@inventoryAlerts')
    cy.get('[data-testid="inventory-alerts-filter-expiration"]').click()
    cy.get('[data-testid="inventory-alert-batch-41"]').should('be.visible')
    cy.get('[data-testid="inventory-alert-stock-31"]').should('not.exist')
  })
})
