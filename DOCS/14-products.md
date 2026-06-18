# 14 — Produtos

## Escopo

Catálogo de produtos com:

- SKU e barcode únicos por conta
- campos de descrição, categoria e especificações
- status `ativo`/`inativo`

## Endpoints

- `GET /api/products`
- `POST /api/products`
- `GET /api/products/<productId>`
- `PUT /api/products/<productId>`
- `DELETE /api/products/<productId>`

## Validação (alto nível)

- `name` obrigatório (tamanho e control chars)
- `sku` permitido em caracteres seguros
- `barcode` numérico e tamanho
- `priceCents`, `costCents` em cents
- campos opcionais (lote, expiração, origem, etc.)


