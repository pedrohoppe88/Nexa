# Nexa Solution

A **Nexa Solution** é uma plataforma web (SPA + APIs) para gerir o ciclo comercial de uma empresa — desde **clientes (CRM)** e **histórico de compras** até **produtos**, **estoque (lotes/FEFO/alertas)** e **vendas/dashboard**. A aplicação é multi-tenant (isolamento por `account_id`) e integra também **WhatsApp** via microserviço (Baileys).

> **Documentação técnica** (APIs + front-end). **Fonte da verdade**: o código em `services/` (APIs), `gateway/` (proxy) e `front-end/` (SPA). Esta doc reflete a implementação atual; se algo divergir, abra uma issue.

---

## Documentação de visão rápida

Para entender o projeto rapidamente, use estes arquivos (na pasta `DOCS/`):

- **Visão geral & Arquitetura**: [DOCS/01-overview.md](./DOCS/01-overview.md)
- **Autenticação**: [DOCS/02-authentication.md](./DOCS/02-authentication.md)
- **Referência da API**: [DOCS/03-api-reference.md](./DOCS/03-api-reference.md)
- **Modelos de dados**: [DOCS/04-data-models.md](./DOCS/04-data-models.md)
- **Segurança**: [DOCS/09-security.md](./DOCS/09-security.md)
- **Privacidade & LGPD**: [DOCS/10-privacy-lgpd.md](./DOCS/10-privacy-lgpd.md)
- **Deploy & Infraestrutura**: [DOCS/07-deployment.md](./DOCS/07-deployment.md)
- **Módulo de Clientes (CRM + compras)**: [DOCS/11-clients.md](./DOCS/11-clients.md)

---

## Documentação técnica

| #  | Documento | Descrição |

|----|-----------|-----------|
| 01 | [Visão geral & Arquitetura](./DOCS/01-overview.md) | Stack, estrutura, fluxos principais |
| 02 | [Autenticação](./DOCS/02-authentication.md) | JWT HS256, refresh rotativo, throttle de login |
| 03 | [Referência da API](./DOCS/03-api-reference.md) | Endpoints reais implementados (auth, privacy, clients) |
| 04 | [Modelos de dados](./DOCS/04-data-models.md) | Schema PostgreSQL (`accounts`, `refresh_tokens`, `login_throttles`, `clients`, `client_purchases`) |
| 05 | [Códigos de erro](./DOCS/05-errors.md) | Formato `{ "error": "<code>" }` e tabela de códigos |
| 06 | [Variáveis de ambiente](./DOCS/06-environment.md) | `.env`, `.env.example`, settings do Django |
| 07 | [Deploy & Infraestrutura](./DOCS/07-deployment.md) | Docker compose (db + backend + front), checklist |
| 08 | [Setup de desenvolvimento](./DOCS/08-development.md) | Como rodar com Docker ou nativamente |
| 09 | [Segurança](./DOCS/09-security.md) | Middlewares (CSP, CORS, headers, masking, 503 handler) |
| 10 | [Privacidade & LGPD](./DOCS/10-privacy-lgpd.md) | Consentimentos versionados, deleção de conta em cascata |
| 11 | [Módulo de clientes](./DOCS/11-clients.md) | CRUD de clientes + tracking de compras |
| 12 | [Vendas & Dashboard](./DOCS/12-sales-dashboard.md) | Listagem unificada de vendas e KPIs do mês |
| 13 | [WhatsApp (Baileys)](./DOCS/13-whatsapp.md) | Microserviço Node, integração HMAC, registro de compras por mensagem |
| 14 | [Produtos](./DOCS/14-products.md) | CRUD de produtos com SKU/barcode únicos por conta, estoque e categoria |
| 15 | [Inventário](./DOCS/15-inventory.md) | Gestão de estoque, lotes, FEFO, movimentações e alertas |
| 16 | [Gerenciamento Administrativo](./DOCS/16-admin-management.md) | Gestão de usuários, permissões e logs do sistema |
| ai | [IA / Agente](./DOCS/ai/README.md) | Agente conversacional com LangChain, Groq/OpenAI, RAG semântico |

---

## Documentação interativa

A API expõe **OpenAPI 3.0.3** e **Swagger UI** servidos pelo próprio Django:

| Rota             | O que é |
|------------------|---------|
| `GET /`          | Redirect para `/api/docs` |
| `GET /api/docs`  | Swagger UI (renderizado em HTML) |
| `GET /api/schema`| Schema OpenAPI 3.0.3 em JSON |

