import { qaClient } from '../support/commands'

function openClientForm() {
  cy.get('[data-testid="clients-new-btn"]').click()
  cy.get('[data-testid="clients-form-modal"]').should('be.visible')
}

describe('Clientes e acesso comprador', () => {
  beforeEach(() => {
    cy.stubApi('company')
  })

  it('TC-UI-CLI-001 pesquisa e filtra clientes', () => {
    cy.visitAs('/clientes')
    cy.get('[data-testid="clients-row-11"]').should('be.visible')
    cy.get('[data-testid="clients-header-search-input"]').type('não encontrado')
    cy.get('[data-testid="clients-row-11"]').should('not.exist')
    cy.get('[data-testid="clients-header-search-input"]').clear()
    cy.get('[data-testid="clients-row-11"]').should('be.visible')
    cy.get('[data-testid="clients-total-inativo-btn"]').click()
    cy.get('[data-testid="clients-row-11"]').should('not.exist')
  })

  it('TC-UI-CLI-002 impede cadastro sem nome obrigatório', () => {
    cy.visitAs('/clientes')
    openClientForm()
    cy.get('[data-testid="clients-form-submit-btn"]').click()
    cy.get('[data-testid="clients-form-error"]').should('contain.text', 'nome do cliente')
  })

  it('TC-UI-CLI-003 envia cadastro de pessoa física', () => {
    cy.intercept('POST', '**/api/clients', (request) => {
      expect(request.body).to.include({ name: 'Pessoa QA', email: 'pessoa@example.test' })
      request.reply({ statusCode: 201, body: { client: qaClient } })
    }).as('createClient')
    cy.visitAs('/clientes')
    openClientForm()
    cy.get('[data-testid="clients-form-name-input"]').type('Pessoa QA')
    cy.get('[data-testid="clients-form-email-input"]').type('pessoa@example.test')
    cy.get('[data-testid="clients-form-phone-input"]').type('11999990001')
    cy.get('[data-testid="clients-form-cpf-cnpj-input"]').type('12345678901')
    cy.get('[data-testid="clients-form-birth-date-input"]').type('1990-01-01')
    cy.get('[data-testid="clients-form-social-input"]').type('@pessoa.qa')
    cy.get('[data-testid="clients-form-portal-access-checkbox"]').uncheck({ force: true })
    cy.get('[data-testid="clients-form-tab-endereco"]').click()
    cy.get('[data-testid="clients-form-cep-input"]').type('13000000')
    cy.get('[data-testid="clients-form-address-street-input"]').type('Rua QA')
    cy.get('[data-testid="clients-form-address-number-input"]').type('10')
    cy.get('[data-testid="clients-form-address-neighborhood-input"]').type('Centro')
    cy.get('[data-testid="clients-form-city-input"]').type('Campinas')
    cy.get('[data-testid="clients-form-state-input"]').type('SP')
    cy.get('[data-testid="clients-form-submit-btn"]').click()
    cy.wait('@createClient')
  })

  it('TC-UI-CLI-004 cadastra pessoa jurídica sem data de nascimento', () => {
    cy.intercept('POST', '**/api/clients', {
      statusCode: 201,
      body: { client: qaClient },
    }).as('createCompanyClient')
    cy.visitAs('/clientes')
    openClientForm()
    cy.get('[data-testid="clients-form-name-input"]').type('Empresa Cliente QA')
    cy.get('[data-testid="clients-form-email-input"]').type('empresa@example.test')
    cy.get('[data-testid="clients-form-phone-input"]').type('11999990002')
    cy.get('[data-testid="clients-form-type-select"]').select('Restaurante')
    cy.get('[data-testid="clients-form-cpf-cnpj-input"]').type('11222333000181')
    cy.get('[data-testid="clients-form-social-input"]').type('@empresa.qa')
    cy.get('[data-testid="clients-form-portal-access-checkbox"]').uncheck({ force: true })
    cy.get('[data-testid="clients-form-tab-endereco"]').click()
    cy.get('[data-testid="clients-form-cep-input"]').type('13000000')
    cy.get('[data-testid="clients-form-address-street-input"]').type('Avenida QA')
    cy.get('[data-testid="clients-form-address-number-input"]').type('20')
    cy.get('[data-testid="clients-form-address-neighborhood-input"]').type('Centro')
    cy.get('[data-testid="clients-form-city-input"]').type('Campinas')
    cy.get('[data-testid="clients-form-state-input"]').type('SP')
    cy.get('[data-testid="clients-form-submit-btn"]').click()
    cy.wait('@createCompanyClient')
  })

  it('TC-UI-CLI-005 preenche endereço a partir da consulta de CEP', () => {
    cy.intercept('GET', 'https://viacep.com.br/ws/13000000/json/', {
      statusCode: 200,
      body: { logradouro: 'Rua de Teste', bairro: 'Centro', localidade: 'Campinas', uf: 'SP' },
    }).as('viaCep')
    cy.visitAs('/clientes')
    openClientForm()
    cy.get('[data-testid="clients-form-tab-endereco"]').click()
    cy.get('[data-testid="clients-form-cep-input"]').type('13000000').blur()
    cy.wait('@viaCep')
    cy.get('[data-testid="clients-form-address-street-input"]').should('have.value', 'Rua de Teste')
    cy.get('[data-testid="clients-form-city-input"]').should('have.value', 'Campinas')
  })

  it('TC-UI-CLI-006 envia alteração do cliente', () => {
    cy.intercept('PUT', '**/api/clients/11', (request) => {
      expect(request.body.name).to.eq('Nome Atualizado QA')
      request.reply({ statusCode: 200, body: { client: { ...qaClient, name: 'Nome Atualizado QA' } } })
    }).as('updateClient')
    cy.visitAs('/clientes')
    cy.get('[data-testid="clients-row-11-edit-btn"]').click()
    cy.get('[data-testid="clients-form-name-input"]').clear().type('Nome Atualizado QA')
    cy.get('[data-testid="clients-form-submit-btn"]').click()
    cy.wait('@updateClient')
    cy.get('[data-testid="clients-row-11-name"]').should('contain.text', 'Nome Atualizado QA')
  })

  it('TC-UI-CLI-007 registra compra no histórico do cliente', () => {
    cy.intercept('POST', '**/api/clients/11/purchases', {
      statusCode: 201,
      body: { purchase: { id: 71, purchasedAt: '2025-01-10', amountCents: 5000, notes: 'Compra QA' } },
    }).as('addPurchase')
    cy.visitAs('/clientes')
    cy.get('[data-testid="clients-row-11-edit-btn"]').click()
    cy.get('[data-testid="clients-form-tab-interacoes"]').click()
    cy.get('[data-testid="clients-form-purchase-date-input"]').type('2025-01-10')
    cy.get('[data-testid="clients-form-purchase-amount-input"]').type('50,00')
    cy.get('[data-testid="clients-form-purchase-notes-input"]').type('Compra QA')
    cy.get('[data-testid="clients-form-purchase-add-btn"]').click()
    cy.wait('@addPurchase')
  })

  it('TC-UI-CLI-008 cria acesso ao Portal B2B para cliente de teste', () => {
    cy.intercept('POST', '**/api/clients/11/portal-access', {
      statusCode: 201,
      body: { ok: true },
    }).as('createPortalAccess')
    cy.visitAs('/clientes')
    cy.get('[data-testid="clients-row-11-portal-access-btn"]').click()
    cy.get('[data-testid="client-portal-password-input"]').type('Senha-Forte-123!')
    cy.get('[data-testid="client-portal-password-confirm-input"]').type('Senha-Forte-123!')
    cy.get('button[type="submit"][form="client-portal-access-form"]').click()
    cy.wait('@createPortalAccess')
  })

  it('TC-UI-CLI-009 rejeita senha fraca para o portal comprador', () => {
    cy.visitAs('/clientes')
    cy.get('[data-testid="clients-row-11-portal-access-btn"]').click()
    cy.get('[data-testid="client-portal-password-input"]').type('fraca')
    cy.get('[data-testid="client-portal-password-confirm-input"]').type('fraca')
    cy.get('button[type="submit"][form="client-portal-access-form"]').click()
    cy.get('[data-testid="client-portal-access-error"]').should('contain.text', '12 caracteres')
  })

  it('TC-UI-CLI-010 cancela e confirma exclusão do cliente simulado', () => {
    cy.visitAs('/clientes')
    cy.get('[data-testid="clients-row-11-delete-btn"]').click()
    cy.get('[data-testid="clients-delete-cancel-btn"]').click()
    cy.get('[data-testid="clients-row-11"]').should('be.visible')
    cy.intercept('DELETE', '**/api/clients/11', { statusCode: 200, body: { ok: true } }).as('deleteClient')
    cy.get('[data-testid="clients-row-11-delete-btn"]').click()
    cy.get('[data-testid="clients-delete-confirm-btn"]').click()
    cy.wait('@deleteClient')
    cy.get('[data-testid="clients-row-11"]').should('not.exist')
  })
})
