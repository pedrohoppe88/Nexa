# 04 — Modelos de dados

> Banco: **PostgreSQL 16**.
> Schema vive em SQL (`backend/sql/`), aplicado de forma idempotente por `db_bootstrap.ensure_schema()` em cada boot do `runserver`.
> **Não usar `makemigrations`** para estas tabelas.

## Extensões obrigatórias

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
```

- `pgcrypto`: `crypt`/`gen_salt` (bcrypt) + `pgp_sym_encrypt`/`pgp_sym_decrypt` (AES-256).
- `citext`: tipo case-insensitive para `email` (UNIQUE sem precisar de `lower(email)`).

---

## ER simplificado

```
   accounts ───< refresh_tokens
       │
       ├──< clients ───< client_purchases
       │
       ├──< products ───< product_batches ───< inventory_movements
       │        │
       │        ├──< inventory_alerts
       │        │
       │        └──< inventory_movements (sem lote)
       │
       ├──< inventory_loss_reasons
       │
       └─ (identifier=email) ─── login_throttles
```

> **Multi-tenant por `account_id`** em `clients` e `client_purchases`.
> Toda query da aplicação adiciona `where account_id = %s`.
> `ON DELETE CASCADE` em `accounts` apaga tudo em cadeia.

---

## Tabela `public.accounts`

| Coluna                | Tipo                | Notas |
|-----------------------|---------------------|-------|
| `id`                  | `bigserial PK`      | |
| `email`               | `citext NOT NULL UNIQUE` | case-insensitive |
| `name`                | `text NOT NULL`     | |
| `company`             | `text`              | preenchido apenas quando **não** há `DATA_ENCRYPTION_KEY` |
| `company_enc`         | `bytea`             | quando há `DATA_ENCRYPTION_KEY`, armazena `pgp_sym_encrypt(company, key)` |
| `password_hash`       | `text NOT NULL`     | bcrypt cost 12 (gerado por `gen_salt('bf', 12)`) |
| `is_active`           | `boolean NOT NULL DEFAULT true` | |
| `created_at`          | `timestamptz NOT NULL DEFAULT now()` | |
| `last_login_at`       | `timestamptz`       | atualizado em `authenticate()` |
| `terms_version`       | `text`              | snapshot da `TERMS_VERSION` no momento do aceite |
| `terms_accepted_at`   | `timestamptz`       | |
| `privacy_version`     | `text`              | snapshot da `PRIVACY_POLICY_VERSION` |
| `privacy_accepted_at` | `timestamptz`       | |
| `marketing_opt_in`    | `boolean NOT NULL DEFAULT false` | |
| `marketing_opt_in_at` | `timestamptz`       | timestamp da última mudança |

DDL completo em `sql/10_accounts.sql`.

---

## Tabela `public.refresh_tokens`

| Coluna             | Tipo            | Notas |
|--------------------|-----------------|-------|
| `id`               | `bigserial PK`  | |
| `account_id`       | `bigint NOT NULL REFERENCES accounts(id) ON DELETE CASCADE` | |
| `token_hash`       | `text NOT NULL UNIQUE` | sha256(hex) do token opaco |
| `created_at`       | `timestamptz NOT NULL DEFAULT now()` | |
| `expires_at`       | `timestamptz NOT NULL` | |
| `revoked_at`       | `timestamptz`   | preenchido em logout / rotate / delete |
| `replaced_by_hash` | `text`          | sha256 do token que substituiu este (cadeia de rotação) |

Índice: `refresh_tokens_account_id_idx (account_id)`.

---

## Tabela `public.login_throttles`

| Coluna            | Tipo                       | Notas |
|-------------------|----------------------------|-------|
| `identifier`      | `citext PK`                | atualmente o e-mail |
| `failed_count`    | `integer NOT NULL DEFAULT 0` | |
| `locked_until`    | `timestamptz`              | quando `> now()` → conta em lockout |
| `first_failed_at` | `timestamptz`              | |
| `last_failed_at`  | `timestamptz`              | |
| `updated_at`      | `timestamptz NOT NULL DEFAULT now()` | |

Índice: `login_throttles_locked_until_idx (locked_until)`.

---

## Tabela `public.clients`

Cadastro de clientes do usuário. Cada `account_id` tem seu próprio conjunto isolado.

| Coluna                  | Tipo                                            | Notas |
|-------------------------|-------------------------------------------------|-------|
| `id`                    | `bigserial PK`                                  | |
| `account_id`            | `bigint NOT NULL REFERENCES accounts(id) ON DELETE CASCADE` | dono |
| `name`                  | `text NOT NULL`                                 | normalizado para Title Case na app |
| `email`                 | `citext NOT NULL`                               | UNIQUE **por conta** |
| `phone`                 | `text`                                          | normalizado para `(DDD) NNNNN-NNNN` |
| `cpf_cnpj`              | `text`                                          | só dígitos (11 ou 14); UNIQUE por conta |
| `client_type`           | `text`                                          | CHECK na lista enumerada |
| `birth_date`            | `date`                                          | só para `Pessoa física` |
| `city`                  | `text`                                          | |
| `state`                 | `text`                                          | UF 2 chars maiúsculas |
| `cep`                   | `text`                                          | 8 dígitos, sem máscara |
| `address_street`        | `text`                                          | |
| `address_number`        | `text`                                          | |
| `address_complement`    | `text`                                          | opcional |
| `address_neighborhood`  | `text`                                          | |
| `address`               | `text`                                          | string montada `"<rua>, <n> [, <comp>] - <bairro> - <cidade>/<UF> - CEP <cep>"` |
| `social`                | `text`                                          | handle de rede social |
| `preferences`           | `jsonb NOT NULL DEFAULT '{}'::jsonb`            | objeto livre; front usa `{ "text": "..." }` |
| `company`               | `text`                                          | reservado; hoje sempre `NULL` (auto-preenchido pela view como `None`) |
| `status`                | `text NOT NULL DEFAULT 'ativo'`                 | CHECK ∈ `{'ativo','inativo'}` |
| `last_contact_at`       | `timestamptz NOT NULL DEFAULT now()`            | mantida automaticamente: `add_client_purchase` faz `greatest(last_contact_at, purchased_at)`; `delete_client_purchase` recalcula via `max(purchased_at)` ou cai em `now()` se não houver mais compras |
| `total_spend_cents`     | `bigint NOT NULL DEFAULT 0`                     | CHECK ≥ 0; mantida automaticamente em `add_client_purchase` (`+= amount_cents`) e `delete_client_purchase` (`greatest(total - amount, 0)`) |
| `created_at`            | `timestamptz NOT NULL DEFAULT now()`            | |
| `updated_at`            | `timestamptz NOT NULL DEFAULT now()`            | atualizado em `update_client` |

**Constraints CHECK:**

```sql
CONSTRAINT clients_status_check
  CHECK (status IN ('ativo', 'inativo')),
