describe('Erros e indisponibilidade', () => {
  beforeEach(() => {
    cy.stubApi('company')
  })

  it('TC-UI-ERR-001 apresenta 404 para rota inexistente', () => {
    cy.visitAs('/rota-que-nao-existe')
    cy.get('[data-testid="error-screen-title"]').should('contain.text', 'Página não encontrada')
  })

  it('TC-UI-ERR-002 informa acesso negado sem exibir página protegida', () => {
    cy.visitAs('/status/403')
    cy.get('[data-testid="error-screen-title"]').should('contain.text', 'Acesso negado')
    cy.get('[data-testid="dashboard-page"]').should('not.exist')
  })

  it('TC-UI-ERR-003 tenta novamente e volta à página inicial quando a API responde', () => {
    cy.visitAs('/status/503', 'anonymous')
    cy.get('[data-testid="status-retry-btn"]').click()
    cy.location('pathname').should('eq', '/')
    cy.get('h1').should('contain.text', 'Sua cadeia produtiva')
  })

  it('TC-UI-ERR-004 apresenta instruções coerentes para 500 e 503', () => {
    cy.visitAs('/status/500')
    cy.get('[data-testid="error-screen-title"]').should('contain.text', 'Erro interno do servidor')
    cy.visitAs('/status/503')
    cy.get('[data-testid="error-screen-title"]').should('contain.text', 'Sistema em manutenção')
    cy.get('[data-testid="status-503-tips"]').should('be.visible')
  })
})

describe('Planos', () => {
  beforeEach(() => {
    cy.stubApi('company')
  })

  it('TC-UI-PLN-001 alterna preço mensal e anual', () => {
    cy.visitAs('/planos')
    cy.contains('R$ 260').should('be.visible')
    cy.contains('button', 'Anual').click()
    cy.contains('R$ 3.120').should('be.visible')
    cy.contains('R$ 260/mês equivalente').should('be.visible')
  })

  it('TC-UI-PLN-002 atualiza o total quando adiciona e remove módulo', () => {
    cy.visitAs('/planos')
    cy.contains('button', 'Adicionar').first().click()
    cy.contains('Plano Padrão').should('be.visible')
    cy.contains('button', 'Remover').first().click()
    cy.contains('button', 'Adicionar').should('be.visible')
  })

  it('TC-UI-PLN-003 preserva módulos ao alternar periodicidade', () => {
    cy.visitAs('/planos')
    cy.contains('button', 'Adicionar').first().click()
    cy.contains('button', 'Anual').click()
    cy.contains('R$ 4.680').should('be.visible')
    cy.contains('button', 'Mensal').click()
    cy.contains('R$ 390').should('be.visible')
  })
})
