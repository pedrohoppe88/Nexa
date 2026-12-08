describe('Financeiro', () => {
  beforeEach(() => {
    cy.stubApi('company')
  })

  it('TC-UI-FIN-001 consulta fluxo de caixa e período vazio', () => {
    cy.visitAs('/financeiro')
    cy.get('[data-testid="finance-income"]').should('contain.text', 'R$')
    cy.contains('Nenhum lançamento encontrado.').should('be.visible')
    cy.get('[data-testid="finance-month-input"]').should('be.visible')
  })

  it('TC-UI-FIN-002 cria lançamento de receita', () => {
    cy.intercept('POST', '**/api/finance/transactions', (request) => {
      expect(request.body).to.include({ type: 'receita', amountCents: 5000 })
      request.reply({ statusCode: 201, body: { transaction: { id: 81 } } })
    }).as('createTransaction')
    cy.visitAs('/financeiro')
    cy.get('[data-testid="finance-create-open-btn"]').click()
    cy.get('[data-testid="finance-create-type"]').select('receita')
    cy.get('[data-testid="finance-create-amount"]').type('50,00')
    cy.get('[data-testid="finance-create-tab-classificacao"]').click()
    cy.get('[data-testid="finance-create-description"]').type('Receita QA')
    cy.get('[data-testid="finance-create-submit-btn"]').click()
    cy.wait('@createTransaction')
  })

  it('TC-UI-FIN-003 recusa lançamento sem valor válido', () => {
    cy.visitAs('/financeiro')
    cy.get('[data-testid="finance-create-open-btn"]').click()
    cy.get('[data-testid="finance-create-submit-btn"]').click()
    cy.get('[data-testid="finance-create-error"]').should('contain.text', 'valor válido')
  })

  it('TC-UI-FIN-004 navega entre abas financeiras', () => {
    cy.visitAs('/financeiro')
    cy.get('[data-testid="finance-tab-fluxo"]').click()
    cy.get('[data-testid="finance-tab-receber"]').click()
    cy.contains('Contas a receber').should('be.visible')
    cy.get('[data-testid="finance-tab-pagar"]').click()
    cy.contains('Contas a pagar').should('be.visible')
    cy.get('[data-testid="finance-tab-formas"]').click()
    cy.contains('Formas de pagamento').should('be.visible')
  })

  it('TC-UI-FIN-005 marca parcela aberta como paga', () => {
    cy.intercept('GET', '**/api/finance/receivables?*', {
      statusCode: 200,
      body: { receivables: [{
        id: 91,
        sourceType: 'venda',
        sourceId: 71,
        installmentNo: 1,
        installmentsTotal: 1,
        dueOn: '2025-01-10',
        amountCents: 5000,
        status: 'aberto',
        paidOn: null,
        paymentMethodId: null,
      }] },
    })
    cy.intercept('POST', '**/api/finance/receivables/91/pay', { statusCode: 200, body: { ok: true } }).as('payReceivable')
    cy.visitAs('/financeiro')
    cy.get('[data-testid="finance-tab-receber"]').click()
    cy.contains('button', 'Marcar pago').click()
    cy.wait('@payReceivable')
  })

  it('TC-UI-FIN-006 cria forma e apresenta duplicidade da API', () => {
    cy.intercept('POST', '**/api/finance/payment-methods', (request) => {
      if (request.body.name === 'PIX QA') {
        request.reply({ statusCode: 409, body: { error: 'method_exists' } })
      }
    }).as('createPaymentMethod')
    cy.visitAs('/financeiro')
    cy.get('[data-testid="finance-tab-formas"]').click()
    cy.get('#finance-method-name').type('PIX QA')
    cy.get('#finance-method-kind').select('pix')
    cy.contains('button', 'Salvar').click()
    cy.wait('@createPaymentMethod')
    cy.contains('Essa forma de pagamento já existe.').should('be.visible')
  })
})