CONSTRAINT clients_total_spend_check
  CHECK (total_spend_cents >= 0),
CONSTRAINT clients_cpf_cnpj_len_check
  CHECK (cpf_cnpj is null or char_length(cpf_cnpj) in (11, 14)),
CONSTRAINT clients_cep_len_check
  CHECK (cep is null or char_length(cep) = 8),
CONSTRAINT clients_type_check
  CHECK (
    client_type is null
    or client_type in ('Pessoa física', 'Restaurante', 'Mercado', 'Empório', 'Distribuidor')
  )
```

**Índices:**

```sql
CREATE UNIQUE INDEX clients_account_email_uidx     ON public.clients(account_id, email);
CREATE UNIQUE INDEX clients_account_cpf_cnpj_uidx  ON public.clients(account_id, cpf_cnpj);
CREATE        INDEX clients_account_id_idx         ON public.clients(account_id);
CREATE        INDEX clients_account_name_idx       ON public.clients(account_id, name);
```

> **`email` e `cpf_cnpj` são únicos por conta**, não globalmente. Duas contas diferentes podem ter o mesmo cliente cadastrado.

---

## Tabela `public.client_purchases`

| Coluna          | Tipo                                      | Notas |
|-----------------|-------------------------------------------|-------|
| `id`            | `bigserial PK`                            | |
| `account_id`    | `bigint NOT NULL REFERENCES accounts(id) ON DELETE CASCADE` | replicado para acelerar filtro multi-tenant |
| `client_id`     | `bigint NOT NULL REFERENCES clients(id) ON DELETE CASCADE`  | |
| `purchased_at`  | `timestamptz NOT NULL DEFAULT now()`      | |
| `amount_cents`  | `bigint NOT NULL`                         | CHECK ≥ 0 |
| `notes`         | `text`                                    | ≤ 500 chars (na app) |
| `created_at`    | `timestamptz NOT NULL DEFAULT now()`      | |

**Constraint:**

```sql
CONSTRAINT client_purchases_amount_check CHECK (amount_cents >= 0)
```

**Índices:**

```sql
-- Cobre LATERAL JOIN de agregação em list_clients / get_client
CREATE INDEX client_purchases_account_client_idx
  ON public.client_purchases(account_id, client_id, purchased_at desc);

