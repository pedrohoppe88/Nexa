# 04 — Modelos de dados

## Visão geral

O domínio usa PostgreSQL com tabelas e funções criadas via SQL idempotente.

Arquivos de schema:

- `backend/sql/00_extensions.sql`
- `backend/sql/10_accounts.sql`
- `backend/sql/20_accounts_functions.sql`
- `backend/sql/30_clients.sql`
- `backend/sql/40_products.sql`
- `backend/sql/50_inventory.sql`

## Multi-tenancy

Quase todas as tabelas do domínio carregam **`account_id`** e são filtradas sempre por ele.

## Principais tabelas (alto nível)

### Auth / contas
- `accounts`
- `refresh_tokens`
- `login_throttles`

### Clientes
- `clients`
- `client_purchases`

### Produtos
- `products`

### Estoque
- `inventory_batches`
- `inventory_movements`
- `loss_reasons`
- (e demais tabelas auxiliares do domínio)

### Financeiro
- categorias, transações, métodos de pagamento, contas a pagar/receber

> Para detalhes de colunas/constraints/indices, consulte os SQLs em `backend/sql/`.


