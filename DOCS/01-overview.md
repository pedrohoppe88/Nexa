# 01 — Visão geral & Arquitetura

## Stack

| Camada              | Tecnologia                                                |
|---------------------|-----------------------------------------------------------|
| Linguagem           | Python 3.12                                               |
| Framework           | Django 5 (modo views funcionais, sem DRF)                 |
| Banco               | PostgreSQL 16 (extensions: `pgcrypto`, `citext`)          |
| Acesso a dados      | `django.db.connection.cursor()` direto + funções `plpgsql`|
| Hash de senha       | bcrypt cost 12 via `pgcrypto` (`crypt` + `gen_salt`)      |
| Cripto simétrica    | AES-256 via `pgp_sym_encrypt`/`pgp_sym_decrypt` (pgcrypto)|
| Tokens              | JWT HS256 (próprio, em `nexa_backend/views.py`)           |
| Sessão              | Refresh token opaco (`secrets.token_urlsafe(48)`) em cookie httpOnly |
| Container           | Dockerfiles + docker-compose (db, backend, front-end, whatsapp) |
| WhatsApp            | Microserviço Node.js 20 + `@whiskeysockets/baileys` 6.7 + Express + Pino |
| Integração WA       | HMAC-SHA256 (`X-Nexa-Signature`) com `WHATSAPP_SHARED_SECRET` |

**O que existe hoje** (domínios funcionais):