-- Cobre /api/sales (com filtros opcionais) e recent_sales do dashboard
CREATE INDEX client_purchases_account_purchased_idx
  ON public.client_purchases(account_id, purchased_at desc, id desc);
```

> O `account_id` em `client_purchases` é redundante (poderia ser derivado de `clients`), mas serve para:
> 1. Acelerar a query de listagem (`LATERAL JOIN` que agrega por `(account_id, client_id)`).
> 2. Acelerar a listagem unificada de vendas e o `recent_sales` do dashboard (índice por `purchased_at`).
> 3. Garantir isolamento mesmo se algum lugar esquecer de fazer o join.

---

## Tabela `public.products`

Catálogo de produtos do usuário (multi-tenant por `account_id`). DDL em `sql/40_products.sql`.

| Coluna           | Tipo                                | Notas |
|------------------|-------------------------------------|-------|
| `id`             | `bigserial PK`                      | |
| `account_id`     | `bigint NOT NULL REFERENCES accounts(id) ON DELETE CASCADE` | |
| `name`           | `text NOT NULL`                     | 2–160 chars (CHECK) |
| `sku`            | `text`                              | opcional, 1–60 chars; UNIQUE por conta **case-insensitive** |
| `barcode`        | `text`                              | opcional, 6–32 caracteres só dígitos; UNIQUE por conta |
| `description`    | `text`                              | opcional, ≤ 2000 chars (validado na app) |
| `category`       | `text`                              | opcional, ≤ 80 chars (validado na app) |
| `unit`           | `text NOT NULL DEFAULT 'un'`        | 1–16 chars (CHECK); na app, enum `{un, kg, g, l, ml, cx, pct, fd, dz, m, cm}` |
| `price_cents`    | `bigint NOT NULL DEFAULT 0`         | CHECK ≥ 0; preço de venda em centavos |
| `cost_cents`     | `bigint NOT NULL DEFAULT 0`         | CHECK ≥ 0; custo em centavos |
| `stock_quantity` | `numeric(12, 3) NOT NULL DEFAULT 0` | CHECK ≥ 0; suporta frações até 3 casas (kg/l/m) |
| `stock_min`      | `numeric(12, 3) NOT NULL DEFAULT 0` | CHECK ≥ 0; alerta de reposição |
| `status`         | `text NOT NULL DEFAULT 'ativo'`     | CHECK ∈ `{'ativo', 'inativo'}` |
| `created_at`     | `timestamptz NOT NULL DEFAULT now()`| |
| `updated_at`     | `timestamptz NOT NULL DEFAULT now()`| atualizado em `update_product` |

**Índices:**

```sql
-- Únicos parciais (só quando o campo está preenchido)
CREATE UNIQUE INDEX products_account_sku_uidx
  ON public.products(account_id, lower(sku))
  WHERE sku IS NOT NULL;

