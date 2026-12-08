# Relatório de Execução QA e Defeitos — Suíte Cypress

Este documento registra os resultados da execução completa da suíte Cypress (`front-end/cypress/e2e/*.cy.ts`, 81 casos em 10 specs), separando **falhas reais de qualidade no front-end** (que não passaram na régua de qualidade e exigiram correção no código da aplicação) de **falhas por desalinhamento de teste/fixture/seletor** (funcionalidades que deveriam passar, mas o script não executava o fluxo atual da tela).

> **Contexto da execução:** testes executados contra o servidor Vite (`http://localhost:5173`) com APIs isoladas via `cy.stubApi()`. No ambiente Windows/IDE foi necessário limpar a variável `ELECTRON_RUN_AS_NODE` antes de executar o Cypress.

---

## Resumo comparativo

| Rodada | Specs | Casos | Passaram | Falharam | Observação |
|---|---:|---:|---:|---:|---|
| 1ª rodada (baseline) | 10 | 81 | 71 | 10 | 6 falhas de qualidade no front-end + 4 de desalinhamento de teste/fixture |
| 2ª rodada (pós-correções) | 10 | 81 | 81 | 0 | Todos os bugs de front-end e seletores/fixtures corrigidos e revalidados |

---

## 1. Não passaram pela régua de qualidade (Defeitos reais no front-end)

Estes casos apontaram problemas concretos de regra de negócio, validação ou usabilidade na interface e foram corrigidos no código da aplicação:

| ID | Módulo / Arquivo | O que falhou na régua de qualidade | Correção aplicada |
|---|---|---|---|
| `TC-UI-PRD-006` | Produtos (`front-end/src/pages/Products.tsx`) | `parseMoneyBRLToCents` e `parseQuantityBR` removiam o sinal `-` via `.replace(/[^\d.]/g, '')` antes de validar `value < 0`. Preços negativos (ex.: `-50,00`) eram convertidos em positivos (`5000`) e aceitos no formulário. | Preservado o sinal `-` na sanitização (`[^\d.-]`) para que valores negativos retornem `null` e acionem o erro de validação. Aplicado também às funções equivalentes em `Clients.tsx`, `Sales.tsx` e `Finance.tsx`. |
| `TC-UI-CLI-009` | Clientes (`front-end/src/pages/Clients.tsx`) | `onSavePortalAccess` (modal dedicado de acesso ao Portal B2B) validava apenas igualdade das senhas no client-side, deixando senhas fracas (ex.: `fraca`) serem enviadas à API em vez de bloquear com a regra de 12 caracteres e complexidade. | Extraído helper `validatePortalPassword` compartilhado entre `onSaveClient` e `onSavePortalAccess`, bloqueando senha fraca antes da chamada HTTP e exibindo a mensagem em `client-portal-access-error`. |
| `TC-UI-B2B-003` | Portal B2B (`front-end/src/pages/PortalB2B.tsx`) | O `<input type="number">` de quantidade no carrinho disparava `updateCartQty(id, Number(e.target.value))` imediatamente no `onChange`. Ao apagar o campo para digitar outra quantidade, `Number("") === 0` removia o item do carrinho no meio da digitação. | Adicionado estado temporário de edição (`qtyDrafts`) para permitir limpar/editar o campo sem remover o item prematuramente; quantidade `<= 0` só remove no `onBlur`. |
| `TC-UI-VEN-004` | Vendas (`front-end/src/pages/Sales.tsx`) | O input controlado de parcelas (`sales-create-installments`) aplicava `Math.max(1, ... || 1)` a cada tecla no `onChange`, impedindo apagar o `1` inicial e transformando a digitação de `2` em `21`. | Mantido o valor como string controlada durante a digitação, aplicando o clamp `[1..60]` apenas no `onBlur` e na montagem do payload em `handleCreate`. |
| `TC-UI-CLI-002` | Clientes (`front-end/src/pages/Clients.tsx`) | `<form id="clients-form">` não tinha `noValidate`. Como o acesso ao Portal B2B inicia marcado por padrão com campos `required`, submeter em branco acionava o balão nativo do navegador no campo de senha em vez da validação unificada (`clients-form-error`). | Adicionado `noValidate` ao `<form id="clients-form">` para garantir validação padronizada e exibição consistente de `clients-form-error`. |
| `TC-UI-CLI-003` | Clientes (`front-end/src/pages/Clients.tsx`) | `normalizeClientName` no `onBlur` forçava Title Case em todas as palavras, convertendo siglas digitadas pelo usuário (ex.: `Pessoa QA` → `Pessoa Qa`). | Ajustado `normalizeClientName` para preservar tokens em maiúsculas (siglas/abreviações) quando o nome completo não estiver todo em caixa alta. |

---

## 2. Deveriam passar, mas falharam por não executar o esperado (Desalinhamento de teste / fixture / seletor)

Nestes casos, o comportamento da interface para o usuário já atendia ao esperado, mas o script Cypress ou a fixture de stub estava desatualizado em relação à estrutura atual da tela:

| ID | Arquivo | Motivo da falha de execução do teste | Ajuste realizado |
|---|---|---|---|
| `TC-UI-CLI-004` | `front-end/cypress/e2e/04-clients.cy.ts` | O teste executava `.select('Pessoa jurídica')`, mas o `<select>` atual de tipo de cliente lista segmentos PJ (`Restaurante`, `Mercado`, `Empório`, `Distribuidor`). | Atualizado o teste para selecionar `'Restaurante'`. |
| `TC-UI-CLI-006` | `front-end/cypress/support/commands.ts` | A fixture `qaClient` usada pelo stub possuía dados legados/incompletos (`clientType: 'pj'` e sem `cep`, `addressStreet`, `addressNumber`, `addressNeighborhood`, `social`). Ao salvar edição, a validação do formulário barrava o envio do `PUT`. | Atualizada a fixture `qaClient` com todos os campos obrigatórios coerentes com o schema atual (e CNPJ próprio distinto dos testes de criação). |
| `TC-UI-CLI-007` | `front-end/cypress/e2e/04-clients.cy.ts` | O teste clicava na aba `clients-form-tab-vendas` buscando `[data-testid="clients-form-purchase-date-input"]`, mas esse formulário está na aba `clients-form-tab-interacoes`. | Atualizado o clique para `clients-form-tab-interacoes`. |
| `TC-UI-CLI-008` *(e seletor de `009`)* | `front-end/cypress/e2e/04-clients.cy.ts` | O teste usava o seletor `#client-portal-access-form button[type="submit"]`, porém o botão fica no rodapé do modal (fora da tag `<form>`), vinculado via atributo `form="client-portal-access-form"`. | Atualizado o seletor para `button[type="submit"][form="client-portal-access-form"]`. |
