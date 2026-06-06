# 14 — Produtos

> Implementação em `backend/nexa_backend/views.py` (`products_view`, `product_detail_view`) + `backend/nexa_backend/db_products.py`.
> Schema em `backend/sql/40_products.sql`.
> Front: `front-end/src/pages/Products.tsx` (rota `/produtos`).

## Escopo

CRUD do catálogo de produtos do usuário, isolado por `account_id`. Inclui preço de venda, custo, margem automática, estoque com 3 casas decimais (kg/l/m), SKU e código de barras com unicidade por conta, além de campos para rastreabilidade (lote/validade) e variações.

**O que não tem** (pendente):
- Relação com `client_purchases` — uma compra ainda guarda apenas `amount_cents`, sem `product_id`.
- Movimentação automática de estoque ao registrar venda.
- Histórico de mudanças de preço.
- Upload de imagem (S3 + signed URL).

## Endpoints

| Método | Rota                          | Descrição |
|--------|-------------------------------|-----------|
| GET    | `/api/products`               | Lista produtos do account, ordenados por `lower(name) asc, id asc` |
| POST   | `/api/products`               | Cria produto |
| GET    | `/api/products/:id`           | Detalhe |
| PUT    | `/api/products/:id`           | Substituição total |
| DELETE | `/api/products/:id`           | Apaga |

