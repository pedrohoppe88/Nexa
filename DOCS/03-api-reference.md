# 03 — Referência da API

> Base URL local: `http://127.0.0.1:8000`
> Base do front (com proxy do Vite): `http://localhost:5173` → as chamadas `/api/*` são proxiadas para `127.0.0.1:8000` (ver `front-end/vite.config.ts`).
>
> Formato: JSON. Erros seguem [05-errors.md](./05-errors.md).

## Convenções

- **Cookie de refresh**: `nexa_refresh`, `httpOnly`, `path=/api/auth`. Endpoints sob `/api/auth/*` consomem e/ou emitem esse cookie.
- **Origin check**: `/api/auth/*` exigem que `Origin` (se presente) esteja em `CORS_ALLOWED_ORIGINS`.
- **`fetch` no front**: usar `credentials: 'include'` para que o cookie viaje.
- **Header de auth**: rotas que aceitam Bearer esperam `Authorization: Bearer <accessToken>`.
- **Headers de resposta em auth/clients**: `Cache-Control: no-store`, `Pragma: no-cache`.
- Body de erro: `{ "error": "<code>" }`. Códigos completos em [05-errors.md](./05-errors.md).

---

## Health

### `GET /api/health`

```json
{ "ok": true }
```

---

## Docs interativa

### `GET /`

Redirecionamento `302` para `/api/docs`. Conveniência para quem abre o domínio da API no navegador.

### `GET /api/docs`

HTML do **Swagger UI 5** (carregado de `https://unpkg.com`). Renderiza o schema OpenAPI servido em `/api/schema`. Sem autenticação para acessar — é apenas documentação. As chamadas feitas a partir da UI (`Try it out`) usam `credentials: 'include'` e respeitam CORS.

