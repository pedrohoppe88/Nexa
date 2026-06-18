# 03 — Referência da API

## Visão geral

A API expõe contratos em **OpenAPI 3.0.3**:

- `GET /api/docs` — Swagger UI
- `GET /api/schema` — JSON do schema OpenAPI

### Autenticação

Rotas de domínio exigem:

- `Authorization: Bearer <accessToken>`

## Endpoints principais (implementados)

### Health
- `GET /api/health`

### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `GET /api/auth/me`

### Privacy / LGPD
- `GET /api/privacy/consents`
- `POST /api/privacy/consents`
- `POST /api/privacy/delete`

### Clientes (CRM)
- `GET /api/clients`
- `POST /api/clients`
- `GET /api/clients/<clientId>`
- `PUT /api/clients/<clientId>`
- `DELETE /api/clients/<clientId>`

### Compras de clientes
- `GET /api/clients/<clientId>/purchases`
- `POST /api/clients/<clientId>/purchases`
- `DELETE /api/clients/<clientId>/purchases/<purchaseId>`

### Produtos
- `GET /api/products`
- `POST /api/products`
- `GET /api/products/<productId>`
- `PUT /api/products/<productId>`
- `DELETE /api/products/<productId>`

### Vendas e Dashboard
- `GET /api/sales`
- `GET /api/dashboard/summary`

### Financeiro
- `GET /api/finance/categories`
- `POST /api/finance/categories`
- `DELETE /api/finance/categories/<categoryId>`
- `GET /api/finance/payment-methods`
- `POST /api/finance/payment-methods`
- `PUT /api/finance/payment-methods/<methodId>`
- `GET /api/finance/receivables`
- `POST /api/finance/receivables/<receivableId>/pay`
- `GET /api/finance/payables`
- `POST /api/finance/payables`
- `POST /api/finance/payables/<payableId>/pay`
- `GET /api/finance/transactions`
- `PUT /api/finance/transactions/<transactionId>`
- `DELETE /api/finance/transactions/<transactionId>`
- `GET /api/finance/summary`

### Estoque
- `POST /api/inventory/movements`
- `GET /api/inventory/movements`
- `GET /api/inventory/stock`
- `GET /api/inventory/loss-reasons`
- `POST /api/inventory/loss-reasons`
- `DELETE /api/inventory/loss-reasons/<reasonId>`
- `GET /api/inventory/products/<productId>/batches`

### Audit logs
- `GET /api/audit-logs` (super_admin)

### Admin (gestão de contas)
- `GET /api/admin/users` (super_admin)
- `POST /api/admin/users` (super_admin)
- `DELETE /api/admin/users/<targetId>` (super_admin)
- `PATCH /api/admin/users/<targetId>` (super_admin)

### WhatsApp
- `POST /api/whatsapp/inbound`
- `POST /api/whatsapp/send`
- `GET /api/whatsapp/status`
- `GET /api/whatsapp/qr`

### IA (proxy)
- `POST /api/ai/chat` (via proxy `api/ai/<path>`)


