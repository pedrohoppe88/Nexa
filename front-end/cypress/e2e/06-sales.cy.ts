import { qaProduct } from '../support/commands'

const sale = {
  id: 71,
  purchasedAt: '2025-01-10',
  amountCents: 12500,
  status: 'pendente',
  paymentMethodId: null,
  installmentsCount: 1,
  items: [],
  estimatedProfitCents: 0,
  notes: 'Venda QA',
}

describe('Vendas', () => {
  beforeEach(() => {
    cy.stubApi('company')
  })

  it('TC-UI-VEN-001 registra venda para cliente', () => {
    cy.intercept('POST', '**/api/clients/11/purchases', (request) => {
      expect(request.body).to.include({ amountCents: 12500 })
      request.reply({ statusCode: 201, body: { purchase: sale } })
    }).as('createSale')
    cy.visitAs('/vendas')
    cy.get('[data-testid="sales-new-btn"]').click()
    cy.get('[data-testid="sales-create-client-select"]').select('11')
    cy.get('[data-testid="sales-create-amount-input"]').clear().type('125,00')
    cy.get('[data-testid="sales-create-submit-btn"]').click()
    cy.wait('@createSale')
  })

  it('TC-UI-VEN-002 não envia venda sem cliente/valor', () => {
    cy.intercept('POST', '**/api/clients/11/purchases').as('invalidSale')
    cy.visitAs('/vendas')
    cy.get('[data-testid="sales-new-btn"]').click()
    cy.get('[data-testid="sales-create-submit-btn"]').click()
    cy.get('[data-testid="sales-create-client-select"]').should('have.attr', 'required')
    cy.get('[data-testid="sales-create-amount-input"]').should('have.attr', 'required')
    cy.get('[data-testid="sales-create-form"]').then(($form) => {
      expect(($form[0] as HTMLFormElement).checkValidity()).to.eq(false)
    })
    cy.get('@invalidSale.all').should('have.length', 0)
  })

  it('TC-UI-VEN-003 pesquisa vendas existentes', () => {
    cy.intercept('GET', '**/api/clients/11/purchases', {
      statusCode: 200,
      body: { purchases: [sale] },
    })
    cy.visitAs('/vendas')
    cy.get('[data-testid="sales-row-71"]').should('be.visible')
    cy.get('[data-testid="sales-header-search-input"]').type('sem correspondência')
    cy.get('[data-testid="sales-row-71"]').should('not.exist')
    cy.get('[data-testid="sales-header-search-input"]').clear()
    cy.get('[data-testid="sales-row-71"]').should('be.visible')
  })

  it('TC-UI-VEN-004 envia venda com itens e parcelas', () => {
    cy.intercept('POST', '**/api/clients/11/purchases', (request) => {
      expect(request.body.items).to.be.an('array').and.not.be.empty
      expect(request.body.installmentsCount).to.eq(2)
      request.reply({ statusCode: 201, body: { purchase: sale } })
    }).as('createSaleWithItems')
    cy.visitAs('/vendas')
    cy.get('[data-testid="sales-new-btn"]').click()
    cy.get('[data-testid="sales-create-client-select"]').select('11')
    cy.get('[data-testid="sales-create-amount-input"]').clear().type('250,00')
    cy.get('[data-testid="sales-create-tab-pagamento"]').click()
    cy.get('[data-testid="sales-create-installments"]').clear().type('2')
    cy.get('[data-testid="sales-create-tab-itens"]').click()
    cy.get('[data-testid="sales-create-add-item-btn"]').click()
    cy.get('[data-testid="sales-create-item-product-0"]').select(String(qaProduct.id))
    cy.get('[data-testid="sales-create-item-qty-0"]').clear().type('2')
    cy.get('[data-testid="sales-create-submit-btn"]').click()
    cy.wait('@createSaleWithItems')
  })

  it('TC-UI-VEN-005 mantém venda ao cancelar confirmação de exclusão', () => {
    cy.intercept('GET', '**/api/clients/11/purchases', {
      statusCode: 200,
      body: { purchases: [sale] },
    })
    cy.visitAs('/vendas')
    cy.on('window:confirm', () => false)
    cy.get('[data-testid="sales-row-71-delete-btn"]').click()
    cy.get('[data-testid="sales-row-71"]').should('be.visible')
  })

  it('TC-UI-VEN-006 exclui somente a venda mockada após confirmação', () => {
    cy.intercept('GET', '**/api/clients/11/purchases', {
      statusCode: 200,
      body: { purchases: [sale] },
    })
    cy.intercept('DELETE', '**/api/clients/11/purchases/71', { statusCode: 200, body: { ok: true } }).as('deleteSale')
    cy.visitAs('/vendas')
    cy.on('window:confirm', () => true)
    cy.get('[data-testid="sales-row-71-delete-btn"]').click()
    cy.wait('@deleteSale')
    cy.get('[data-testid="sales-row-71"]').should('not.exist')
    cy.get('[data-testid="sales-page"]').should('be.visible')
  })
})
