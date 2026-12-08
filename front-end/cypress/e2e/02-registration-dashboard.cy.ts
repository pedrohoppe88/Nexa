describe('Cadastro empresarial', () => {
  beforeEach(() => {
    cy.stubApi('company')
  })

  it('TC-UI-REG-001 bloqueia cadastro sem campos obrigatórios', () => {
    cy.visitAs('/register', 'anonymous')
    cy.get('[data-testid="register-submit-btn"]').click()
    cy.get('[data-testid="register-error"]').should('contain.text', 'campos obrigatórios')
  })

  it('TC-UI-REG-002 rejeita senha que não cumpre os critérios', () => {
    cy.visitAs('/register', 'anonymous')
    cy.get('[data-testid="register-name-input"]').type('Pessoa QA')
    cy.get('[data-testid="register-company-input"]').type('Empresa QA')
    cy.get('[data-testid="register-email-input"]').type('cadastro@example.test')
    cy.get('[data-testid="register-password-input"]').type('fraca')
    cy.get('[data-testid="register-accept-checkbox"]').check()
    cy.get('[data-testid="register-submit-btn"]').click()
    cy.get('[data-testid="register-error"]').should('contain.text', 'no mínimo 12 caracteres')
  })

  it('TC-UI-REG-003 exige aceite dos termos', () => {
    cy.visitAs('/register', 'anonymous')
    cy.get('[data-testid="register-name-input"]').type('Pessoa QA')
    cy.get('[data-testid="register-company-input"]').type('Empresa QA')
    cy.get('[data-testid="register-email-input"]').type('cadastro@example.test')
    cy.get('[data-testid="register-password-input"]').type('Senha-Forte-123!')
    cy.get('[data-testid="register-submit-btn"]').click()
    cy.get('[data-testid="register-error"]').should('contain.text', 'aceitar os termos')
  })

  it('TC-UI-REG-004 abre e fecha textos legais sem perder os campos', () => {
    cy.visitAs('/register', 'anonymous')
    cy.get('[data-testid="register-name-input"]').type('Pessoa QA')
    cy.get('[data-testid="register-open-terms-btn"]').click()
    cy.get('[data-testid="register-legal-modal-terms"]').should('be.visible')
    cy.get('body').trigger('keydown', { key: 'Escape', keyCode: 27 })
    cy.get('[data-testid="register-name-input"]').should('have.value', 'Pessoa QA')
    cy.get('[data-testid="register-open-privacy-btn"]').click()
    cy.get('[data-testid="register-legal-modal-privacy"]').should('be.visible')
    cy.get('[data-testid="register-legal-modal-close-btn"]').click()
    cy.get('[data-testid="register-form"]').should('be.visible')
  })

  it('TC-UI-REG-005 envia cadastro válido e segue para o dashboard', () => {
    cy.intercept('POST', '**/api/auth/register', (request) => {
      expect(request.body).to.include({
        name: 'Pessoa QA',
        company: 'Empresa QA',
        email: 'cadastro@example.test',
        termsAccepted: true,
        privacyAccepted: true,
      })
      request.reply({
        statusCode: 201,
        body: {
          accessToken: 'registered-qa-token',
          user: {
            id: 303,
            name: 'Pessoa QA',
            email: 'cadastro@example.test',
            company: 'Empresa QA',
            role: 'user',
            accountType: 'company',
          },
        },
      })
    }).as('register')
    cy.visitAs('/register', 'anonymous')
    cy.get('[data-testid="register-name-input"]').type('Pessoa QA')
    cy.get('[data-testid="register-company-input"]').type('Empresa QA')
    cy.get('[data-testid="register-email-input"]').type('cadastro@example.test')
    cy.get('[data-testid="register-password-input"]').type('Senha-Forte-123!')
    cy.get('[data-testid="register-accept-checkbox"]').check()
    cy.get('[data-testid="register-submit-btn"]').click()
    cy.wait('@register')
    cy.location('pathname').should('eq', '/dashboard')
  })
})

describe('Dashboard', () => {
  beforeEach(() => {
    cy.stubApi('company')
  })

  it('TC-UI-DSH-001 carrega indicadores e atividade', () => {
    cy.visitAs('/dashboard')
    cy.get('[data-testid="dashboard-stats-section"]').should('be.visible')
    cy.get('[data-testid="dashboard-chart"]').should('be.visible')
    cy.get('[data-testid="dashboard-activity-card"]').should('be.visible')
  })

  it('TC-UI-DSH-002 apresenta estado vazio sem vendas recentes', () => {
    cy.intercept('GET', '**/api/dashboard/summary', {
      statusCode: 200,
      body: {
        summary: {
          clientsTotal: 0,
          revenueMonthCents: 0,
          salesMonthCount: 0,
          avgTicketMonthCents: 0,
          series: [],
          recentSales: [],
        },
      },
    })
    cy.visitAs('/dashboard')
    cy.get('[data-testid="dashboard-activity-table"] tbody tr').should('have.length', 0)
  })

  it('TC-UI-DSH-003 exibe venda recente da resposta da API', () => {
    cy.intercept('GET', '**/api/dashboard/summary', {
      statusCode: 200,
      body: {
        summary: {
          clientsTotal: 1,
          revenueMonthCents: 12500,
          salesMonthCount: 1,
          avgTicketMonthCents: 12500,
          series: [{ month: '2025-01', revenueCents: 12500 }],
          recentSales: [{
            id: 71,
            clientId: 11,
            clientName: 'Cliente de Teste QA',
            purchasedAt: '2025-01-10T12:00:00Z',
            amountCents: 12500,
          }],
        },
      },
    })
    cy.visitAs('/dashboard')
    cy.contains('Cliente de Teste QA').should('be.visible')
  })

  it('TC-UI-DSH-004 navega para clientes, produtos e vendas pelo menu', () => {
    cy.visitAs('/dashboard')
    cy.get('[data-testid="app-nav-link-clientes"]').click()
    cy.get('[data-testid="clients-page"]').should('be.visible')
    cy.get('[data-testid="app-nav-link-produtos"]').click()
    cy.get('[data-testid="products-page"]').should('be.visible')
    cy.get('[data-testid="app-nav-link-vendas"]').click()
    cy.get('[data-testid="sales-page"]').should('be.visible')
  })

  it('TC-UI-DSH-005 permite abrir e fechar navegação no viewport móvel', () => {
    cy.viewport(390, 844)
    cy.visitAs('/dashboard')
    cy.get('[data-testid="app-sidebar-open-btn"]').click()
    cy.get('[data-testid="app-sidebar-nav"]').should('be.visible')
    cy.get('[data-testid="app-nav-link-clientes"]').click()
    cy.get('[data-testid="clients-page"]').should('be.visible')
  })
})