> A página tem uma **CSP própria, mais permissiva que a global**, para liberar os assets do Swagger:
>
> - `script-src 'self' https://unpkg.com 'nonce-<random>'`
> - `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com`
> - `img-src 'self' data: blob: https://unpkg.com`
> - `connect-src 'self' https://unpkg.com <CORS_ALLOWED_ORIGINS...>`
>
> Detalhes em [09-security.md → CSP especial do Swagger UI](./09-security.md#csp-especial-do-swagger-ui).

### `GET /api/schema`

JSON com o **OpenAPI 3.0.3** completo da API. Cobre todos os endpoints listados aqui mais os schemas (`User`, `Client`, `Purchase`, `ErrorResponse`, etc.). Sem autenticação para acessar.

> Schema **escrito à mão** em `nexa_backend/views.py::openapi_schema_view`. **Toda mudança em endpoint ou payload precisa atualizar o schema também** — não é gerado de serializers.

### `GET /favicon.ico`

`204 No Content`. Existe só para silenciar requests automáticas do navegador no log do Django.

### Rotas alternativas de docs

Em paralelo às acima, `urls.py` monta um segundo conjunto que usa `nexa_backend/openapi.py`:

- `GET /api/docs/` (trailing slash) → Swagger UI minimalista (sem nonce/CSP customizada).
- `GET /api/schema/openapi.json` → spec **parcial** (placeholder, cobre apenas alguns endpoints).

> Ambos coexistem hoje. Para a referência **completa e atualizada** use `/api/docs` (sem barra). Detalhes em [01-overview.md → redundância de docs](./01-overview.md#redundancia-de-docs).

---

## Auth

### `POST /api/auth/register`

Cria uma conta (`account`).

**Request**
```json
{
  "email": "admin@nexa.com",
  "password": "Senha@Forte#2026!",
  "name": "Nome do Usuário",
  "company_name": "Nome da Empresa"
}
```

- Senha forte obrigatória (12+ chars, complexidade).
- `company_name`: cria a empresa vinculada à conta.

**Response — 201 Created**
```json
{
  "accessToken": "...",
  "refreshToken": "...",
  "account": { "id": 1, "email": "...", "name": "...", "companyName": "..." }
}
```

---

### `POST /api/auth/login`

Autentica e emite tokens.

**Request**
```json
{
  "email": "admin@nexa.com",
  "password": "..."
}
```

**Response — 200 OK** (cookie `nexa_refresh` setado; rotaciona se já existia)
```json
{
  "accessToken": "eyJ...",
  "user": { "id": 42, "email": "ana@empresa.com", "name": "Ana Silva", "company": "Nexa Tech Ltda." }
}
```

**Erros**
| HTTP | code                  | Notas |
|------|-----------------------|-------|
| 400  | `invalid_payload`     | email/senha malformados |
| 401  | `invalid_credentials` | usuário/senha errados |
| 403  | `forbidden`           | `Origin` não permitido |
| 405  | `method_not_allowed`  | |
| 429  | `too_many_attempts`   | acompanha `retryAfterSeconds` no corpo |

Exemplo de 429:
```json
{ "error": "too_many_attempts", "retryAfterSeconds": 837 }
```

---

### `POST /api/auth/refresh`

Não tem body. Lê o cookie `nexa_refresh`.

**Response — 200 OK** (cookie rotacionado)
```json
{
  "accessToken": "eyJ...",
  "user": { "id": 42, "email": "ana@empresa.com", "name": "Ana Silva", "company": "Nexa Tech Ltda." }
}
```

**Erros**
| HTTP | code                 | Notas |
|------|----------------------|-------|
| 401  | `unauthorized`       | cookie ausente, malformado, revogado ou expirado — cookie é limpo |
| 403  | `forbidden`          | `Origin` não permitido |
| 405  | `method_not_allowed` | |

> **Front faz retry**: `AuthContext` repete `/api/auth/refresh` até 2× com backoff exponencial se vier `503` / network error.

---

### `POST /api/auth/logout`

**Request**: vazio.

**Response — 200 OK** (cookie limpo; sempre ok mesmo se não havia sessão)
```json
{ "ok": true }
```

**Erros**: `403 forbidden`, `405 method_not_allowed`.

---

### `GET /api/auth/me`

**Headers**: `Authorization: Bearer <accessToken>`

**Response — 200 OK**
```json
{
  "user": { "id": 42, "email": "ana@empresa.com", "name": "Ana Silva", "company": "Nexa Tech Ltda." }
}
```

> O campo `company` só aparece se a conta tem valor. Quando `DATA_ENCRYPTION_KEY` está setado, vem descriptografado de `company_enc`.

**Erros**: `401 unauthorized`.

---

## Privacidade / LGPD

### `GET /api/privacy/consents`

**Headers**: `Authorization: Bearer <accessToken>`

**Response — 200 OK**
```json
{
  "consents": {
    "termsVersion": "2026-05-25",
    "termsAcceptedAt": "2026-05-25T13:22:10.500000+00:00",
    "privacyVersion": "2026-05-25",
    "privacyAcceptedAt": "2026-05-25T13:22:10.500000+00:00",
    "marketingOptIn": false,
    "marketingOptInAt": null
  }
}
```

### `POST /api/privacy/consents`

Atualiza consentimentos. Cada campo é opcional; só os campos enviados são gravados.

**Request**
```json
{
  "termsAccepted": true,
  "privacyAccepted": true,
  "marketingOptIn": true
}
```

**Response — 200 OK**: mesmo shape do `GET`.

**Erros**: `400 invalid_payload`, `401 unauthorized`, `405 method_not_allowed`.

### `POST /api/privacy/delete`

Apaga a conta. **Exige confirmação por senha** no body.

**Headers**: `Authorization: Bearer <accessToken>`

**Request**
```json
{ "password": "S3nh@MuitoForte!2026" }
```

**Comportamento server-side** (`db_accounts.delete_account`):
- Apaga `refresh_tokens` da conta.
- Apaga a linha em `accounts`.
- `ON DELETE CASCADE` propaga para `clients` e `client_purchases`.
- Limpa `login_throttles` para o e-mail.
- Cookie `nexa_refresh` é limpo na resposta.

**Response — 200 OK**
```json
{ "ok": true }
```

**Erros**:
| HTTP | code                  | Notas |
|------|-----------------------|-------|
| 400  | `invalid_payload`     | senha ausente/malformada |
| 401  | `unauthorized`        | token inválido |
| 401  | `invalid_credentials` | senha não confere |
| 405  | `method_not_allowed`  | |

---

## Administrativo (Exclusivo Super Admin)

### `GET /api/audit-logs`

Retorna os logs de auditoria persistidos no banco.

**Headers**: `Authorization: Bearer <accessToken>` (Requer papel `super_admin`)

**Query Params**:
- `limit`: Quantidade de logs (default 100, max 500).

**Response — 200 OK**
```json
{
  "logs": [
    {
      "id": 123,
      "event_type": "security_alert",
      "level": "WARNING",
      "message": "Login failed: admin@nexa.com",
      "method": "POST",
      "path": "/api/auth/login",
      "status_code": 401,
      "ip_address": "172.19.0.1",
      "user_agent": "Mozilla/5.0...",
      "latency_ms": 45.2,
      "metadata": { "email": "admin@nexa.com" },
      "created_at": "2026-06-06T05:50:00Z"
    }
  ]
}
```

---

### `GET /api/admin/users`

Lista todos os usuários cadastrados no sistema.

**Headers**: `Authorization: Bearer <accessToken>` (Requer papel `super_admin`)

**Response — 200 OK**
```json
{
  "users": [
    {
      "id": 1,
      "email": "admin@nexa.com",
      "name": "Admin",
      "company": "Nexa Tech",
      "role": "super_admin",
      "is_active": true,
      "created_at": "2026-06-01T10:00:00Z"
    }
  ]
}
```

---

### `PATCH /api/admin/users/<id>`

Atualiza o papel (`role`) de um usuário.

**Headers**: `Authorization: Bearer <accessToken>` (Requer papel `super_admin`)

**Request**
```json
{ "role": "super_admin" }
```

**Response — 200 OK**
```json
{ "ok": true }
```

---

### `DELETE /api/admin/users/<id>`

Exclui uma conta permanentemente. Não é possível excluir a própria conta.

**Headers**: `Authorization: Bearer <accessToken>` (Requer papel `super_admin`)

**Response — 200 OK**
```json
{ "ok": true }
```

---

## Clients

> Todas as rotas exigem `Authorization: Bearer <accessToken>`. `account_id` vem **do token**, nunca do payload.
> Detalhes do módulo, payloads e validações específicas em [11-clients.md](./11-clients.md).

### `GET /api/clients`

Lista os clientes da conta autenticada, ordenados por `name` ASC.

**Response — 200 OK**
```json
{
  "clients": [
    {
      "id": 1,
      "name": "João Silva",
      "email": "joao@example.com",
      "phone": "(11) 99999-9999",
      "cpfCnpj": "123.456.789-09",
      "clientType": "Pessoa física",
      "birthDate": "1990-05-20",
      "city": "São Paulo",
      "state": "SP",
      "cep": "01310100",
      "addressStreet": "Av. Paulista",
      "addressNumber": "1000",
      "addressComplement": "Apto 12",
      "addressNeighborhood": "Bela Vista",
      "address": "Av. Paulista, 1000, Apto 12 - Bela Vista - São Paulo/SP - CEP 01310100",
      "social": "@joao.silva",
      "preferences": { "text": "Prefere contato por WhatsApp." },
      "company": null,
      "status": "ativo",
      "lastContactAt": "2026-05-20T12:00:00+00:00",
      "totalSpendCents": 0,
      "purchasesCount": 3,
      "avgTicketCents": 8500,
      "recurrenceDays": 14,
      "lastPurchaseAt": "2026-05-15T18:30:00+00:00"
    }
  ]
}
```

**Erros**: `401 unauthorized`, `503 service_unavailable`.

---

### `POST /api/clients`

Cria um cliente. Validação completa em [11-clients.md](./11-clients.md).

**Request** (campos esperados — normalizados pelo servidor):
```json
{
  "name": "João Silva",
  "email": "joao@example.com",
  "phone": "11999999999",
  "cpfCnpj": "12345678909",
  "clientType": "Pessoa física",
  "birthDate": "1990-05-20",
  "city": "São Paulo",
  "state": "SP",
  "cep": "01310100",
  "addressStreet": "Av. Paulista",
  "addressNumber": "1000",
  "addressComplement": "Apto 12",
  "addressNeighborhood": "Bela Vista",
  "social": "@joao.silva",
  "preferences": { "text": "Prefere contato por WhatsApp." },
  "status": "ativo"
}
```

- `clientType ∈ {"Pessoa física", "Restaurante", "Mercado", "Empório", "Distribuidor"}`
- `Pessoa física` → exige `cpfCnpj` com **11 dígitos** + `birthDate` (ISO, ≤ hoje).
- Demais tipos → exigem `cpfCnpj` com **14 dígitos** (`birthDate` é ignorado).
- `state` é normalizado para UF maiúscula (`SP`, `RJ`, ...).
- `cep` é normalizado para 8 dígitos (sem máscara).
- `preferences` pode vir como objeto JSON. Se omitido, o backend também aceita `preferencesText` (string) — vira `{ "text": "..." }`.

**Response — 201 Created**
```json
{ "client": { ... mesmo shape do GET ... } }
```

**Erros**
| HTTP | code               | Notas |
|------|--------------------|-------|
| 400  | `invalid_payload`  | campo inválido (CEP, UF, CPF/CNPJ etc.) |
| 401  | `unauthorized`     | |
| 405  | `method_not_allowed` | |
| 409  | `email_exists`     | já existe cliente com esse email na conta (uniq `(account_id, email)`) |
| 409  | `cpf_cnpj_exists`  | já existe cliente com esse CPF/CNPJ na conta |
| 503  | `service_unavailable` | DB indisponível |

---

### `GET /api/clients/:id`

**Response — 200 OK**: `{ "client": { ... } }`
**Erros**: `401`, `404 not_found`, `503`.

---

### `PUT /api/clients/:id`

Substituição completa do cliente. Mesmo payload do `POST`.

**Response — 200 OK**: `{ "client": { ... } }`
**Erros**: `400 invalid_payload`, `401`, `404 not_found`, `409 email_exists`, `409 cpf_cnpj_exists`, `503`.

> Não há `PATCH` parcial hoje.

---

### `DELETE /api/clients/:id`

Apaga o cliente. `ON DELETE CASCADE` apaga também `client_purchases`.

**Response — 200 OK**: `{ "ok": true }`
**Erros**: `401`, `404 not_found`, `503`.

---

## Client Purchases

### `GET /api/clients/:id/purchases`

Lista as compras do cliente (ordenadas por `purchasedAt DESC, id DESC`).

**Response — 200 OK**
```json
{
  "purchases": [
    { "id": 12, "purchasedAt": "2026-05-15T18:30:00+00:00", "amountCents": 8500, "notes": "Pedido balcão" }
  ]
}
```

**Erros**: `401`, `404 not_found` (cliente inexistente), `503`.

---

### `POST /api/clients/:id/purchases`

Registra uma compra.

**Request**
```json
{
  "purchasedAt": "2026-05-15T18:30:00Z",
  "amountCents": 8500,
  "notes": "Pedido balcão"
}
```

- `purchasedAt`: opcional (string ≤ 40 chars). Se omitido, usa `now()`.
- `amountCents`: inteiro `>= 0`, `<= 10_000_000_000`.
- `notes`: opcional, ≤ 500 chars, sem control chars.

**Response — 201 Created**
```json
{ "purchase": { "id": 12, "purchasedAt": "2026-05-15T18:30:00+00:00", "amountCents": 8500, "notes": "Pedido balcão" } }
```

**Erros**: `400 invalid_payload`, `401`, `404 not_found`, `503`.

---

### `DELETE /api/clients/:id/purchases/:purchaseId`

**Response — 200 OK**: `{ "ok": true }`
**Erros**: `401`, `404 not_found`, `503`.

> **Side effects** ao criar/apagar compra (em `db_clients.py`): a coluna `clients.total_spend_cents` é incrementada/decrementada (clamp em `0`) e `clients.last_contact_at` é recalculada. Detalhes em [12-sales-dashboard.md](./12-sales-dashboard.md#consistencia-de-totais-em-clients).

---

## Products

> Detalhes do módulo em [14-products.md](./14-products.md). Todas as rotas exigem `Authorization: Bearer <accessToken>`; multi-tenant por `account_id` extraído do JWT.

### `GET /api/products`

Lista produtos da conta autenticada, ordenados por `lower(name) ASC, id ASC`.

**Response — 200 OK**
```json
{
  "products": [
    {
      "id": 7,
      "name": "Vinho Tinto Reserva 750ml",
      "sku": "VR-750-01",
      "barcode": "7891234567890",
      "description": "Vinho tinto fino, safra 2022.",
      "category": "Bebidas",
      "unit": "un",
      "priceCents": 8990,
      "costCents": 4500,
      "marginCents": 4490,
      "marginPercentage": 49.94,
      "stockQuantity": 24.0,
      "stockMin": 6.0,
      "status": "ativo",
      "promotionalPriceCents": 7990,
      "weightGrams": 1200,
      "variations": {},
      "lotNumber": "LOT123",
      "expirationDate": "2027-05-28",
      "origin": "Nacional",
      "technicalSpec": "Uvas Cabernet Sauvignon...",
      "images": [],
      "isKit": false,
      "createdAt": "2026-05-28T10:30:00+00:00",
      "updatedAt": "2026-05-28T10:30:00+00:00"
    }
  ]
}
```

**Erros**: `401 unauthorized`, `503 service_unavailable`.

---

### `POST /api/products`

Cria um produto.

**Request**
```json
{
  "name": "Vinho Tinto Reserva 750ml",
  "sku": "VR-750-01",
  "barcode": "7891234567890",
  "description": "Vinho tinto fino, safra 2022.",
  "category": "Bebidas",
  "unit": "un",
  "priceCents": 8990,
  "costCents": 4500,
  "stockQuantity": 24,
  "stockMin": 6,
  "status": "ativo",
  "promotionalPriceCents": 7990,
  "weightGrams": 1200,
  "lotNumber": "LOT123",
  "expirationDate": "2027-05-28",
  "origin": "Nacional",
  "technicalSpec": "Uvas Cabernet Sauvignon...",
  "isKit": false
}
```

**Regras de validação** (server-side):
- `name`: 2–160 chars, sem control chars.
- `sku`: opcional, ≤ 60 chars, regex `^[A-Za-z0-9._\-]+$`. UNIQUE por conta (case-insensitive).
- `barcode`: opcional, **somente dígitos**, 6–32 caracteres. UNIQUE por conta.
- `description`: opcional, ≤ 2000 chars.
- `category`: opcional, ≤ 80 chars.
- `unit`: obrigatório, ∈ `{un, kg, g, l, ml, cx, pct, fd, dz, m, cm}`.
- `priceCents`, `costCents`: inteiros `[0, 10_000_000_000]`.
- `promotionalPriceCents`: opcional, **não pode ser maior** que `priceCents` (RN-014).
- `stockQuantity`, `stockMin`: number ou string com vírgula/ponto; `[0, 999999999.999]`; arredondado para 3 casas decimais.
- `status`: ∈ `{ativo, inativo}`.
- `marginCents` e `marginPercentage`: calculados automaticamente pelo servidor (RN-015).

**Response — 201 Created**
```json
{ "product": { ... mesmo shape do GET ... } }
```

**Erros**
| HTTP | code               | Notas |
|------|--------------------|-------|
| 400  | `invalid_payload`  | qualquer validação falhar |
| 401  | `unauthorized`     | |
| 405  | `method_not_allowed` | |
| 409  | `sku_exists`       | conflito no índice `products_account_sku_uidx` |
| 409  | `barcode_exists`   | conflito no índice `products_account_barcode_uidx` |
| 503  | `service_unavailable` | |

---

### `GET /api/products/:id`

**Response — 200 OK**: `{ "product": { ... } }`
**Erros**: `401`, `404 not_found`, `503`.

---

### `PUT /api/products/:id`

Substituição completa. Mesmo payload do `POST` (sem `PATCH` parcial).

**Response — 200 OK**: `{ "product": { ... } }`
**Erros**: `400 invalid_payload`, `401`, `404 not_found`, `409 sku_exists`, `409 barcode_exists`, `503`.

---

### `DELETE /api/products/:id`

**Response — 200 OK**: `{ "ok": true }`
**Erros**: `401`, `404 not_found`, `503`.

> **Atenção**: hoje não há proteção contra apagar produto que esteja referenciado em alguma futura `sale_items`. Quando essa relação existir, considerar bloquear delete ou usar soft delete.

---

## Inventory

> Detalhes do módulo em [15-inventory.md](./15-inventory.md). Todas as rotas exigem `Authorization: Bearer <accessToken>`; multi-tenant por `account_id` extraído do JWT.

### `POST /api/inventory/movements`

Registra movimentação de estoque (entrada, saída, perda, ajuste, devolução). Detalhes de payload e regras de negócio em [15-inventory.md](./15-inventory.md#post-apiinventorymovements).

**Response — 201 Created**: `{ "ok": true }`
**Erros**: `400`, `401`.

### `GET /api/inventory/movements`

Lista movimentações. Filtros opcionais: `?type=entrada&productId=7`.

### `GET /api/inventory/stock`

Resumo de estoque consolidado por produto. Filtro: `?includeInactive=false`.

### `POST /api/inventory/loss-reasons`

Cria motivo de perda customizado. Body: `{ "name": "Oxidou", "description": "..." }`.

### `GET /api/inventory/loss-reasons`

Lista motivos de perda. Filtro: `?onlyActive=true`.

### `DELETE /api/inventory/loss-reasons/:id`

Remove motivo de perda.

### `GET /api/inventory/products/:productId/batches`

Lista lotes do produto em ordem FEFO (validade mais próxima primeiro).

---

## Sales

### `GET /api/sales`

Lista **todas** as vendas (compras) da conta autenticada, com join em `clients`. Ordenado por `purchasedAt DESC, id DESC`.

**Headers**: `Authorization: Bearer <accessToken>`

**Query string** (todos opcionais):

| Param      | Tipo    | Default | Notas |
|------------|---------|---------|-------|
| `q`        | string  | —       | ≤ 120 chars. ILIKE contra `clients.name`, `clients.email` e `client_purchases.notes` |
| `clientId` | int     | —       | filtra por cliente; precisa ser inteiro positivo |
| `from`     | string  | —       | ISO 8601 com timezone (`2026-05-01T00:00:00Z`), ≤ 40 chars |
| `to`       | string  | —       | idem |
| `limit`    | int     | `200`   | clamp `[1, 500]` |
| `offset`   | int     | `0`     | clamp `>= 0` |

**Response — 200 OK**
```json
{
  "sales": [
    {
      "id": 17,
      "clientId": 3,
      "clientName": "João Silva",
      "clientEmail": "joao@example.com",
      "purchasedAt": "2026-05-15T18:30:00+00:00",
      "amountCents": 8500,
      "notes": "Pedido balcão"
    }
  ]
}
```

**Erros**: `400 invalid_payload`, `401 unauthorized`, `405 method_not_allowed`, `503 service_unavailable`.

> A busca textual usa `ILIKE '%<q>%'` — sem índice cobrindo (Postgres FTS está fora de escopo hoje). Volumes grandes vão escalar com `pg_trgm` futuramente.

---

## Dashboard

### `GET /api/dashboard/summary`

KPIs consolidados para a tela inicial do front (rota `/dashboard`).

**Headers**: `Authorization: Bearer <accessToken>`

**Response — 200 OK**
```json
{
  "summary": {
    "clientsTotal": 42,
    "revenueMonthCents": 128500,
    "salesMonthCount": 17,
    "avgTicketMonthCents": 7559,
    "series": [
      { "month": "2025-06", "revenueCents": 92000 },
      { "month": "2025-07", "revenueCents": 105000 },
      "...11 itens (12 meses no total, mais antigo → mais recente)",
      { "month": "2026-05", "revenueCents": 128500 }
    ],
    "recentSales": [
      {
        "id": 17,
        "clientId": 3,
        "clientName": "João Silva",
        "purchasedAt": "2026-05-15T18:30:00+00:00",
        "amountCents": 8500,
        "notes": "Pedido balcão"
      }
    ]
  }
}
```

**Definições**:
- `revenueMonthCents`, `salesMonthCount`, `avgTicketMonthCents`: agregação sobre `client_purchases` do **mês corrente** (`>= date_trunc('month', now())`).
- `series`: 12 buckets mensais (`generate_series(date_trunc('month', now()) - 11 meses, ..., 1 mês)`), com `revenueCents` zero quando não há vendas.
- `recentSales`: até **8** vendas mais recentes (todos os meses), com join em `clients`.
- `clientsTotal`: total de clientes da conta.

**Erros**: `401 unauthorized`, `405 method_not_allowed`, `503 service_unavailable`.

> Detalhes da implementação SQL em [12-sales-dashboard.md](./12-sales-dashboard.md).

---

## WhatsApp

> Endpoints expostos pelo Django (`/api/whatsapp/*`).
> Mecânica completa em [13-whatsapp.md](./13-whatsapp.md), incluindo o microserviço Node interno.
> **Todos** retornam `503 service_unavailable` se `WHATSAPP_SHARED_SECRET` não estiver setado em `settings`.

### `POST /api/whatsapp/inbound`

Webhook **chamado pelo microserviço Baileys** quando uma mensagem WhatsApp chega de fora.
**Não tem auth Bearer** — autenticação é via HMAC-SHA256 no header `X-Nexa-Signature` (HMAC do body cru, chave = `WHATSAPP_SHARED_SECRET`).

**Request**
```json
{
  "from": "5511999999999",
  "text": "pedido 120,50",
  "messageId": "ABC123...",
  "timestamp": 1748390400
}
```

**Comportamento**:
1. Verifica HMAC com `hmac.compare_digest` (timing-safe).
2. Procura cliente em `clients` da `WHATSAPP_DEFAULT_ACCOUNT_ID` cujo `phone` (só dígitos) bata com `from`.
3. Se **não encontrar**: retorna `replyText` pedindo cadastro.
4. Se **encontrar** + texto matchar regex `(?i)\b(pedido|comprar|compra)\s+(\d+(?:[.,]\d{1,2})?)\b`:
   - Cria `client_purchase` com `notes = "WhatsApp: <texto>"` (truncado em 500 chars).
   - `total_spend_cents` e `last_contact_at` do cliente são atualizados automaticamente (ver [12-sales-dashboard.md](./12-sales-dashboard.md#consistencia-de-totais-em-clients)).
   - Retorna `replyText` confirmando + `purchaseId`.
5. Caso contrário: retorna `replyText` com instrução de uso.

**Response — 200 OK** (sempre que autenticação e payload são válidos)
```json
{ "replyText": "Pedido registrado, João.\nValor: R$ 120,50\nCódigo: #17", "purchaseId": 17 }
```

> O microserviço usa `replyText` para enviar de volta no WhatsApp.

**Erros**:
| HTTP | code                | Notas |
|------|---------------------|-------|
| 400  | `invalid_payload`   | `from` vazio/grande/control; `text` > 4000 ou control |
| 401  | `unauthorized`      | HMAC ausente ou não bate |
| 405  | `method_not_allowed`| |
| 503  | `service_unavailable` | `WHATSAPP_SHARED_SECRET` não configurado |

> **Pendência crítica**: hoje sempre usa `WHATSAPP_DEFAULT_ACCOUNT_ID`. Multi-tenant fica quebrado para WhatsApp até implementar mapeamento por número de telefone do bot → account.

---

### `POST /api/whatsapp/send`

Envia uma mensagem WhatsApp através do microserviço Baileys. Requer Bearer.

**Headers**: `Authorization: Bearer <accessToken>`

**Request**
```json
{ "to": "5511999999999", "text": "Olá! Seu pedido está pronto." }
```

- `to`: ≤ 64 chars; só os dígitos importam, comprimento de **8 a 15 dígitos**.
- `text`: 1–2000 chars; sem control chars.

**Fluxo no backend**:
1. Bearer valida → `account_id` extraído.
2. Faz `GET /health` no microserviço — se inalcançável → `502 whatsapp_service_unreachable`; se `state != "open"` → `503 not_connected`.
3. `POST /send` no microserviço com HMAC.
4. Mapeia erros do microserviço para códigos HTTP semânticos.

**Response — 200 OK**
```json
{ "ok": true, "delivery": "sent", "messageId": "ABC...", "ack": 2 }
```

- `delivery`: `"sent"` (ack ≥ 2, foi entregue ao servidor) ou `"queued"` (sem ack em 4s).
- `ack`: 0/1/2/3/4 (status numérico do Baileys: 0=erro, 1=pendente, 2=server-ack, 3=delivery-ack, 4=read).
- Campos opcionais — só aparecem se o microserviço devolver.

**Erros**:
| HTTP | code                            | Notas |
|------|----------------------------------|-------|
| 400  | `invalid_payload`               | `to` / `text` fora dos limites |
| 400  | `not_on_whatsapp`               | Número não tem WhatsApp |
| 401  | `unauthorized`                  | Bearer ausente |
| 405  | `method_not_allowed`            | |
| 502  | `whatsapp_service_unreachable`  | `/health` do Baileys não respondeu |
| 502  | `whatsapp_gateway_unauthorized` | HMAC rejeitado pelo Baileys (segredos divergentes) |
| 502  | `bad_gateway`                   | Outro erro upstream |
| 503  | `not_connected`                 | Sessão WhatsApp não está pareada (`state != "open"`) |
| 503  | `service_unavailable`           | `WHATSAPP_SHARED_SECRET` não configurado |

---

### `GET /api/whatsapp/status`

Proxy autenticado para `/health` do microserviço.

**Headers**: `Authorization: Bearer <accessToken>`

**Response — 200 OK**
```json
{ "ok": true, "state": "open" }
```

Possíveis valores de `state`: `"starting"`, `"connecting"`, `"open"`, `"close"`.

**Erros**: `401`, `405`, `502 bad_gateway`, `503 service_unavailable`.

---

### `GET /api/whatsapp/qr`

Proxy autenticado para `/qr` do microserviço. Retorna a string de QR para parear uma nova sessão. Front-end renderiza como QR code.

**Headers**: `Authorization: Bearer <accessToken>`

**Response — 200 OK**
```json
{ "qr": "2@AbCdEf..." }
```

- `qr` é `null` (e o campo é omitido) quando já há sessão pareada.
- QR muda a cada poucos segundos — o front faz polling.

**Erros**: `401`, `405`, `502 bad_gateway`, `503 service_unavailable`.

---

## CORS / Preflight

`OPTIONS` em qualquer rota responde **204** quando `Origin` está em `CORS_ALLOWED_ORIGINS`. Headers incluídos pela `CorsMiddleware`:

- `Access-Control-Allow-Origin: <origin>`
- `Access-Control-Allow-Credentials: true`
- `Access-Control-Allow-Methods: GET,POST,PUT,PATCH,DELETE,OPTIONS`
- `Access-Control-Allow-Headers: Content-Type, Authorization`
- `Vary: Origin`