- **Auth** — registro, login, refresh rotativo, logout, `me`.
- **Privacy/LGPD** — consentimentos versionados, deleção de conta.
- **Clients** — CRUD de clientes (multi-tenant por `account_id`) + tracking de compras (`client_purchases`), com métricas agregadas (ticket médio, recorrência, última compra). `total_spend_cents` e `last_contact_at` em `clients` são mantidos automaticamente pelas operações de compra.
- **Sales** — listagem unificada (`GET /api/sales`) de todas as compras do account, com busca textual, filtros por cliente/data e paginação.
- **Dashboard** — KPIs agregados (`GET /api/dashboard/summary`): receita do mês, qtd de vendas, ticket médio, série de 12 meses, top 8 vendas recentes.
- **Products** — CRUD de produtos (`/api/products` + `/api/products/:id`), multi-tenant por `account_id`. SKU e barcode com índices únicos parciais (case-insensitive para SKU). Detalhes em [14-products.md](./14-products.md).
- **WhatsApp** — integração via microserviço Node (Baileys). Permite parear conta (QR), enviar mensagens autenticadas e **registrar compras automaticamente** quando o cliente envia `pedido <valor>` no WhatsApp. Comunicação Django↔Node via HMAC-SHA256 compartilhado. Detalhes em [13-whatsapp.md](./13-whatsapp.md).
- **Docs** — OpenAPI 3.0.3 + Swagger UI servidos pelo próprio Django. Existem **dois conjuntos coexistentes** de rotas (ver [redundância de docs](#redundancia-de-docs)).

**O que ainda NÃO existe**:

- DRF (schema é manual, não derivado de serializers)
- ORM/Models para o domínio (uso direto de `cursor`)
- Redis / cache / filas / workers
- 2FA / TOTP
- RBAC / sistema de permissões granular (toda autorização atual é "dono do recurso por `account_id`")
- Tabela de audit log (auditoria é via log estruturado com masking)
- E-mail transacional

## Estrutura do projeto

```
whatsapp/                           # microserviço Node 20 (Baileys)
├── index.js                        # Express + Baileys + Pino
├── auth_state/                     # SECRETO — credenciais da sessão WA (não commitado)
├── package.json
├── Dockerfile
└── .env / .env.example

backend/
├── manage.py                       # entrypoint; carrega .env e roda bootstrap em runserver
├── requirements.txt                # Django + psycopg
├── Dockerfile                      # python:3.12-slim, runserver 0.0.0.0:8000
├── sql/
│   ├── 00_extensions.sql           # pgcrypto, citext
│   ├── 10_accounts.sql             # accounts, refresh_tokens, login_throttles
│   ├── 20_accounts_functions.sql   # funções SQL (create_account, authenticate, cripto)
│   ├── 30_clients.sql              # clients, client_purchases + índices/constraints
│   └── 40_products.sql             # products + índices únicos parciais (sku, barcode)
└── nexa_backend/
    ├── settings.py                 # config Django + auth/security tunables
    ├── urls.py                     # rotas (auth, privacy, clients, purchases, sales, dashboard, docs, health)
    ├── views.py                    # handlers HTTP, JWT, validação, sales_view, dashboard_summary_view, openapi_schema_view, swagger_ui_view
    ├── openapi.py                  # spec OpenAPI alternativa + Swagger UI minimalista (montado em /api/docs/ e /api/schema/openapi.json)
    ├── middleware.py               # CSP, CORS, error handler, log masking
    ├── db_accounts.py              # camada de dados de auth
    ├── db_clients.py               # camada de dados de clients (CRUD + purchases)
    ├── db_products.py              # camada de dados de products (CRUD)
    ├── db_bootstrap.py             # idempotente: aplica SQLs na subida
    ├── env.py                      # loader minimalista de .env
    ├── asgi.py / wsgi.py
    └── __init__.py
```

## Bootstrap do banco

Em vez de `manage.py migrate` para o schema de domínio, usamos um bootstrap dedicado:

1. `manage.py runserver` carrega o `.env` (sem dependência externa).
2. No processo principal (`RUN_MAIN=true` ou `--noreload`), `manage.py` chama:
   - `call_command("migrate")` — tabelas internas do Django (`auth_user`, `sessions`, etc.)
   - `ensure_schema()` em `db_bootstrap.py` — aplica os SQLs em ordem, idempotentemente:
     1. `00_extensions.sql`
     2. `10_accounts.sql`
     3. `20_accounts_functions.sql`
     4. `30_clients.sql`
3. Os SQLs usam `CREATE TABLE IF NOT EXISTS` / `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` / `CREATE OR REPLACE FUNCTION` — seguros para rodar a cada boot.

> **Implicação**: alterações de schema vão em **novos `ALTER TABLE IF NOT EXISTS`** dentro do SQL apropriado, ou em um novo arquivo numerado adicionado à lista de `ensure_schema()`. Não usar `manage.py makemigrations` para essas tabelas.

## Fluxos principais

### Registro / Login / Refresh

Detalhes em [02-authentication.md](./02-authentication.md). Resumo:

```
register → cria account, grava consents, emite (access JWT, refresh cookie)
login    → autentica (bcrypt no DB), gera novo par
refresh  → rotaciona token (cookie httpOnly path=/api/auth)
logout   → revoga refresh + limpa cookie
me       → resolve account a partir do Bearer
```

### Request autenticado em rotas de domínio

```
Front → Authorization: Bearer <access>
View  → _account_id_from_bearer() valida JWT e retorna account_id
      → repository filtra todas as queries por account_id
      ← payload
```

Padrão usado em **todos** os endpoints de `clients` e `client_purchases`.

### Cliente + compras (resumo)

```
GET    /api/clients               → lista do account (com agregações de compras)
POST   /api/clients               → cria (validação: email, CPF/CNPJ, CEP, UF, tel BR)
GET    /api/clients/:id           → detalhe
PUT    /api/clients/:id           → atualização total
DELETE /api/clients/:id           → apaga (CASCADE em client_purchases)
GET    /api/clients/:id/purchases → lista compras
POST   /api/clients/:id/purchases → cria compra
DELETE /api/clients/:id/purchases/:pid → apaga compra
```

Detalhes em [11-clients.md](./11-clients.md).

## Diagrama

```
┌──────────────────────────────────┐
│ Front-end (React, Vite)          │
│ container: nexa-front-end:5173   │
│ rotas: /dashboard /clientes      │
│        /vendas /whatsapp         │
└────────────────┬─────────────────┘
                 │ HTTPS/JSON  (cookie nexa_refresh em /api/auth)
                 ▼
┌──────────────────────────────────┐         ┌──────────────────────────────────┐
│ Django (nexa_backend)            │  HMAC   │ Baileys (microserviço Node)      │
│ container: nexa-backend:8000     │◄───────►│ container: nexa-whatsapp:3001    │
│ Middlewares + JWT HS256          │  ↑↓     │ Express + @whiskeysockets/baileys│
│ db_accounts / db_clients         │ X-Nexa- │ Volume: nexa_whatsapp_auth →     │
│ + /api/whatsapp/{inbound,send,   │ Signa-  │   /app/auth_state (SECRETO)      │
│   status,qr}                     │ ture    │ Endpoints: /health /qr /send     │
└────────────────┬─────────────────┘         └────────────────┬─────────────────┘
                 │                                            │
                 ▼                                            ▼
┌──────────────────────────────────┐         ┌──────────────────────────────────┐
│ PostgreSQL 16                    │         │   API Oficial do WhatsApp        │
│ container: nexa-postgres         │         │   (servidores da Meta)           │
│ accounts, refresh_tokens,        │         └──────────────────────────────────┘
│ login_throttles,                 │
│ clients, client_purchases        │
│ pgcrypto: bcrypt, AES-256        │
│ citext: e-mails case-insensitive │
└──────────────────────────────────┘
```

## Redundância de docs

Hoje existem **dois conjuntos paralelos** de rotas para OpenAPI/Swagger em `urls.py`:

| Rota                          | Handler                  | Spec |
|-------------------------------|--------------------------|------|
| `GET /api/docs`               | `swagger_ui_view`        | rico, com CSP nonce, carrega de `/api/schema` |
| `GET /api/schema`             | `openapi_schema_view`    | OpenAPI 3.0.3 **completo**, gerado in-process em `views.py` |
| `GET /api/docs/`              | `swagger_ui`             | minimalista (Swagger UI sem CSP customizada) |
| `GET /api/schema/openapi.json`| `openapi_json`           | spec **parcial** (placeholder) em `nexa_backend/openapi.py` |

> Estado **intermediário**. A spec autoritativa hoje é a do `openapi_schema_view`. O par `openapi.py` + handlers minimalistas em `urls.py` foi adicionado em paralelo e cobre só alguns endpoints. **Recomendado**: consolidar em uma única source-of-truth — opções:
> 1. Migrar tudo para `openapi.py` (mais limpo, separa schema de view) e eliminar `openapi_schema_view`.
> 2. Eliminar `openapi.py` + os handlers `swagger_ui`/`openapi_json` e manter só a versão da view.
>
> Enquanto isso, ambos ficam acessíveis.

## Princípios em uso

1. **Segurança a fundo no banco.** Hash de senha e cripto AES rodam dentro do Postgres via `pgcrypto`, não na app. Reduz risco de logar/expor o material plain.
2. **Stateless no app, estado em DB.** Throttle, rotação e revogação de refresh vivem em tabelas — qualquer instância pode atender qualquer request.
3. **Multi-tenant por `account_id`.** Entidades de domínio carregam o id da conta dona e **todas** as queries filtram por ele. O `account_id` vem do JWT, nunca do payload.
4. **Validação defensiva.** `views.py` rejeita control chars, tamanhos absurdos, payloads não-dict, e Origin fora da allowlist.
5. **CSP estrita por padrão.** `script-src 'self'`, `frame-ancestors 'none'`, `default-src 'self'` (ver [09-security.md](./09-security.md)).
6. **Logs sem PII em texto puro.** `SensitiveDataFilter` mascara senhas, tokens, e parcialmente e-mails antes do `emit`.
7. **LGPD-first.** Versão de termos/privacidade gravada no perfil; deleção total via endpoint próprio; `ON DELETE CASCADE` propaga para clientes e compras.
8. **Resiliência básica.** DB indisponível devolve `503 service_unavailable`; front faz retry com backoff exponencial para 5xx e erros de rede.
