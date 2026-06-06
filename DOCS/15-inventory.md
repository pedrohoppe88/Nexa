# 15 — Inventario (Estoque, Lotes, FEFO)

> Microservico: `services/inventory` (container `nexa-inventory-service`).
> Rota gateway: `/api/inventory/*`.
> Todas as rotas exigem `Authorization: Bearer <accessToken>`; multi-tenant por `account_id` extraido do JWT.

## Visao geral

O modulo de inventario gerencia **lotes de produtos**, **movimentacoes de estoque** (entradas, saidas, perdas, ajustes) e **alertas automaticos** (estoque minimo). Segue a logica **FEFO** (First Expired, First Out) para priorizacao de lotes em vendas.

### Regras de negocio

| Codigo | Regra |
|--------|-------|
| RN-016 | Baixa automatica por venda respeita FEFO — lotes com validade mais proxima saem primeiro |
| RN-017 | Listagem de lotes ordena por `expiration_date ASC NULLS LAST` (FEFO) |
| RN-018 | Produtos vencidos (`expiration_date < hoje`) sao excluidos da lista FEFO para venda |
| RN-019 | Ajustes manuais registram `user_id` e `reason` para auditoria |
| RN-020 | Quando `stock_quantity <= stock_min`, um alerta `estoque_minimo` e criado automaticamente |

---

## Endpoints

### `POST /api/inventory/movements`

Registra uma movimentacao de estoque.

**Request**
```json
{
  "productId": 7,
  "type": "entrada",
  "quantity": 50,
  "batchId": 3,
  "reason": "Recebimento de fornecedor"
}
```

- `productId`: obrigatorio. ID do produto.
- `type`: obrigatorio. Enum: `entrada`, `saida_venda`, `ajuste_manual`, `perda`, `devolucao`.
- `quantity`: obrigatorio. Decimal; **positivo** para entradas, **negativo** para saidas/perdas.
- `batchId`: opcional. Se informado, atualiza o lote especifico.
- `reason`: opcional. Texto livre para justificativa (auditoria RN-019).

**Comportamento server-side**:
1. Insere o movimento em `inventory_movements` com `user_id` do JWT.
2. Se `batchId` informado, atualiza `product_batches.quantity`.
3. Atualiza `products.stock_quantity` (denormalizado).
4. Se `stock_quantity <= stock_min` apos a movimentacao, cria alerta automatico (RN-020).

**Response — 201 Created**
```json
{ "ok": true }
```

**Erros**: `400 invalid_payload`, `401 unauthorized`.

---

### `GET /api/inventory/movements`

Lista movimentacoes com filtros opcionais.

**Query string**:

| Param       | Tipo   | Notas |
|-------------|--------|-------|
| `type`      | string | Filtra por tipo de movimentacao |
| `productId` | int    | Filtra por produto |

**Response — 200 OK**
```json
{
  "movements": [
    {
      "id": 1,
      "account_id": 1,
      "product_id": 7,
      "batch_id": 3,
      "type": "entrada",
      "quantity": 50.000,
      "reason": "Recebimento de fornecedor",
      "user_id": 42,
      "created_at": "2026-06-06T10:30:00+00:00",
      "product_name": "Vinho Tinto Reserva 750ml",
      "product_status": "ativo"
    }
  ]
}
```

---

### `GET /api/inventory/stock`

Resumo consolidado de estoque por produto.

**Query string**:

| Param            | Tipo    | Default | Notas |
|------------------|---------|---------|-------|
| `includeInactive`| boolean | `true`  | Se `false`, exclui produtos inativos |

**Response — 200 OK**
```json
{
  "stock": [
    {
      "product_id": 7,
      "name": "Vinho Tinto Reserva 750ml",
      "sku": "VR-750-01",
      "status": "ativo",
      "stock_quantity": 24.000,
      "stock_min": 6.000,
      "unit": "un",
      "active_batches": 3
    }
  ]
}
```

---

### `POST /api/inventory/loss-reasons`

Cria um motivo de perda customizado.

**Request**
```json
{
  "name": "Oxidou",
  "description": "Produto oxidou por exposicao indevida"
}
```

- `name`: obrigatorio, 1-100 chars.
- `description`: opcional.

**Response — 201 Created**
```json
{
  "reason": { "id": 1, "name": "Oxidou", "description": "...", "is_active": true }
}
```

---

### `GET /api/inventory/loss-reasons`

Lista motivos de perda.

**Query string**:

| Param       | Tipo    | Default | Notas |
|-------------|---------|---------|-------|
| `onlyActive`| boolean | `true`  | Se `false`, inclui inativos |

**Response — 200 OK**
```json
{
  "reasons": [
    { "id": 1, "name": "Oxidou", "description": "...", "is_active": true },
    { "id": 2, "name": "Azedou", "description": null, "is_active": true }
  ]
}
```

