# 12 — Vendas & Dashboard

## Listagem de vendas

- `GET /api/sales`

Parâmetros suportados (via query string):

- `q` (busca)
- `clientId`
- `from` / `to` (intervalo ISO)
- `limit` / `offset`

Retorna:

- lista de `sales` (com id, cliente e valor em cents)

## Dashboard (KPIs)

- `GET /api/dashboard/summary`

Retorna por conta:

- `clientsTotal`
- totais do mês (receita, contagem de vendas, média)
- `series` (pontos por mês)
- `recentSales` (últimas vendas)


