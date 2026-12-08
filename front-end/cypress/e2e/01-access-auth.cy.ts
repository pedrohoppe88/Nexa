describe('Acesso e autenticação', () => {
  beforeEach(() => {
    cy.stubApi('company')
  })

  it('TC-UI-PUB-001 navega da página pública para login e cadastro', () => {
    cy.visitAs('/', 'anonymous')
    cy.contains('a', 'Entrar').click()
    cy.location('pathname').should('eq', '/login')
    cy.visitAs('/', 'anonymous')
    cy.contains('a', 'Começar grátis').click()
    cy.location('pathname').should('eq', '/register')
  })

  it('TC-UI-AUT-001 informa quando o login está vazio', () => {
    cy.visitAs('/login', 'anonymous')
    cy.get('[data-testid="login-submit-btn"]').click()
    cy.get('[data-testid="login-error"]').should('contain.text', 'Preencha e-mail e senha')
  })

  it('TC-UI-AUT-002 apresenta feedback para credenciais recusadas', () => {
    cy.intercept('POST', '**/api/auth/login', {
      statusCode: 401,
      body: { error: 'invalid_credentials' },
    }).as('rejectedLogin')
    cy.visitAs('/login', 'anonymous')
    cy.get('[data-testid="login-email-input"]').type('invalido@example.test')
    cy.get('[data-testid="login-password-input"]').type('senha-invalida')
    cy.get('[data-testid="login-submit-btn"]').click()
    cy.wait('@rejectedLogin')
    cy.get('[data-testid="login-error"]').should('be.visible')
    cy.location('pathname').should('eq', '/login')
  })

  it('TC-UI-AUT-003 autentica uma conta empresarial', () => {
    cy.intercept('POST', '**/api/auth/login', {
      statusCode: 200,
      body: { accessToken: 'qa-token', user: companyUser },
    }).as('companyLogin')
    cy.visitAs('/login', 'anonymous')
    cy.get('[data-testid="login-email-input"]').type('fornecedor.qa@example.test')
    cy.get('[data-testid="login-password-input"]').type('Senha-de-teste-123!')
    cy.get('[data-testid="login-submit-btn"]').click()
    cy.wait('@companyLogin')
    cy.location('pathname').should('eq', '/dashboard')
    cy.get('[data-testid="dashboard-page"]').should('be.visible')
  })

  it('TC-UI-AUT-004 abre o login de comprador pelo link', () => {
    cy.visitAs('/login', 'anonymous')
    cy.contains('a', 'Acesse o Portal B2B').click()
    cy.location('pathname').should('eq', '/portal-b2b/login')
    cy.contains('h2', 'Acesse o Portal B2B').should('be.visible')
  })

  it('TC-UI-AUT-005 autentica comprador no portal B2B', () => {
    cy.intercept('POST', '**/api/auth/login', {
      statusCode: 200,
      body: { accessToken: 'buyer-token', user: buyerUser },
    }).as('buyerLogin')
    cy.visitAs('/portal-b2b/login', 'anonymous')
    cy.get('[data-testid="login-email-input"]').type('comprador.qa@example.test')
    cy.get('[data-testid="login-password-input"]').type('Senha-de-teste-123!')
    cy.get('[data-testid="login-submit-btn"]').click()
    cy.wait('@buyerLogin')
    cy.location('pathname').should('eq', '/portal-b2b')
    cy.contains('Portal B2B do Cliente Comprador').should('be.visible')
  })

  it('TC-UI-AUT-006 recusa conta empresarial no login exclusivo de comprador', () => {
    cy.intercept('POST', '**/api/auth/login', {
      statusCode: 200,
      body: { accessToken: 'company-token', user: companyUser },
    }).as('companyLogin')
    cy.visitAs('/portal-b2b/login', 'anonymous')
    cy.get('[data-testid="login-email-input"]').type('fornecedor.qa@example.test')
    cy.get('[data-testid="login-password-input"]').type('Senha-de-teste-123!')
    cy.get('[data-testid="login-submit-btn"]').click()
    cy.wait('@companyLogin')
    cy.get('[data-testid="login-error"]').should('contain.text', 'não está vinculada')
  })

  it('TC-UI-AUT-007 alterna o controle de sessão', () => {
    cy.visitAs('/login', 'anonymous')
    cy.get('[data-testid="login-remember-checkbox"]').should('be.checked').uncheck().should('not.be.checked').check()
  })

  it('TC-UI-AUT-008 alterna a visibilidade sem alterar a senha', () => {
    cy.visitAs('/login', 'anonymous')
    cy.get('[data-testid="login-password-input"]').type('senha-qa')
    cy.get('[data-testid="login-show-password-btn"]').click()
    cy.get('[data-testid="login-password-input"]').should('have.attr', 'type', 'text').and('have.value', 'senha-qa')
    cy.get('[data-testid="login-show-password-btn"]').click()
    cy.get('[data-testid="login-password-input"]').should('have.attr', 'type', 'password').and('have.value', 'senha-qa')
  })
})

const companyUser = {
  id: 101,
  name: 'QA Fornecedor',
  email: 'fornecedor.qa@example.test',
  company: 'Fornecedor QA',
  role: 'super_admin',
  accountType: 'company',
}

const buyerUser = {
  id: 202,
  name: 'QA Comprador',
  email: 'comprador.qa@example.test',
  company: 'Fornecedor QA',
  role: 'user',
  accountType: 'buyer',
  clientId: 11,
}