---

### `DELETE /api/inventory/loss-reasons/:id`

Remove um motivo de perda.

**Response — 200 OK**: `{ "ok": true }`
**Erros**: `404 not_found`.

---

### `GET /api/inventory/products/:productId/batches`

Lista lotes de um produto em ordem FEFO (validade mais proxima primeiro). Exclui lotes vencidos e com quantidade zero.

**Response — 200 OK**
```json
{
  "batches": [
    {
      "id": 3,
      "batch_number": "LOT-2026-001",
      "expiration_date": "2026-12-31",
      "quantity": 24.000,
      "location": "Armazem A - Prateleira 3"
    }
  ]
}
```

---

## Modelos de dados

### Tabela `public.product_batches`

| Coluna            | Tipo                                | Notas |
|-------------------|-------------------------------------|-------|
| `id`              | `bigserial PK`                      | |
| `account_id`      | `bigint NOT NULL`                   | multi-tenant |
| `product_id`      | `bigint NOT NULL`                   | referencia logica a `products` |
| `batch_number`    | `text NOT NULL`                     | identificador do lote |
| `harvest_year`    | `integer`                           | safra (opcional) |
| `expiration_date` | `date`                              | validade; `NULL` = sem validade |
| `location`        | `text`                              | localizacao fisica no estoque |
| `quantity`        | `numeric(12, 3) NOT NULL DEFAULT 0` | CHECK >= 0 |
| `created_at`      | `timestamptz NOT NULL DEFAULT now()`| |
| `updated_at`      | `timestamptz NOT NULL DEFAULT now()`| |

**Indices**: `idx_batches_product (account_id, product_id)`, `idx_batches_expiry (expiration_date)`.

### Tabela `public.inventory_movements`

| Coluna       | Tipo                                | Notas |
|--------------|-------------------------------------|-------|
| `id`         | `bigserial PK`                      | |
| `account_id` | `bigint NOT NULL`                   | multi-tenant |
| `product_id` | `bigint NOT NULL`                   | |
| `batch_id`   | `bigint REFERENCES product_batches(id)` | opcional |
| `type`       | `text NOT NULL`                     | CHECK IN (`entrada`, `saida_venda`, `ajuste_manual`, `perda`, `devolucao`) |
| `quantity`   | `numeric(12, 3) NOT NULL`           | positivo = entrada, negativo = saida |
| `reason`     | `text`                              | justificativa (RN-019) |
| `user_id`    | `bigint`                            | quem realizou o ajuste (RN-019) |
| `created_at` | `timestamptz NOT NULL DEFAULT now()`| |

### Tabela `public.inventory_alerts`

| Coluna        | Tipo                                | Notas |
|---------------|-------------------------------------|-------|
| `id`          | `bigserial PK`                      | |
| `account_id`  | `bigint NOT NULL`                   | |
| `product_id`  | `bigint NOT NULL`                   | |
| `type`        | `text NOT NULL`                     | `estoque_minimo`, `validade_proxima`, `vencido` |
| `message`     | `text NOT NULL`                     | descricao do alerta |
| `is_resolved` | `boolean NOT NULL DEFAULT false`    | |
| `created_at`  | `timestamptz NOT NULL DEFAULT now()`| |

### Tabela `public.inventory_loss_reasons`

| Coluna        | Tipo                                | Notas |
|---------------|-------------------------------------|-------|
| `id`          | `bigserial PK`                      | |
| `account_id`  | `bigint NOT NULL`                   | multi-tenant |
| `name`        | `text NOT NULL`                     | 1-100 chars (CHECK) |
| `description` | `text`                              | opcional |
| `is_active`   | `boolean NOT NULL DEFAULT true`     | |
| `created_at`  | `timestamptz NOT NULL DEFAULT now()`| |
| `updated_at`  | `timestamptz NOT NULL DEFAULT now()`| |

DDL completo em `services/inventory/sql/50_inventory.sql`.

---

## FEFO — First Expired, First Out

A funcao `process_sale_stock_reduction` implementa a baixa automatica de estoque por venda:

1. Busca lotes do produto em ordem FEFO (validade mais proxima primeiro).
2. Exclui lotes vencidos (`expiration_date < hoje`) e vazios (`quantity = 0`).
3. Reduz a quantidade dos lotes sequencialmente ate atingir o total da venda.
4. Se os lotes nao forem suficientes, reduz do estoque geral do produto (fallback).

## Pendencias

- **Integracao Sales → Inventory**: hoje vendas em `client_purchases` **nao** disparam baixa automatica de estoque. A funcao `process_sale_stock_reduction` existe mas nao e chamada pelo fluxo de venda.
- **UI de inventario**: nao ha pagina `/inventario` no front-end ainda.
- **Alertas**: alertas sao criados mas nao ha endpoint para lista-los ou resolve-los.
