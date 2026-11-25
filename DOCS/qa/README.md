# Estratégia Global de Qualidade de Software (QA) - Nexa Solution

Este diretório centraliza a arquitetura, diretrizes, matrizes de cobertura e especificações detalhadas de testes para a plataforma Nexa.

---

## 1. Visão Geral da Abordagem de Testes

O plano de garantia de qualidade (QA) da Nexa adota a metodologia de testes em múltiplos níveis, divididos fundamentalmente em duas óticas complementares:

```
                  ▲
                 / \
                /   \     Testes Caixa Preta (E2E / Aceite)
               / E2E \    Foco: Comportamento do Usuário, Regras de Negócio e Telas
              /-------\
             /  INTEG  \  Testes de Integração
            /-----------\ Foco: Comunicação entre Componentes e APIs
           /  UNIDADE &  \
          / CAIXA BRANCA  \ Testes Caixa Branca (Estrutural)
         /_________________\ Foco: Branches, Estados Internos, Algoritmos e Paths
```

| Nível / Abordagem | Objetivo Principal | Ferramental Recomendado | Localização da Documentação |
|---|---|---|---|
| **Validação de Telas (UI/UX QA)** | Validar telas, elementos visuais, formulários, feedbacks, filtros e fluxos como um QA em ação. | Roteiros de Teste, DevTools, Manual/E2E | `DOCS/qa/validacao-telas/` |
| **Caixa Branca (White-Box)** | Validar lógica interna, branches, loops, estados, hooks, caminhos críticos e tratamento de exceções no código-fonte. | Vitest, React Testing Library, Istanbul/c8, MSW | `DOCS/qa/caixa-branca/` |
| **Caixa Preta (Black-Box)** | Validar requisitos funcionais, usabilidade, jornada do usuário e contratos externos sem depender do código interno. | Playwright, Cypress, Postman/Newman | `DOCS/qa/caixa-preta/` |

---

## 2. Estrutura de Pastas de QA

A documentação está dividida de forma modular e escalável:

```
DOCS/qa/
├── README.md                                    # Este documento (Visão Geral de QA)
├── validacao-telas/                             # Roteiros Práticos de QA para Validação de Telas (UI/UX)
│   ├── README.md                                # Template oficial de Caso de Teste e Matriz de Severidade
│   ├── 01-tela-login.md                         # TC-UI-LOG-001 a 010 (Campos, rate limit, 503, eye toggle)
│   ├── 02-tela-registro.md                      # TC-UI-REG-001 a 010 (Força de senha, modais LGPD, Esc)
│   ├── 03-tela-dashboard.md                     # TC-UI-DSH-001 a 008 (KPIs, gráfico, vendas recentes, mobile)
│   ├── 04-tela-produtos.md                      # TC-UI-PRD-001 a 014 (Catálogo, estoque, modal, cálculo de margem)
│   ├── 05-tela-clientes.md                      # TC-UI-CLI-001 a 010 (Filtros por tipo, histórico compras drawer)
│   ├── 06-tela-vendas.md                        # TC-UI-VEN-001 a 010 (Emissão de pedidos, carrinho, lucro)
│   ├── 07-tela-financeiro.md                    # TC-UI-FIN-001 a 008 (Receitas, despesas, balanço líquido)
│   ├── 08-tela-whatsapp.md                      # TC-UI-WPP-001 a 008 (Conexão Baileys, QR Code, teste)
│   └── 09-telas-administrativas-e-status.md     # TC-UI-ADM-001 a 010 (RBAC super_admin, logs, 404, 503)
├── caixa-branca/                                # Testes estruturais / baseados no código
│   ├── front-end/                               # Testes de Caixa Branca do Front-End React/TS
│   │   ├── 00-visao-geral-e-matriz.md           # Metodologia, critérios de cobertura e matriz
│   │   ├── 01-auth-context-e-sessao.md          # Casos TC-WB-FE-001 a 015 (AuthContext, retry, storage)
│   │   ├── 02-roteamento-guards-e-resiliencia.md# Casos TC-WB-FE-016 a 030 (App, Rotas, Status, Errors)
│   │   ├── 03-funcoes-puras-e-utilitarios.md    # Casos TC-WB-FE-031 a 050 (Formatadores, Validadores)
│   │   ├── 04-componentes-login-e-registro.md   # Casos TC-WB-FE-051 a 070 (Formulários, LGPD, Feedback)
│   │   ├── 05-catalogo-e-produtos.md            # Casos TC-WB-FE-071 a 095 (CRUD Produtos, Margens, API)
│   │   ├── 06-clientes-vendas-financeiro.md     # Casos TC-WB-FE-096 a 120 (Tabelas, Filtros, Agregações)
│   │   └── 07-whatsapp-logs-e-administracao.md  # Casos TC-WB-FE-121 a 140 (QR Code, RBAC Super Admin)
│   └── backend/                                 # [Planejado] Testes de Caixa Branca do Backend Python/FastAPI
└── caixa-preta/                                 # Testes funcionais, E2E e jornadas de usuário
    └── README.md                                # Estrutura de planejamento dos testes E2E
```

---

## 3. Padrão de Nomenclatura dos Casos de Teste (ID)

Adotamos a seguinte convenção padronizada:

$$\text{TC-[ABORDAGEM]-[CAMADA]-[MÓDULO]-[SEQUENCIAL]}$$

- **TC**: *Test Case*
- **ABORDAGEM**: `WB` (*White-Box* / Caixa Branca) ou `BB` (*Black-Box* / Caixa Preta)
- **CAMADA**: `FE` (*Front-End*), `BE` (*Back-End*) ou `E2E` (*End-to-End*)
- **MÓDULO**: Sigla temática (`AUTH`, `ROUTER`, `UTIL`, `PROD`, `CLI`, `SALE`, `ADM`, etc.)
- **SEQUENCIAL**: Numeração de 3 dígitos (`001`, `002`, ...)

Exemplo: **`TC-WB-FE-AUTH-003`** -> Teste de Caixa Branca, Front-End, Módulo de Autenticação, Caso 003.

---

## 4. Próximos Passos na Execução de QA

1. **Fase 1 (Atual)**: Documentação exaustiva e estruturação de cenários de Caixa Branca no Front-End.
2. **Fase 2**: Implementação dos testes automatizados em código com Vitest + RTL no front-end.
3. **Fase 3**: Especificação e implementação de testes de Caixa Branca do Backend (Python / FastAPI / Pytest).
4. **Fase 4**: Criação dos testes de Caixa Preta (E2E com Playwright e testes funcionais de API).
