# 12 — Vendas & Dashboard

> Handlers em `backend/nexa_backend/views.py` (`sales_view`, `dashboard_summary_view`).
> Camada de dados em `backend/nexa_backend/db_clients.py` (`list_sales`, `count_clients`, `dashboard_sales_summary`).
> Front: `front-end/src/pages/Sales.tsx` (rota `/vendas`) e `front-end/src/pages/Dashboard.tsx` (rota `/dashboard`).

## Visão geral

Ambos os módulos **não introduzem tabelas novas**. São views derivadas sobre `client_purchases` e `clients`, com joins e agregações no Postgres.

| Endpoint                       | Método | Resumo |
|--------------------------------|--------|--------|
| `/api/sales`                   | `GET`  | Lista todas as vendas da conta, com filtros e paginação |
| `/api/dashboard/summary`       | `GET`  | KPIs do mês + série de 12 meses + top 8 vendas recentes |

Detalhes de payload em [03-api-reference.md](./03-api-reference.md#sales).

## `/api/sales` — listagem de vendas

Query construída em `db_clients.list_sales`:

```sql
select
  p.id, p.client_id, c.name, c.email, p.purchased_at, p.amount_cents, p.notes
from public.client_purchases p
join public.clients c
  on c.account_id = p.account_id
 and c.id = p.client_id
where p.account_id = %s
  and (%s::bigint is null or p.client_id = %s::bigint)
  and (%s::timestamptz is null or p.purchased_at >= %s::timestamptz)
  and (%s::timestamptz is null or p.purchased_at <= %s::timestamptz)
  and (%s = '' or c.name ilike %s or c.email ilike %s or coalesce(p.notes, '') ilike %s)
order by p.purchased_at desc, p.id desc
limit %s
offset %s
```

### Notas técnicas

- **Filtros opcionais via `null`/string vazia**: cada parâmetro entra duas vezes (uma para a verificação, outra para o valor) — padrão para que a query continue válida quando o filtro está ausente.
- **Busca textual**: `ILIKE '%<q>%'` em `clients.name`, `clients.email` e `coalesce(client_purchases.notes, '')`. Sem índice cobrindo — escala até alguns milhares de registros por conta sem stress. Para volumes maiores, considerar `pg_trgm` ou FTS.
- **`limit`/`offset` clampados** na app (`min(500, max(1, limit))`, `max(0, offset)`) — defesa contra abuso.
- **Multi-tenant**: filtro `p.account_id = %s` é o primeiro `WHERE`. O `JOIN` também usa `account_id` em ambos os lados (defesa em profundidade).
- **Índice usado**: `client_purchases_account_purchased_idx (account_id, purchased_at desc, id desc)`. Cobre o ordering completo sem sort.

### Validação no handler

`views.sales_view` rejeita `400 invalid_payload` quando:

- `q` > 120 chars ou contém control chars
- `clientId` não é inteiro positivo
- `limit` ou `offset` não são inteiros
- `from` ou `to` não passam por `datetime.fromisoformat` (com `Z → +00:00`), ou > 40 chars

## `/api/dashboard/summary` — KPIs e série

Implementação em `db_clients.dashboard_sales_summary` faz **três queries**:

### 1. KPIs do mês corrente

```sql
select
  coalesce(sum(amount_cents), 0)::bigint as revenue_cents,
  count(*)::int                          as sales_count,
  coalesce(round(avg(amount_cents)), 0)::bigint as avg_ticket_cents
from public.client_purchases
where account_id = %s
  and purchased_at >= date_trunc('month', now())
  and purchased_at <  (date_trunc('month', now()) + interval '1 month')
```

> "Mês corrente" no timezone do **banco** (UTC, já que `USE_TZ=True`). Se o usuário estiver em `America/Sao_Paulo`, pode haver até 3h de overlap na virada do mês — aceitável hoje.

### 2. Série dos últimos 12 meses

```sql
with months as (
  select generate_series(
    date_trunc('month', now()) - interval '11 months',
    date_trunc('month', now()),
    interval '1 month'
  ) as m
),
agg as (
  select
    date_trunc('month', purchased_at) as m,
    coalesce(sum(amount_cents), 0)::bigint as revenue_cents
  from public.client_purchases
  where account_id = %s
    and purchased_at >= (select min(m) from months)
    and purchased_at <  (date_trunc('month', now()) + interval '1 month')
  group by 1
)
select
  to_char(months.m, 'YYYY-MM')        as month,
  coalesce(agg.revenue_cents, 0)::bigint as revenue_cents
from months
left join agg on agg.m = months.m
order by months.m asc
```

- **`generate_series`** garante 12 buckets fixos, mesmo nos meses sem vendas (preenchidos com `0`).
- Output formatado como `"YYYY-MM"` no servidor — front não precisa lidar com timezone para essa string.
- Ordem ascendente: do mais antigo (`-11 months`) ao mais recente (mês corrente).

### 3. Top 8 vendas recentes

```sql
select p.id, p.client_id, c.name, p.purchased_at, p.amount_cents, p.notes
from public.client_purchases p
join public.clients c
  on c.account_id = p.account_id
 and c.id = p.client_id
where p.account_id = %s
order by p.purchased_at desc, p.id desc
limit 8
```

> Mesmo índice (`client_purchases_account_purchased_idx`) cobre.

### Total de clientes

`db_clients.count_clients`:

```sql
select count(*)::int from public.clients where account_id = %s
```

Combinado na resposta como `summary.clientsTotal`.

## Consistência de totais em `clients`

Antes desta versão, `clients.total_spend_cents` ficava sempre em `0` (pendência conhecida).
Agora, a manutenção é feita na **mesma transação** da compra:

### `add_client_purchase`

Após `INSERT` em `client_purchases`:

```sql
update public.clients
set
  total_spend_cents = total_spend_cents + %s,
  last_contact_at   = greatest(last_contact_at, %s::timestamptz),
  updated_at        = now()
where account_id = %s
  and id = %s
```

### `delete_client_purchase`

`DELETE ... RETURNING amount_cents` para recuperar o valor antes de aplicar:

```sql
update public.clients
set
  total_spend_cents = greatest(total_spend_cents - %s, 0),
  last_contact_at   = coalesce(
    (select max(purchased_at) from public.client_purchases p
      where p.account_id = public.clients.account_id
        and p.client_id  = public.clients.id),
    now()
  ),
  updated_at = now()
where account_id = %s
  and id = %s
```

- `greatest(... - amount, 0)` protege contra valores negativos por bugs/data inconsistente.
- `last_contact_at` é recalculado via subquery `max(purchased_at)` — se não restar nenhuma compra, cai em `now()`.
- Ambos rodam **dentro do mesmo cursor/transação** da compra, sem necessidade de trigger SQL.

### Concorrência

Não há `SELECT ... FOR UPDATE` — duas compras simultâneas no mesmo cliente podem causar uma corrida sutil:

1. Tx A lê `total_spend_cents = 100`, soma 50 → escreve 150.
2. Tx B lê `total_spend_cents = 100`, soma 70 → escreve 170 (sobrescreve A).

Resultado correto seria 220. **Mitigação atual**: a expressão `total_spend_cents = total_spend_cents + %s` no UPDATE lê e grava na mesma instrução, então o Postgres aplica isolamento de linha — **não há corrida** na prática para esta operação específica. Confirmar com testes de carga antes de assumir como verdade absoluta para mudanças futuras (ex.: se trocar para read → compute → write, vira corrida).

## Front-end

Página `Sales.tsx` (rota `/vendas`): tabela paginada com busca por nome/email/notes, filtro por cliente, range de datas.

Página `Dashboard.tsx` (rota `/dashboard`): cards de KPI consumindo `summary.revenueMonthCents`, `salesMonthCount`, `avgTicketMonthCents`, `clientsTotal`; gráfico de linha sobre `summary.series`; lista de "atividade recente" sobre `summary.recentSales`.

## Pendências e ideias

- **Cache** do `/api/dashboard/summary` por 30-60s (Redis ou `cache_control` no front) — o cálculo é barato hoje, mas vai dominar a primeira request por conta com muitas compras.
- **Timezone do usuário**: hoje o "mês corrente" é UTC. Para acertar de verdade, aceitar `?tz=America/Sao_Paulo` ou inferir do JWT.
- **FTS / pg_trgm** em `client_purchases.notes` e `clients.name` para tornar a busca textual escalável.
- **Filtros adicionais** em `/api/sales`: por faixa de valor (`minAmount`, `maxAmount`), por status (caso compras ganhem um campo de status no futuro).
- **CSV export** das vendas filtradas.
- **Backfill** de `total_spend_cents` em contas antigas (criadas antes desta mudança) — script único: `update clients c set total_spend_cents = coalesce((select sum(amount_cents) from client_purchases p where p.client_id = c.id), 0)`.
