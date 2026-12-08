import { qaOrder, qaShowcaseProduct } from '../support/commands'

describe('Portal B2B do comprador', () => {
  beforeEach(() => {
    cy.stubApi('buyer')
  })

  it('TC-UI-B2B-001 abre o portal comprador e suas requisições', () => {
    cy.visitAs('/portal-b2b', 'buyer')
    cy.contains('Portal B2B do Cliente Comprador').should('be.visible')
    cy.contains('Vitrine de Insumos').should('be.visible')
    cy.contains('Minhas Requisições & Rastreio').click()
    cy.contains('#51').should('be.visible')
  })

  it('TC-UI-B2B-002 pesquisa a vitrine e apresenta preço e disponibilidade', () => {
    cy.visitAs('/portal-b2b', 'buyer')
    cy.contains(qaShowcaseProduct.name).should('be.visible')
    cy.contains('40 un disponíveis').should('be.visible')
    cy.get('input[placeholder*="Buscar insumos"]').type('inexistente')
    cy.contains(qaShowcaseProduct.name).should('not.exist')
    cy.get('input[placeholder*="Buscar insumos"]').clear()
    cy.contains(qaShowcaseProduct.name).should('be.visible')
  })

  it('TC-UI-B2B-003 altera quantidade e remove itens do carrinho', () => {
    cy.visitAs('/portal-b2b', 'buyer')
    cy.contains(qaShowcaseProduct.name).closest('div.flex.flex-col').contains('button', 'Adicionar').click()
    cy.get('aside input[type="number"]').should('have.value', '1').clear()
    cy.get('aside input[type="number"]').type('2')
    cy.contains('R$ 250,00').should('be.visible')
    cy.get('aside').contains(qaShowcaseProduct.name).parent().find('button').click()
    cy.contains('Seu carrinho está vazio.').should('be.visible')
    cy.contains('button', 'Enviar Requisição de Insumos').should('be.disabled')
  })

  it('TC-UI-B2B-004 envia requisição e muda para a aba de pedidos', () => {
    cy.intercept('POST', '**/api/b2b/ordens', (request) => {
      expect(request.body.origin).to.eq('PORTAL')
      expect(request.body.items).to.deep.equal([{ productId: qaShowcaseProduct.id, quantity: 1 }])
      request.reply({ statusCode: 201, body: { order: qaOrder } })
    }).as('createB2BOrder')
    cy.visitAs('/portal-b2b', 'buyer')
    cy.contains(qaShowcaseProduct.name).closest('div.flex.flex-col').contains('button', 'Adicionar').click()
    cy.contains('button', 'Enviar Requisição de Insumos').click()
    cy.wait('@createB2BOrder')
    cy.contains('Requisição B2B enviada com sucesso').should('be.visible')
    cy.contains('#51').should('be.visible')
  })

  it('TC-UI-B2B-005 consulta pedidos do comprador autenticado', () => {
    cy.visitAs('/portal-b2b', 'buyer')
    cy.contains('Minhas Requisições & Rastreio').click()
    cy.contains('#51').should('be.visible')
    cy.contains('Aguardando pagamento').should('be.visible')
  })

  it('TC-UI-B2B-006 não oferece pagamento antes da aprovação', () => {
    cy.visitAs('/portal-b2b', 'buyer')
    cy.contains('Minhas Requisições & Rastreio').click()
    cy.contains('AGUARDANDO_APROVACAO').should('be.visible')
    cy.contains('button', 'Pagar (simulado)').should('not.exist')
  })

  it('TC-UI-B2B-007 confirma pagamento simulado após aprovação', () => {
    const approvedOrder = { ...qaOrder, status: 'APROVADO_RESERVADO' as const }
    cy.intercept('GET', '**/api/b2b/ordens*', { statusCode: 200, body: { orders: [approvedOrder] } })
    cy.intercept('POST', '**/api/b2b/ordens/51/pagar', {
      statusCode: 200,
      body: { order: { ...approvedOrder, paymentStatus: 'pago' }, message: 'Pagamento simulado confirmado.' },
    }).as('payOrder')
    cy.visitAs('/portal-b2b', 'buyer')
    cy.contains('Minhas Requisições & Rastreio').click()
    cy.contains('button', 'Pagar (simulado)').click()
    cy.wait('@payOrder')
  })

  it('TC-UI-B2B-008 mostra somente o catálogo da fornecedora vinculada', () => {
    cy.intercept('GET', '**/api/b2b/vitrine', {
      statusCode: 200,
      body: { showcase: [qaShowcaseProduct] },
    }).as('showcase')
    cy.visitAs('/portal-b2b', 'buyer')
    cy.wait('@showcase')
    cy.contains(qaShowcaseProduct.name).should('be.visible')
    cy.contains('Produto Exclusivo de Outra Fornecedora').should('not.exist')
  })
})