Todos exigem `Authorization: Bearer <accessToken>`. Detalhes de payload em [03-api-reference.md → Products](./03-api-reference.md#products).

## Modelo

Detalhes completos da tabela em [04-data-models.md → products](./04-data-models.md#tabela-publicproducts). Resumo:

- `public.products` — ~22 colunas. Money em centavos (`bigint`), estoque em `numeric(12, 3)`.
- **Margem Bruta (RN-015)**: Calculada no backend (`price_cents - cost_cents`) e exposta no DTO como `marginCents` e `marginPercentage`.
- **Kits (RN-013)**: Flag `is_kit` para identificar produtos compostos.
- **Uniqueness por conta**:
  - `(account_id, lower(sku))` — case-insensitive, índice parcial `WHERE sku IS NOT NULL`
  - `(account_id, barcode)` — índice parcial `WHERE barcode IS NOT NULL`
- **Constraints CHECK** redundam as validações da app no banco (tamanhos, range de números, enum de status).

## Validação no handler

`_build_product_payload` em `views.py` normaliza e valida em ordem:

| Campo            | Normalização                        | Validação |
|------------------|-------------------------------------|-----------|
| `name`           | `.strip()`                          | obrigatório, 2–160 chars, sem control chars |
| `sku`            | `.strip()`                          | opcional, ≤ 60 chars, regex `^[A-Za-z0-9._\-]+$` |
| `barcode`        | `.strip()`                          | opcional, **apenas dígitos** (qualquer não-dígito reprova), 6–32 chars |
| `description`    | `.strip()`                          | opcional, ≤ 2000 chars, sem `\x00` |
| `category`       | `.strip()`                          | opcional, ≤ 80 chars |
| `unit`           | `.strip().lower()`                  | obrigatório, ∈ `{un, kg, g, l, ml, cx, pct, fd, dz, m, cm}` |
| `status`         | `.strip().lower()`                  | obrigatório, ∈ `{ativo, inativo}` |
| `priceCents`     | inteiro                             | `[0, 10_000_000_000]` (R$ 100.000.000,00) |
| `costCents`      | inteiro                             | mesmo range |
| `stockQuantity`  | `Decimal` (aceita `int`, `float` ou string com vírgula/ponto) | `[0, 999_999_999.999]`; arredondado para 3 casas (`.quantize(Decimal("0.001"))`); rejeita `NaN`/`Infinity` |
| `stockMin`       | mesmo de `stockQuantity`            | idem |

Qualquer falha → `400 invalid_payload`. A view **não** indica qual campo falhou — front é responsável por validar antes; backend é a última linha de defesa.

> **`bool` é rejeitado** em `_coerce_int_cents` e `_coerce_decimal_qty`. Python trata `True`/`False` como `1`/`0`, então sem isso `priceCents: true` viraria 1. Defesa contra payload malformado.

## Mapeamento de IntegrityError

`_map_integrity_error` em `db_products.py` lê a string do erro do psycopg para decidir o código HTTP:

```python
def _map_integrity_error(exc: IntegrityError) -> ValueError:
    msg = str(exc).lower()
    if "products_account_sku_uidx" in msg:
        return ValueError("sku_exists")
    if "products_account_barcode_uidx" in msg:
        return ValueError("barcode_exists")
    return ValueError("invalid_payload")
```

> O `view` recebe esse `ValueError`, lê o `str(exc)` e devolve `409 sku_exists` / `409 barcode_exists` / `400 invalid_payload`. Renomear os índices quebra a detecção — manter sincronizado com `40_products.sql`.

## Unidades suportadas

Tupla `PRODUCT_UNITS` em `views.py`:

```python
PRODUCT_UNITS = ("un", "kg", "g", "l", "ml", "cx", "pct", "fd", "dz", "m", "cm")
```

| Código | Sentido        |
|--------|----------------|
| `un`   | unidade        |
| `kg`   | quilograma     |
| `g`    | grama          |
| `l`    | litro          |
| `ml`   | mililitro      |
| `cx`   | caixa          |
| `pct`  | pacote         |
| `fd`   | fardo          |
| `dz`   | dúzia          |
| `m`    | metro          |
| `cm`   | centímetro     |

Para adicionar uma unidade: incluir na tupla **e** atualizar o seletor do front (`Products.tsx`).

## Estoque com decimais

`stock_quantity` é `numeric(12, 3)` — comporta `999_999_999.999`. Suficiente para qualquer unidade física com 3 casas (gramas, mililitros, metros, frações de pacote).

No DTO é serializado como `float` (`float(_to_decimal(...))`). **Atenção**: floats JSON podem perder precisão acima de `2^53`. Como o teto é ~10⁹.999, fica longe da zona de risco — mas se algum dia o range mudar, vale serializar como string.

## Multi-tenant

`account_id` vem do JWT (`_account_id_from_bearer`), nunca do payload. Todas as queries em `db_products.py` filtram por `where account_id = %s`. `delete_product` faz `delete ... where account_id = %s and id = %s` — se `rowcount = 0`, view devolve `404 not_found`, prevenindo id-guessing entre contas.

## Front

`front-end/src/pages/Products.tsx` (rota `/produtos`):

- Listagem com busca por nome/SKU/barcode/categoria.
- Filtro por status (`ativo`/`inativo`) e categoria.
- Modal de criação e edição com todos os campos.
- Indicador visual quando `stockQuantity <= stockMin` (alerta de reposição).
- Exclusão com confirmação.

A página segue o mesmo padrão das outras de domínio: `useAuth` para token, `postJson`/equivalentes para chamadas autenticadas, e o mesmo roteamento de erros para `/status/<code>` em 5xx (ver [05-errors.md → Roteamento por código no front](./05-errors.md#roteamento-por-código-no-front)).

## Pendências e ideias

- **Vincular produto a venda** — adicionar `product_id` em `client_purchases` (ou uma nova tabela `sale_items`).
- **Movimentação de estoque automática** ao registrar/excluir compra do produto vinculado.
- **Bloquear delete** de produto referenciado em vendas (ou soft delete).
- **Histórico de preço** — tabela `product_price_history` para auditoria de mudanças.
- **Importação CSV** para onboarding de catálogo grande.
- **Upload de imagem** (S3 + signed URL).
- **Busca server-side** com `?q=` quando o volume crescer (índice de expressão em `lower(name)` já existe).
- **Logs estruturados**: `product_create`, `product_update`, `product_delete` em `nexa.security`.
- **Tabela de unidades extensível** via env ou banco, para permitir customização por conta sem deploy.
