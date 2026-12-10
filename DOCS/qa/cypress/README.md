# Automação funcional da interface com Cypress

A suíte automatiza os 81 casos funcionais identificados pelos mesmos IDs `TC-UI-*` dos [roteiros manuais](../validacao-telas/README.md). Os testes exercitam a aplicação React no navegador e verificam interações, navegação, mensagens e requisições emitidas.

## Pré-requisitos

- Node.js e npm instalados.
- Dependências restauradas na pasta `front-end`.
- Aplicação front-end acessível em `http://localhost:5173`.

O backend e o banco não são necessários para esta suíte: as chamadas `/api/...` são interceptadas com respostas controladas para evitar alterações nos dados locais compartilhados. O caso de consulta de CEP usa uma resposta ViaCEP interceptada.

## Executar

Em um terminal, na raiz do repositório:

```powershell
cd front-end
npm ci
npm run dev -- --host 127.0.0.1
```

Em outro terminal:

```powershell
cd front-end
npm run cy:run
```

Para abrir o Cypress interativo:

```powershell
npm run cy:open
```

Para rodar somente um spec:

```powershell
npx cypress run --spec "cypress/e2e/09-buyer-b2b.cy.ts"
```

Os tipos globais do Cypress são configurados separadamente do build da aplicação. Para verificar os specs pelo TypeScript:

```powershell
npx tsc --project tsconfig.cypress.json --noEmit
```

O servidor de desenvolvimento precisa continuar ativo durante a execução. A configuração Cypress usa `http://localhost:5173`, viewport desktop de 1280 × 900, uma repetição em caso de falha no modo headless e screenshots de falhas. O padrão atual executa no Electron; Cypress 16.4 avisa que Electron está depreciado como navegador, então, se o Chrome estiver instalado, pode-se usar `npx cypress run --browser chrome`.

## Organização e rastreabilidade

| Spec | Cobertura | Casos |
|---|---|---:|
| `01-access-auth.cy.ts` | Acesso e autenticação | 9 |
| `02-registration-dashboard.cy.ts` | Cadastro empresarial e dashboard | 10 |
| `03-errors-plans.cy.ts` | Erros, indisponibilidade e planos | 7 |
| `04-clients.cy.ts` | Clientes e acesso comprador | 10 |
| `05-products.cy.ts` | Produtos e estoque | 8 |
| `06-sales.cy.ts` | Vendas | 6 |
| `07-finance.cy.ts` | Financeiro | 6 |
| `08-whatsapp-admin.cy.ts` | WhatsApp e administração | 9 |
| `09-buyer-b2b.cy.ts` | Portal comprador B2B | 8 |
| `10-expedition-b2b.cy.ts` | Expedição B2B | 8 |
| **Total** | **81 casos** | **81** |

As fixtures, os intercepts compartilhados e os comandos `cy.stubApi()`/`cy.visitAs()` ficam em `front-end/cypress/support/commands.ts`. Cada teste mantém o ID manual no nome para facilitar rastreabilidade e registro de defeitos.

## Isolamento e limites da evidência

- A suíte substitui as respostas HTTP de `/api/...` por fixtures e intercepts específicos; nenhum cadastro, venda, pagamento, alteração ou exclusão é persistido no backend.
- Os testes validam o que a interface mostra e, nos fluxos correspondentes, o método, a rota e o conteúdo da requisição. Isso **não** comprova persistência, regras executadas no Django, autorização no servidor, concorrência, estoque real ou integração com PostgreSQL.
- O pagamento B2B é exercitado apenas como interação da interface contra uma API simulada; não há cobrança real.
- Serviços de terceiros são simulados quando usados diretamente pelos cenários; os resultados não certificam conectividade nem o comportamento real de gateways.
- `TC-UI-PRD-006` é um teste de regressão que espera rejeição de preço negativo (corrigido em `Products.tsx`; consulte [relatorio-execucao-e-defeitos.md](./relatorio-execucao-e-defeitos.md)).
- Cypress pode capturar screenshots de falhas em `front-end/cypress/screenshots/`. Não inclua credenciais ou dados pessoais reais nas evidências.
- O registro das rodadas e a classificação dos defeitos encontrados na suíte estão documentados em [relatorio-execucao-e-defeitos.md](./relatorio-execucao-e-defeitos.md).

Para validar persistência e integração, complemente esta camada com testes de API/integrados em ambiente descartável, usando banco e serviços próprios da execução. Não remova os stubs desta suíte para apontá-la ao banco local compartilhado.