CREATE UNIQUE INDEX products_account_barcode_uidx
  ON public.products(account_id, barcode)
  WHERE barcode IS NOT NULL;

-- Lookups frequentes
CREATE INDEX products_account_id_idx       ON public.products(account_id);
CREATE INDEX products_account_name_idx     ON public.products(account_id, lower(name));
CREATE INDEX products_account_category_idx ON public.products(account_id, lower(category));
```

> O índice de SKU usa `lower(sku)` — duas contas podem ter o mesmo SKU, mas dentro de uma conta `"VR-750"` e `"vr-750"` colidem. Barcode é case-irrelevante (só dígitos), então o índice não precisa de `lower()`.

**Constraints CHECK:**

```sql
CONSTRAINT products_status_check       CHECK (status IN ('ativo', 'inativo')),
CONSTRAINT products_price_check        CHECK (price_cents >= 0),
CONSTRAINT products_cost_check         CHECK (cost_cents >= 0),
CONSTRAINT products_stock_check        CHECK (stock_quantity >= 0),
CONSTRAINT products_stock_min_check    CHECK (stock_min >= 0),
CONSTRAINT products_name_len_check     CHECK (char_length(name) BETWEEN 1 AND 160),
CONSTRAINT products_sku_len_check      CHECK (sku IS NULL OR char_length(sku) BETWEEN 1 AND 60),
CONSTRAINT products_barcode_len_check  CHECK (barcode IS NULL OR char_length(barcode) BETWEEN 6 AND 32),
CONSTRAINT products_unit_len_check     CHECK (char_length(unit) BETWEEN 1 AND 16)
```

> Defesa em profundidade: a app valida com regex e enums; o banco bloqueia também via CHECK caso alguma escrita escape da validação.

---

## Lookup por telefone (usado pelo WhatsApp)

`db_clients.get_client_by_phone(account_id, phone_digits)` resolve cliente por número de telefone normalizado:

```sql
where c.account_id = %s
  and regexp_replace(coalesce(c.phone, ''), '\D', '', 'g') = %s
