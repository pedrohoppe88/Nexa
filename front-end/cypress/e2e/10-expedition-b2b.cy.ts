import { qaBatch, qaOrder, qaProduct } from '../support/commands'

describe('Expedição, lotes e rastreabilidade B2B', () => {
  beforeEach(() => {
    cy.stubApi('company')
  })

  it('TC-UI-EXP-001 carrega ordens, lotes e produtos', () => {
    cy.visitAs('/expedicao')
    cy.contains('Expedição, Lotes & Rastreabilidade B2B').should('be.visible')
    cy.contains('Ordens de Saída de Insumos').should('be.visible')
    cy.contains('button', 'Lotes de Estoque Físico').click()
    cy.contains(qaBatch.batchNumber).should('be.visible')
  })

  it('TC-UI-EXP-002 envia entrada de lote com dados válidos', () => {
    cy.intercept('POST', '**/api/b2b/lotes', (request) => {
      expect(request.body).to.include({ productId: qaProduct.id, batchNumber: 'QA-LOTE-NOVO', quantity: 15 })
      request.reply({ statusCode: 201, body: { batch: { ...qaBatch, id: 42, batchNumber: 'QA-LOTE-NOVO' } } })
    }).as('createBatch')
    cy.visitAs('/expedicao')
    cy.contains('button', 'Lotes de Estoque Físico').click()
    cy.contains('button', 'Entrada de Novo Lote').click()
    cy.get('form').last().within(() => {
      cy.get('select').select(String(qaProduct.id))
      cy.get('input[placeholder="Ex: LT-2026-01"]').type('QA-LOTE-NOVO')
      cy.get('input[placeholder="Ex: 50"]').type('15')
      cy.get('button[type="submit"]').click()
    })
    cy.wait('@createBatch')
  })

  it('TC-UI-EXP-003 aprova ordem e solicita reserva FEFO', () => {
    cy.intercept('POST', '**/api/b2b/ordens/51/aprovar', {
      statusCode: 200,
      body: { order: { ...qaOrder, status: 'APROVADO_RESERVADO' }, message: 'Ordem aprovada e lotes FEFO reservados.' },
    }).as('approveOrder')
    cy.visitAs('/expedicao')
    cy.contains(qaOrder.clientName).closest('tr').contains('button', 'Aprovar & Reservar FEFO').click()
    cy.wait('@approveOrder')
  })

  it('TC-UI-EXP-004 informa falha ao aprovar sem estoque elegível', () => {
    cy.intercept('POST', '**/api/b2b/ordens/51/aprovar', {
      statusCode: 409,
      body: { error: 'Estoque elegível insuficiente para reservar o pedido.' },
    }).as('rejectOrder')
    cy.visitAs('/expedicao')
    cy.contains(qaOrder.clientName).closest('tr').contains('button', 'Aprovar & Reservar FEFO').click()
    cy.wait('@rejectOrder')
    cy.contains('Estoque elegível insuficiente').should('be.visible')
  })

  it('TC-UI-EXP-005 não apresenta despacho para ordem ainda não paga', () => {
    cy.visitAs('/expedicao')
    cy.contains(qaOrder.clientName).closest('tr').contains('Aguardando comprador').should('be.visible')
    cy.contains('button', 'Despachar Insumos').should('not.exist')
  })

  it('TC-UI-EXP-006 despacha pedido pago pela API isolada', () => {
    const paidOrder = {
      ...qaOrder,
      status: 'APROVADO_RESERVADO' as const,
      paymentStatus: 'pago' as const,
    }
    cy.intercept('GET', '**/api/b2b/ordens*', { statusCode: 200, body: { orders: [paidOrder] } })
    cy.intercept('POST', '**/api/b2b/ordens/51/despachar', (request) => {
      expect(request.body.carrier).to.be.a('string').and.not.be.empty
      expect(request.body.trackingCode).to.be.a('string').and.not.be.empty
      request.reply({ statusCode: 200, body: { order: { ...paidOrder, status: 'DESPACHADO' }, message: 'Despacho registrado.' } })
    }).as('dispatchOrder')
    cy.visitAs('/expedicao')
    cy.contains('button', 'Despachar Insumos').click()
    cy.get('form').last().within(() => {
      cy.get('input').eq(0).clear().type('Transportadora QA')
      cy.get('input').eq(1).clear().type('RASTREIO-QA-51')
      cy.get('button[type="submit"]').click()
    })
    cy.wait('@dispatchOrder')
  })

  it('TC-UI-EXP-007 abre detalhes e QR do pedido despachado', () => {
    const dispatchedOrder = {
      ...qaOrder,
      status: 'DESPACHADO' as const,
      paymentStatus: 'pago' as const,
      trackingCode: 'RASTREIO-QA-51',
      carrier: 'Transportadora QA',
      dispatch: {
        id: 61,
        carrier: 'Transportadora QA',
        trackingCode: 'RASTREIO-QA-51',
        qrCodeData: 'https://example.test/track/51',
        dispatchedAt: '2025-01-10T12:00:00Z',
      },
    }
    cy.intercept('GET', '**/api/b2b/ordens*', { statusCode: 200, body: { orders: [dispatchedOrder] } })
    cy.intercept('GET', '**/api/b2b/ordens/51', { statusCode: 200, body: { order: dispatchedOrder } })
    cy.visitAs('/expedicao')
    cy.contains('button', 'Detalhes').click()
    cy.contains('Romaneio da Ordem #51').should('be.visible')
    cy.contains('RASTREIO-QA-51').should('be.visible')
  })

  it('TC-UI-EXP-008 pesquisa rastreabilidade reversa e exibe resultado', () => {
    cy.intercept('GET', '**/api/b2b/rastreabilidade/QA-LOTE-41', {
      statusCode: 200,
      body: {
        trace: {
          found: true,
          batch: {
            id: qaBatch.id,
            batchNumber: qaBatch.batchNumber,
            productId: qaProduct.id,
            productName: qaProduct.name,
            productSku: qaProduct.sku,
            expirationDate: qaBatch.expirationDate,
            supplierOrigin: qaBatch.supplierOrigin,
            currentStock: 30,
            reservedStock: 0,
            totalDelivered: 10,
          },
          deliveries: [],
        },
      },
    }).as('traceBatch')
    cy.visitAs('/expedicao')
    cy.contains('button', 'Rastreabilidade Reversa').click()
    cy.get('input[placeholder*="Digite o código do lote"]').type(qaBatch.batchNumber)
    cy.contains('button', 'Rastrear Lote').click()
    cy.wait('@traceBatch')
    cy.contains(qaBatch.batchNumber).should('be.visible')
    cy.contains('Total Expedido aos Clientes').should('be.visible')
  })
})
