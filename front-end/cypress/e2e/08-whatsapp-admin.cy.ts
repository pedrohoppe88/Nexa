describe('WhatsApp', () => {
  beforeEach(() => {
    cy.stubApi('company')
  })

  it('TC-UI-WPP-001 mostra serviço desconectado e permite atualizar estado', () => {
    cy.visitAs('/whatsapp')
    cy.get('[data-testid="whatsapp-status-label"]').should('be.visible')
    cy.get('[data-testid="whatsapp-refresh-btn"]').click()
    cy.get('[data-testid="whatsapp-status-label"]').should('be.visible')
  })

  it('TC-UI-WPP-002 apresenta QR retornado pelo gateway simulado', () => {
    cy.intercept('GET', '**/api/whatsapp/qr', {
      statusCode: 200,
      body: { qr: 'cypress-qr-payload' },
    })
    cy.visitAs('/whatsapp')
    cy.get('[data-testid="whatsapp-qr-image"]').should('be.visible')
  })

  it('TC-UI-WPP-003 não envia mensagem sem destinatário e conteúdo', () => {
    cy.visitAs('/whatsapp')
    cy.get('[data-testid="whatsapp-send-submit-btn"]').should('be.disabled')
    cy.get('[data-testid="whatsapp-send-to-input"]').type('5511999999999')
    cy.get('[data-testid="whatsapp-send-submit-btn"]').should('be.disabled')
  })

  it('TC-UI-WPP-004 envia mensagem apenas à API interceptada', () => {
    cy.intercept('POST', '**/api/whatsapp/send', (request) => {
      expect(request.body).to.include({ to: '5511999999999', text: 'Mensagem de teste QA.' })
      request.reply({ statusCode: 200, body: { ok: true, delivery: 'sent' } })
    }).as('sendWhatsapp')
    cy.visitAs('/whatsapp')
    cy.get('[data-testid="whatsapp-send-to-input"]').type('5511999999999')
    cy.get('[data-testid="whatsapp-send-message-input"]').type('Mensagem de teste QA.')
    cy.get('[data-testid="whatsapp-send-submit-btn"]').click()
    cy.wait('@sendWhatsapp')
    cy.get('[data-testid="whatsapp-send-result-sent"]').should('be.visible')
  })
})

describe('Administração', () => {
  beforeEach(() => {
    cy.stubApi('super_admin')
  })

  it('TC-UI-ADM-001 carrega usuários administrativos', () => {
    cy.visitAs('/usuarios', 'super_admin')
    cy.contains('Gerenciamento de Usuários').should('be.visible')
    cy.contains('fornecedor.qa@example.test').should('be.visible')
  })

  it('TC-UI-ADM-002 pesquisa usuários por nome e e-mail', () => {
    cy.visitAs('/usuarios', 'super_admin')
    cy.get('input[placeholder="Buscar usuários..."]').type('outro.qa@example.test')
    cy.contains('Outro Usuário QA').should('be.visible')
    cy.get('input[placeholder="Buscar usuários..."]').clear()
    cy.contains('fornecedor.qa@example.test').should('be.visible')
  })

  it('TC-UI-ADM-003 impede autoexclusão', () => {
    cy.visitAs('/usuarios', 'super_admin')
    cy.contains('fornecedor.qa@example.test')
      .closest('tr')
      .find('button[title="Excluir Usuário"]')
      .should('be.disabled')
  })

  it('TC-UI-ADM-004 alterna papel de usuário de teste', () => {
    cy.intercept('PATCH', '**/api/admin/users/102', {
      statusCode: 200,
      body: { user: { id: 102, role: 'super_admin' } },
    }).as('updateRole')
    cy.visitAs('/usuarios', 'super_admin')
    cy.contains('outro.qa@example.test')
      .closest('tr')
      .find('button[title="Alternar Permissão"]')
      .click()
    cy.wait('@updateRole')
  })

  it('TC-UI-ADM-005 consulta e filtra logs de auditoria', () => {
    cy.intercept('GET', '**/api/audit-logs?*', {
      statusCode: 200,
      body: { logs: [{
        id: 101,
        event_type: 'login',
        level: 'info',
        message: 'Evento de auditoria QA',
        method: 'POST',
        path: '/api/auth/login',
        status_code: 200,
        ip_address: '192.0.2.10',
        user_agent: 'Cypress QA',
        latency_ms: 25,
        metadata: {},
        created_at: '2025-01-10T12:00:00Z',
      }] },
    })
    cy.visitAs('/logs', 'super_admin')
    cy.contains('Evento de auditoria QA').should('be.visible')
    cy.get('input[placeholder="Buscar por mensagem, tipo ou IP..."]').type('192.0.2.10')
    cy.contains('Evento de auditoria QA').should('be.visible')
  })
})