order by c.id asc
limit 1
```

- Compara **somente os dígitos** do `phone` (despreza máscara, hífens, espaços).
- Retorna o **primeiro** cliente em ordem de `id` se houver mais de um match (não há UNIQUE em `phone`).
- **Sem índice cobrindo** essa expressão hoje — sequencial scan filtrado por `account_id`. Aceitável para alguns milhares de clientes por conta. Para escalar, criar índice de expressão:
  ```sql
  CREATE INDEX IF NOT EXISTS clients_account_phone_digits_idx
    ON public.clients(account_id, (regexp_replace(coalesce(phone, ''), '\D', '', 'g')));
  ```

Usado por [`/api/whatsapp/inbound`](./13-whatsapp.md#fluxo-inbound) para identificar o cliente a partir do número que enviou a mensagem.

---

## Agregações computadas (não persistidas)

`list_clients` / `get_client` enriquecem cada linha de `clients` com métricas vindas de `client_purchases` via `LATERAL JOIN`:

| Campo na resposta  | Cálculo SQL |
|--------------------|-------------|
| `purchasesCount`   | `count(*)::int` |
| `avgTicketCents`   | `round(avg(amount_cents))::bigint` |
| `recurrenceDays`   | `round(extract(epoch from (max(purchased_at) - min(purchased_at))) / 86400 / (count(*) - 1))::int` se `count >= 2`, senão `null` |
| `lastPurchaseAt`   | `max(purchased_at)` |

> Implementação como subquery `LATERAL` evita ter que manter colunas denormalizadas em sync. O índice `(account_id, client_id, purchased_at desc)` cobre todos esses agregados.

---

## Funções SQL (`sql/20_accounts_functions.sql`)

| Função | Assinatura | O que faz |
|--------|------------|-----------|
| `encrypt_text_aes256` | `(text plain, text key) RETURNS bytea` | `pgp_sym_encrypt(plain, key, 'cipher-algo=aes256,compress-algo=0')` |
| `decrypt_text_aes256` | `(bytea cipher, text key) RETURNS text` | `pgp_sym_decrypt(cipher, key)` |
| `create_account(email, password, name, company)` | `RETURNS bigint` | Insere com bcrypt cost 12, `company` em texto |
| `create_account(email, password, name, company, enc_key)` | `RETURNS bigint` | Idem, mas grava `company_enc` quando `enc_key` presente |
| `create_account(email, password)` | `RETURNS bigint` | Atalho usando `name=email`, `company=NULL` |
| `authenticate(email, password)` | `RETURNS TABLE(account_id bigint, ok boolean)` | Compara bcrypt e atualiza `last_login_at` em sucesso |

> A app **sempre** chama essas funções via `cursor.execute("select public.<fn>(...)")`. A senha plain é parâmetro vinculado — não é interpolada na string SQL.

---

## DTOs (saída JSON)

### `UserDTO`
```ts
type UserDTO = {
  id: number
  email: string
  name: string
  company?: string
}
```

### `ConsentsDTO`
```ts
type ConsentsDTO = {
  termsVersion: string | null
  termsAcceptedAt: string | null
  privacyVersion: string | null
  privacyAcceptedAt: string | null
  marketingOptIn: boolean
  marketingOptInAt: string | null
}
```

### `ClientDTO`
```ts
type ClientDTO = {
  id: number
  name: string
  email: string
  phone: string | null
  cpfCnpj: string | null               // formatado: "000.000.000-00" ou "00.000.000/0000-00"
  clientType: string | null            // enum
  birthDate: string | null             // ISO date
  city: string | null
  state: string | null                 // UF maiúscula
  cep: string | null                   // 8 dígitos sem máscara
  addressStreet: string | null
  addressNumber: string | null
  addressComplement: string | null
  addressNeighborhood: string | null
  address: string | null               // string completa montada
  social: string | null
  preferences: Record<string, unknown>
  company: string | null
  status: 'ativo' | 'inativo'
  lastContactAt: string | null         // ISO 8601
  totalSpendCents: number
  purchasesCount: number               // agregado de client_purchases
  avgTicketCents: number               // agregado
  recurrenceDays: number | null        // agregado (null se < 2 compras)
  lastPurchaseAt: string | null        // ISO 8601
}
```

### `ProductDTO`
```ts
type ProductDTO = {
  id: number
  name: string
  sku: string | null
  barcode: string | null
  description: string | null
  category: string | null
  unit: string                  // "un" | "kg" | "g" | "l" | "ml" | "cx" | "pct" | "fd" | "dz" | "m" | "cm"
  priceCents: number
  costCents: number
  stockQuantity: number         // float em JSON (3 casas decimais persistidas como numeric(12,3))
  stockMin: number
  status: 'ativo' | 'inativo'
  createdAt: string | null      // ISO 8601
  updatedAt: string | null
}
```

### `ClientPurchaseDTO`
```ts
type ClientPurchaseDTO = {
  id: number
  purchasedAt: string | null   // ISO 8601
  amountCents: number
  notes: string | null
}
```

### `SaleDTO` (saída de `GET /api/sales`)
```ts
type SaleDTO = {
  id: number                    // = client_purchases.id
  clientId: number
  clientName: string            // de clients.name
  clientEmail: string           // de clients.email
  purchasedAt: string | null    // ISO 8601
  amountCents: number
  notes: string | null
}
```

### `DashboardSummaryDTO` (saída de `GET /api/dashboard/summary`)
```ts
type DashboardSummaryDTO = {
  clientsTotal: number
  revenueMonthCents: number     // soma do mês corrente
  salesMonthCount: number
  avgTicketMonthCents: number   // round(avg(amount_cents))
  series: Array<{               // 12 buckets ordenados do mais antigo ao mais recente
    month: string               // "YYYY-MM"
    revenueCents: number
  }>
  recentSales: Array<{          // top 8 mais recentes
    id: number
    clientId: number
    clientName: string
    purchasedAt: string | null
    amountCents: number
    notes: string | null
  }>
}
```

---

## Tabelas de inventário

> DDL em `services/inventory/sql/50_inventory.sql`. Schema detalhado e regras de negócio em [15-inventory.md](./15-inventory.md).

### `public.product_batches`

| Coluna            | Tipo                                | Notas |
|-------------------|-------------------------------------|-------|
| `id`              | `bigserial PK`                      | |
| `account_id`      | `bigint NOT NULL`                   | multi-tenant |
| `product_id`      | `bigint NOT NULL`                   | |
| `batch_number`    | `text NOT NULL`                     | identificador do lote |
| `harvest_year`    | `integer`                           | safra (opcional) |
| `expiration_date` | `date`                              | validade; `NULL` = sem validade |
| `location`        | `text`                              | localização física |
| `quantity`        | `numeric(12, 3) NOT NULL DEFAULT 0` | CHECK >= 0 |
| `created_at`      | `timestamptz NOT NULL DEFAULT now()`| |
| `updated_at`      | `timestamptz NOT NULL DEFAULT now()`| |

### `public.inventory_movements`

| Coluna       | Tipo                                | Notas |
|--------------|-------------------------------------|-------|
| `id`         | `bigserial PK`                      | |
| `account_id` | `bigint NOT NULL`                   | |
| `product_id` | `bigint NOT NULL`                   | |
| `batch_id`   | `bigint REFERENCES product_batches(id)` | opcional |
| `type`       | `text NOT NULL`                     | CHECK IN (`entrada`, `saida_venda`, `ajuste_manual`, `perda`, `devolucao`) |
| `quantity`   | `numeric(12, 3) NOT NULL`           | positivo = entrada, negativo = saída |
| `reason`     | `text`                              | justificativa (RN-019) |
| `user_id`    | `bigint`                            | quem realizou (RN-019) |
| `created_at` | `timestamptz NOT NULL DEFAULT now()`| |

### `public.inventory_alerts`

| Coluna        | Tipo                                | Notas |
|---------------|-------------------------------------|-------|
| `id`          | `bigserial PK`                      | |
| `account_id`  | `bigint NOT NULL`                   | |
| `product_id`  | `bigint NOT NULL`                   | |
| `type`        | `text NOT NULL`                     | `estoque_minimo`, `validade_proxima`, `vencido` |
| `message`     | `text NOT NULL`                     | |
| `is_resolved` | `boolean NOT NULL DEFAULT false`    | |
| `created_at`  | `timestamptz NOT NULL DEFAULT now()`| |

### `public.inventory_loss_reasons`

| Coluna        | Tipo                                | Notas |
|---------------|-------------------------------------|-------|
| `id`          | `bigserial PK`                      | |
| `account_id`  | `bigint NOT NULL`                   | multi-tenant |
| `name`        | `text NOT NULL`                     | 1–100 chars (CHECK) |
| `description` | `text`                              | |
| `is_active`   | `boolean NOT NULL DEFAULT true`     | |
| `created_at`  | `timestamptz NOT NULL DEFAULT now()`| |
| `updated_at`  | `timestamptz NOT NULL DEFAULT now()`| |

---

## Regras importantes

- **Senhas**: nunca trafegam fora do par `views.py → db_accounts → função SQL`. O hash é gerado no banco.
- **Multi-tenancy**: por `account_id`, presente em `clients`, `client_purchases`, `products` e tabelas de inventário. **Sempre** filtrar.
- **Soft delete**: não há. `delete_account` / `delete_client` são hard delete; `ON DELETE CASCADE` propaga.
- **Datas**: sempre `timestamptz` (ou `date` para `birth_date`); nunca `timestamp` sem timezone.
- **E-mail**: `citext` para evitar duplicatas por diferença de caixa.
- **Identificadores fiscais**: armazenados como **dígitos puros** (11 ou 14). A view formata para `xxx.xxx.xxx-xx` / `xx.xxx.xxx/xxxx-xx` apenas na saída.
- **Money**: sempre em centavos (`bigint`). Nunca `numeric` para valores monetários hoje.