> O schema é a **fonte da verdade machine-readable** dos contratos. Esta doc descreve o "porquê" e os fluxos; o schema descreve o "o quê" — os dois precisam ficar em sincronia.

## Convenções

- **Backend**: Python 3.12 / Django 5 / PostgreSQL 16.
- **Banco**: acesso direto via `django.db.connection.cursor()` para o domínio (auth + clients) — sem ORM para essas tabelas. Funções SQL e DDL em `backend/sql/`.
- **Multi-tenancy**: por `account_id`. Toda entidade de domínio (hoje, `clients` e `client_purchases`) carrega esse campo e é filtrada por ele em **todas** as queries.
- **Formato de resposta**: JSON. Sucesso usa o shape específico de cada endpoint; erros usam `{ "error": "<code>" }` (ver [05-errors.md](./DOCS/05-errors.md)).
- **Timezone**: aplicação em `America/Sao_Paulo`, banco em UTC (`USE_TZ=True`).
- **Linguagem**: `pt-br` (Django `LANGUAGE_CODE`).
- **Casing**:
  - Banco: `snake_case`
  - Payloads JSON: `camelCase` (ex.: `accessToken`, `cpfCnpj`, `purchasedAt`)
  - Python: `snake_case`

## Estrutura do repositório

```
Nexa-Solution/
├── gateway/                  # API gateway (Nginx) — roteia /api/* para os serviços
│   └── nginx.conf
├── services/                 # microserviços Django
│   ├── auth/                 # identidade: login, registro, JWT, refresh
│   ├── clients/              # gestão de clientes e CRM
│   ├── products/             # catálogo de produtos (CRUD)
│   ├── inventory/            # estoque, lotes, FEFO, alertas
│   └── core/                 # vendas, dashboard, WhatsApp proxy, docs
├── front-end/                # SPA React + Vite + Tailwind
│   └── Dockerfile
├── whatsapp/                 # microserviço Node (Baileys)
│   ├── index.js              # Express + Baileys + Pino
│   ├── auth_state/           # SECRETO — sessão WA pareada (não commitado)
│   ├── package.json
│   └── Dockerfile
├── ai_service/               # microserviço Python (FastAPI + LangChain + RAG)
├── DOCS/                     # esta documentação
├── docker-compose.yml        # db + gateway + services + front-end + whatsapp
├── .env                      # variáveis (não commitado)
└── .env.example              # template
```

## Histórico

| Data       | Versão | Mudança |
|------------|--------|---------|
| 2026-05-25 | 1.0.0  | Versão inicial (esboço Node/Fastify, depois descartada) |
| 2026-05-25 | 2.0.0  | Reescrita para refletir backend Django real |
| 2026-05-26 | 3.0.0  | Adiciona módulo de clientes, Docker compose completo, handler 503 |
| 2026-05-27 | 3.1.0  | Documenta OpenAPI 3.0.3 (`/api/schema`) e Swagger UI (`/api/docs`) |
| 2026-05-27 | 3.2.0  | Documenta `/api/sales`, `/api/dashboard/summary`, manutenção automática de `total_spend_cents`/`last_contact_at` e segundo Swagger em `openapi.py` |
| 2026-05-27 | 3.3.0  | Documenta módulo WhatsApp (Baileys): microserviço Node, HMAC, registro de compras por comando `pedido <valor>` |
| 2026-05-28 | 3.3.1  | Patch: documenta `apk add git` no Dockerfile do WhatsApp e `@types/qrcode` no front |
| 2026-05-28 | 3.4.0  | Documenta sistema de páginas de erro no front: rota `/status/:code`, `ErrorBoundary`, ilustração `CatErrorArt`, roteamento automático das páginas para `/status/<code>` em 403/503/5xx |
| 2026-05-28 | 3.4.1  | Documenta retry inteligente no `Status` (health-check real + `state.from` para voltar à origem) e que `403` em rotas autenticadas agora dispara logout em vez de `/status/403` |
| 2026-05-28 | 3.5.0  | Documenta módulo Produtos: `GET/POST /api/products`, `GET/PUT/DELETE /api/products/:id`, tabela `public.products`, SKU/barcode únicos por conta, página `/produtos` |
| 2026-06-06 | 3.6.0  | Arquitetura: adiciona gateway Nginx e separa APIs em microserviços (`services/core` e `services/products`) mantendo o mesmo contrato `/api/*` |
