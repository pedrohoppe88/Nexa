import { qaProduct } from '../support/commands'

function openProductForm() {
  cy.get('[data-testid="products-new-btn"]').click()
  cy.get('[data-testid="products-form"]').should('be.visible')
}

function completeProductForm() {
  cy.get('[data-testid="products-form-tab-info"]').click()
  cy.get('[data-testid="products-form-name-input"]').type('Produto QA novo')
  cy.get('[data-testid="products-form-sku-input"]').type('QA-NOVO-01')
  cy.get('[data-testid="products-form-category-input"]').type('Insumos')
  cy.get('[data-testid="products-form-tab-precos"]').click()
  cy.get('[data-testid="products-form-price-input"]').clear().type('10,00')
  cy.get('[data-testid="products-form-cost-input"]').clear().type('5,00')
  cy.get('[data-testid="products-form-tab-estoque"]').click()
  cy.get('[data-testid="products-form-stock-input"]').clear().type('10')
  cy.get('[data-testid="products-form-stock-min-input"]').clear().type('2')
}

describe('Produtos e estoque', () => {
  beforeEach(() => {
    cy.stubApi('company')
  })

  it('TC-UI-PRD-001 pesquisa e filtra o catálogo', () => {
    cy.visitAs('/produtos')
    cy.get('[data-testid="products-row-31"]').should('be.visible')
    cy.get('[data-testid="products-header-search-input"]').type('SKU-NAO-EXISTE')
    cy.get('[data-testid="products-row-31"]').should('not.exist')
    cy.get('[data-testid="products-header-search-input"]').clear()
    cy.get('[data-testid="products-row-31"]').should('be.visible')
  })

  it('TC-UI-PRD-009 mostra os níveis crítico, baixo e atenção', () => {
    cy.intercept('GET', '**/api/products', {
      statusCode: 200,
      body: {
        products: [
          { ...qaProduct, id: 41, name: 'Estoque crítico', stockQuantity: 0, stockMin: 5 },
          { ...qaProduct, id: 42, name: 'Estoque baixo', stockQuantity: 4, stockMin: 5 },
          { ...qaProduct, id: 43, name: 'Estoque em atenção', stockQuantity: 8, stockMin: 5 },
        ],
      },
    })
    cy.visitAs('/produtos')
    cy.get('[data-testid="products-row-41-stock-alert"]').should('have.text', 'Crítico')
    cy.get('[data-testid="products-row-42-stock-alert"]').should('have.text', 'Baixo')
    cy.get('[data-testid="products-row-43-stock-alert"]').should('have.text', 'Atenção')
    cy.get('[data-testid="products-row-43"]').should('have.attr', 'data-stock-level', 'medium')
  })

  it('TC-UI-PRD-002 envia cadastro válido de produto', () => {
    cy.intercept('POST', '**/api/products', (request) => {
      expect(request.body).to.include({ name: 'Produto QA novo', priceCents: 1000, costCents: 500 })
      request.reply({ statusCode: 201, body: { product: { ...qaProduct, id: 32, name: 'Produto QA novo' } } })
    }).as('createProduct')
    cy.visitAs('/produtos')
    openProductForm()
    completeProductForm()
    cy.get('[data-testid="products-form-submit-btn"]').click()
    cy.wait('@createProduct')
    cy.get('[data-testid="products-row-32-name"]').should('contain.text', 'Produto QA novo')
  })

  it('TC-UI-PRD-003 bloqueia SKU com caracteres não permitidos', () => {
    cy.visitAs('/produtos')
    openProductForm()
    cy.get('[data-testid="products-form-name-input"]').type('Produto Inválido')
    cy.get('[data-testid="products-form-sku-input"]').type('SKU com espaço!')
    cy.get('[data-testid="products-form-tab-precos"]').click()
    cy.get('[data-testid="products-form-price-input"]').clear().type('10,00')
    cy.get('[data-testid="products-form-tab-estoque"]').click()
    cy.get('[data-testid="products-form-submit-btn"]').click()
    cy.get('[data-testid="products-form-error"]').should('contain.text', 'SKU')
  })

  it('TC-UI-PRD-004 interpreta valores monetários brasileiros', () => {
    cy.intercept('POST', '**/api/products', (request) => {
      expect(request.body.priceCents).to.eq(12345)
      expect(request.body.costCents).to.eq(8765)
      request.reply({ statusCode: 201, body: { product: { ...qaProduct, id: 33 } } })
    }).as('createFormattedProduct')
    cy.visitAs('/produtos')
    openProductForm()
    completeProductForm()
    cy.get('[data-testid="products-form-tab-precos"]').click()
    cy.get('[data-testid="products-form-price-input"]').clear().type('123,45')
    cy.get('[data-testid="products-form-cost-input"]').clear().type('87,65')
    cy.get('[data-testid="products-form-submit-btn"]').click()
    cy.wait('@createFormattedProduct')
  })

  it('TC-UI-PRD-005 rejeita preço promocional maior que o normal', () => {
    cy.visitAs('/produtos')
    openProductForm()
    completeProductForm()
    cy.get('[data-testid="products-form-tab-precos"]').click()
    cy.get('#products-form-promo').clear().type('20,00')
    cy.get('[data-testid="products-form-submit-btn"]').click()
    cy.get('[data-testid="products-form-error"]').should('contain.text', 'não pode ser maior')
  })

  it('TC-UI-PRD-006 rejeita preço de venda negativo', () => {
    cy.visitAs('/produtos')
    openProductForm()
    completeProductForm()
    cy.get('[data-testid="products-form-tab-precos"]').click()
    cy.get('[data-testid="products-form-price-input"]').clear().type('-50,00')
    cy.get('[data-testid="products-form-submit-btn"]').click()
    cy.get('[data-testid="products-form-error"]').should('contain.text', 'Preço de venda inválido')
  })

  it('TC-UI-PRD-007 envia atualização de produto existente', () => {
    cy.intercept('PUT', '**/api/products/31', (request) => {
      expect(request.body.name).to.eq('Insumo QA atualizado')
      request.reply({ statusCode: 200, body: { product: { ...qaProduct, name: 'Insumo QA atualizado' } } })
    }).as('updateProduct')
    cy.visitAs('/produtos')
    cy.get('[data-testid="products-row-31-edit-btn"]').click()
    cy.get('[data-testid="products-form-name-input"]').clear().type('Insumo QA atualizado')
    cy.get('[data-testid="products-form-submit-btn"]').click()
    cy.wait('@updateProduct')
    cy.get('[data-testid="products-row-31-name"]').should('contain.text', 'Insumo QA atualizado')
  })

  it('TC-UI-PRD-008 cancela e confirma exclusão do produto de teste', () => {
    cy.visitAs('/produtos')
    cy.get('[data-testid="products-row-31-delete-btn"]').click()
    cy.get('[data-testid="products-delete-cancel-btn"]').click()
    cy.get('[data-testid="products-row-31"]').should('be.visible')
    cy.intercept('DELETE', '**/api/products/31', { statusCode: 200, body: { ok: true } }).as('deleteProduct')
    cy.get('[data-testid="products-row-31-delete-btn"]').click()
    cy.get('[data-testid="products-delete-confirm-btn"]').click()
    cy.wait('@deleteProduct')
    cy.get('[data-testid="products-row-31"]').should('not.exist')
  })
})
