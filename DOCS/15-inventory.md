# 15 — Inventário

## Visão geral

Gestão de estoque com:

- lotes e estratégia FEFO
- movimentações (entrada/saída/ajuste/perda/devolução)
- motivos de perda customizados

## Endpoints

Movimentações:

- `POST /api/inventory/movements`
- `GET /api/inventory/movements?type=&productId=`

Saldo:

- `GET /api/inventory/stock?includeInactive=`

Perdas:

- `GET /api/inventory/loss-reasons?onlyActive=`
- `POST /api/inventory/loss-reasons`
- `DELETE /api/inventory/loss-reasons/<reasonId>`

Batches por produto:

- `GET /api/inventory/products/<productId>/batches`


