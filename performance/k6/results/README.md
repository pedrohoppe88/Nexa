# Resultados de carga

Este diretório recebe os artefatos gerados pelo k6. Arquivos JSON são ignorados pelo Git
para evitar publicar métricas com dados operacionais sensíveis.

Cada rodada deve ser arquivada em uma pasta com timestamp e documentada abaixo:

| Data/hora | Commit | Dataset | VUs pico | Duração | p95 global | p99 global | Erros HTTP | Resultado |
|---|---|---:|---:|---|---|---|---|---|
| 2026-12-09 23:20Z | 6d80f31 | 1.000 clientes, 1.000 produtos, 1.000 lotes, 5.000 vendas | 500 | 8 min | 23,95 s | 29,59 s | 44,82% | Falhou: PostgreSQL saturou em 100 conexões |
| 2026-12-09 23:22Z | 6d80f31 | 1.000 clientes, 1.000 produtos, 1.000 lotes, 5.000 vendas | 500 | 8 min | 16,65 s | 21,61 s | 0,0135% | Falhou: SLO de latência não atendido |
| 2026-12-09 21:10Z | 6d80f31 | 1.000 clientes, 1.000 produtos, 1.000 lotes, 5.000 vendas | 200 | 13 min | 1,18 s em 50 VUs; 3,25 s em 100 VUs; 7,78 s em 200 VUs | 1,54 s em 50 VUs; 3,92 s em 100 VUs; 10,10 s em 200 VUs | 0,0056% | Falhou: SLO já excedido em 50 VUs |
| 2026-12-09 21:30Z | 6d80f31 | 1.000 clientes, 1.000 produtos, 1.000 lotes, 5.000 vendas | 200 | 13 min | 659 ms em 50 VUs; 1,58 s em 100 VUs; 4,19 s em 200 VUs | 1,20 s em 50 VUs; 2,06 s em 100 VUs; 5,04 s em 200 VUs | 0,0075% | Parcial: SLO atendido em 50 VUs; 100/200 ainda falham |
| 2026-12-09 22:15Z | 6d80f31 | 1.000 clientes, 1.000 produtos, 1.000 lotes, 5.000 vendas | 200 | 13 min | 373 ms em 50 VUs; 1,40 s em 100 VUs; 4,29 s em 200 VUs | 733 ms em 50 VUs; 3,51 s em 100 VUs; 10,21 s em 200 VUs | 0,0030% | Parcial: SLO atendido em 50 VUs; 100/200 ainda falham |

## Ambiente da primeira rodada

- Sistema operacional/host: Windows, Docker Desktop
- Docker/Compose: Docker Compose v5.6.1
- Backend: Gunicorn 23, 4 workers, 25 threads, pool PostgreSQL 1-10 por worker
- PostgreSQL: pgvector/pgvector:pg16, `max_connections=100`
- Volume de dados: 1.000 clientes, 1.000 produtos, 1.000 lotes e 5.000 vendas
- Versão do código: commit base `6d80f31` com alterações locais de performance
- Observações: a primeira rodada usou `runserver` e falhou por saturação do pool de banco;
  a segunda rodada usou Gunicorn/pool e eliminou o erro de conexões, mas ainda excedeu o SLO.

## Resultados detalhados da segunda rodada

| Endpoint | p95 | p99 | Requisições |
|---|---:|---:|---:|
| Dashboard | 16,58 s | 20,69 s | 5.582 |
| Estoque | 16,50 s | 21,05 s | 5.579 |
| Vendas | 16,54 s | 21,06 s | 5.557 |
| Clientes | 17,09 s | 21,61 s | 5.512 |

Métricas agregadas:

- Throughput: 45,43 requisições/s.
- Iterações completas: 5.506; 11,25 iterações/s.
- Erros customizados: 2 requisições (`status=0`), taxa 0,0090%.
- Erros HTTP: 3 pontos, incluindo uma tentativa de registro já existente (`409`) e 2 falhas
  de conexão (`status=0`).
- PostgreSQL após a rodada: 26 conexões totais, 1 ativa.
- Snapshot pós-rodada: backend 302,1 MiB e PostgreSQL 124,3 MiB; CPU ficou próxima de zero.

## Diagnóstico

O gargalo observado não é CPU nem limite de conexões do PostgreSQL. A carga de 500 VUs
excede a capacidade de filas do backend configurado com 100 threads (4 workers x 25
threads), mantendo requisições aguardando enquanto o banco permanece pouco utilizado.
O comportamento esperado para uma carga válida é investigar a capacidade abaixo do pico,
aumentar ou ajustar o servidor apenas após confirmar a arquitetura de produção e repetir
a medição.

## Próxima decisão

1. Executar uma rodada curta em 50, 100 e 200 VUs para localizar o ponto de saturação.
2. Confirmar o tamanho de instância/recursos de produção antes de dimensionar workers.
3. Avaliar paginação em `/api/clients`, que devolve 1.000 registros por requisição.
4. Repetir a carga de 500 VUs após o ajuste, mantendo os mesmos dataset e thresholds.

## Sondagem de capacidade: 50, 100 e 200 VUs

O cenário manteve cada patamar por 3 minutos e excluiu os ramp-ups da medição.
Os percentis abaixo foram calculados sobre as requisições do patamar estável.

| Patamar | Requisições | p95 global | p99 global | Erros |
|---|---:|---:|---:|---:|
| 50 VUs | 9.507 | 1,18 s | 1,54 s | 0 |
| 100 VUs | 8.135 | 3,25 s | 3,92 s | 0 |
| 200 VUs | 7.756 | 7,78 s | 10,10 s | 1 |

| Patamar | Dashboard p95/p99 | Estoque p95/p99 | Vendas p95/p99 | Clientes p95/p99 |
|---|---:|---:|---:|---:|
| 50 VUs | 1,05/1,32 s | 0,99/1,29 s | 0,85/1,21 s | 1,45/1,76 s |
| 100 VUs | 3,08/3,78 s | 3,03/3,66 s | 2,83/3,53 s | 3,71/4,31 s |
| 200 VUs | 7,64/9,81 s | 7,76/10,11 s | 7,48/9,72 s | 8,13/10,56 s |

Métricas agregadas:

- Throughput: 45,96 requisições/s.
- Iterações completas: 9.000; 11,50 iterações/s.
- Erros HTTP totais: 2 em 36.003 requisições (0,0056%).
- PostgreSQL após a rodada: 34 conexões totais, 1 ativa.
- Snapshot pós-rodada: backend 373,8 MiB e PostgreSQL 156,7 MiB; CPU próxima de zero.

### Diagnóstico

O primeiro patamar já não atende ao SLO definido de p95 < 800 ms e p99 < 1.500 ms.
O crescimento é aproximadamente 2,7x da latência ao passar de 50 para 100 VUs e
2,4x ao passar de 100 para 200 VUs. Isso confirma saturação da capacidade de atendimento
antes do pico de 500 VUs, com banco de dados ainda pouco utilizado.

O endpoint `/api/clients` é o mais lento em todos os níveis. A resposta devolve 1.000
clientes e realiza agregações por compra, tornando-o o candidato principal para
paginação e/ou otimização antes de aumentar o número de workers.

### Recomendação

Não aumentar workers neste momento. Primeiro:

1. Adicionar paginação ao endpoint `/api/clients` e definir um limite padrão pequeno.
2. Medir novamente 50 VUs após a otimização.
3. Somente então ajustar workers/threads e repetir 100/200 VUs.

## Alteração técnica: paginação de clientes

### Diagnóstico técnico — causa raiz

Antes da alteração, `/api/clients` executava uma consulta que agregava compras por cliente
e devolvia todos os 1.000 registros em uma única resposta. Cada resposta carregava todas
as colunas cadastrais, o histórico agregado e o payload completo do cliente. Com 50 VUs,
o tempo de processamento e serialização ocupava os threads do Gunicorn por tempo suficiente
para formar fila também para `/api/dashboard/summary`, `/api/inventory/stock` e `/api/sales`.
O PostgreSQL não estava saturado: a contenção ocorreu antes do banco, no trabalho de
serialização e na ocupação dos workers.

Também havia um N+1 no frontend de vendas: a tela buscava todos os clientes e depois
executava uma requisição de compras para cada cliente.

### Antes x depois

| Área | Antes | Depois |
|---|---|---|
| Contrato `/api/clients` | `{ "clients": [...] }`, sem limite | `{ "clients": [...], "pagination": {...} }`, padrão 50, máximo 100 |
| Consulta de clientes | Todos os registros em uma consulta | Contagem + página determinística por `name, id` |
| Agregações de compras | `LATERAL` correlacionado por cliente | CTE calculada apenas para os clientes da página |
| Filtros | Somente no frontend | `q` e `status` no backend |
| Índices | `(account_id)` e `(account_id, name)` | Adicionados `(account_id, name, id)` e `(account_id, status, name, id)` |
| Tela de vendas | 1 chamada de clientes + 1 chamada de compras por cliente | `/api/sales` paginado em blocos de 500; cliente usado apenas no seletor |
| Frontend de clientes | Lista completa filtrada/sortida no navegador | Busca/filtro/paginação server-side |
| k6 | `/api/clients` sem parâmetros | `/api/clients?page=1&pageSize=50` |

O SQL de índices foi criado em
[`31_clients_pagination_indexes.sql`](/C:/Users/pedro/Nexa/backend/sql/31_clients_pagination_indexes.sql)
e aplicado de forma idempotente pelo bootstrap. O plano real para filtro por conta/status
usa `clients_account_status_name_id_idx` e executou a página de 50 registros em 0,194 ms
no banco local.

### Revalidação pós-paginação

| Patamar | Antes p95/p99 | Depois p95/p99 | Resultado |
|---|---|---|---|
| 50 VUs | 1,18 s / 1,54 s | 659 ms / 1,20 s | Aprovado |
| 100 VUs | 3,25 s / 3,92 s | 1,58 s / 2,06 s | Falhou |
| 200 VUs | 7,78 s / 10,10 s | 4,19 s / 5,04 s | Falhou |

Em 50 VUs houve redução de 44% no p95 e 22% no p99. O endpoint `/api/clients` passou de
1,45 s para 623 ms no p95 e de 1,76 s para 1,06 s no p99. Os erros permaneceram abaixo de
0,01%, mas o SLO global ainda não é atendido acima de 50 VUs.

### Checklist de revalidação

```powershell
docker compose up -d db backend
.\performance\k6\prepare-load-test.ps1

$env:K6_CAPACITY_PROBE = 'true'
docker compose --profile performance run --rm k6
Remove-Item Env:K6_CAPACITY_PROBE
```

Compare os resultados em `performance/k6/results/load-test-summary.json`:

- [ ] 50 VUs: p95 < 800 ms e p99 < 1.500 ms.
- [ ] 100 VUs: registrar p95/p99 e comparar com 3,25 s / 3,92 s.
- [ ] 200 VUs: registrar p95/p99 e comparar com 7,78 s / 10,10 s.
- [ ] `http_req_failed < 1%`.
- [ ] Nenhum `too many clients already` nos logs do backend.
- [ ] PostgreSQL permanece abaixo de `max_connections=100`.
- [ ] `/api/clients` devolve exatamente `pageSize` registros, exceto na última página.
- [ ] Busca/status filtram no servidor e os totais permanecem consistentes.

### Próxima decisão

O gargalo de payload de `/api/clients` foi removido. A próxima etapa não deve aumentar
workers: primeiro medir 100 VUs em ambiente equivalente à produção e identificar se a
degradação está em CPU, I/O, configuração de threads ou em outro endpoint. Depois ajustar
concorrência com base nessa evidência.

## Otimização de produtos, estoque, vendas e concorrência

### Antes x depois

| Área | Antes | Depois |
|---|---|---|
| Produtos | `/api/products` devolvia todos os registros e todos os campos | Página padrão de 50, máximo 100, filtros server-side e metadados globais |
| Estoque | Consulta correlacionada de lotes para todos os produtos | Página de 50 com CTE de lotes agregados apenas para a página |
| Vendas | `limit/offset` com máximo 500 e resposta sem paginação explícita | `page/pageSize` com máximo 100 e `pagination` compatível |
| Dashboard | 4 consultas separadas para clientes e vendas | 1 consulta PostgreSQL com CTEs e JSON agregado |
| Índices | Índices básicos por conta/nome | Índices compostos para paginação, estoque ativo e agregação mensal |
| Gunicorn | 4 workers × 25 threads; pool máximo 10 por worker | 4 workers × 10 threads; pool máximo 10 por worker |

O contrato continua compatível: `products`, `stock` e `sales` permanecem como arrays.
As respostas agora também incluem `pagination`; clientes sem parâmetros recebem a primeira
página de 50 registros.

### Índices criados

O arquivo
[`32_performance_indexes.sql`](/C:/Users/pedro/Nexa/backend/sql/32_performance_indexes.sql)
cria:

- `products_account_name_id_idx`: paginação por nome.
- `products_account_status_name_id_idx`: filtros por status e nome.
- `products_account_category_name_id_idx`: filtros por categoria e nome.
- `product_batches_account_product_quantity_idx`: contagem de lotes ativos por produto.
- `client_purchases_account_purchased_status_amount_idx`: agregações mensais por conta/data.

Planos observados no ambiente local:

- Produtos: `Index Scan` em `products_account_name_id_idx`, 50 linhas em 0,495 ms.
- Estoque: `Index Only Scan` em `product_batches_account_product_quantity_idx`, 50 lotes em 0,427 ms.
- Dashboard/vendas: `Index Only Scan` em `client_purchases_account_purchased_idx`, 50 linhas em 0,199 ms.

### Revalidação 50/100/200 VUs

| Patamar | Antes p95/p99 | Depois p95/p99 | Resultado |
|---|---|---|---|
| 50 VUs | 659 ms / 1,20 s | 373 ms / 733 ms | Aprovado |
| 100 VUs | 1,58 s / 2,06 s | 1,40 s / 3,51 s | Falhou |
| 200 VUs | 4,19 s / 5,04 s | 4,29 s / 10,21 s | Falhou |

Por endpoint, o p95 ficou:

| Patamar | Dashboard | Estoque | Vendas | Clientes |
|---|---:|---:|---:|---:|
| 50 VUs | 399 ms | 339 ms | 365 ms | 389 ms |
| 100 VUs | 1,50 s | 1,35 s | 1,35 s | 1,43 s |
| 200 VUs | 4,46 s | 4,23 s | 4,21 s | 4,23 s |

O ajuste reduziu o p95 global em 100 VUs em aproximadamente 11%, mas não atingiu o SLO.
Em 200 VUs houve pequena variação negativa. Os erros HTTP permaneceram em 0,0030%.
O PostgreSQL terminou com 24 conexões totais e 1 ativa; CPU do backend e banco ficou próxima
de zero. Isso indica que a contenção de conexão foi eliminada, mas o ambiente ainda não
entrega capacidade suficiente para 100/200 VUs sob o SLO atual.

### Concorrência ajustada

A configuração passou de 100 threads para 40 threads:

- 4 workers × 10 threads = 40 threads.
- 4 pools × 10 conexões = 40 conexões PostgreSQL máximas.
- Margem segura: 60 conexões abaixo de `max_connections=100`.

Essa relação evita que threads aguardem conexões de banco sem desperdiçar o limite global.

### Reexecutar o probe

```powershell
docker compose up -d db backend
.\performance\k6\prepare-load-test.ps1

$env:K6_CAPACITY_PROBE = 'true'
docker compose --profile performance run --rm k6
Remove-Item Env:K6_CAPACITY_PROBE
```

Checklist:

- [ ] 50 VUs: p95 < 800 ms e p99 < 1.500 ms.
- [ ] 100 VUs: comparar com 1,58 s / 2,06 s.
- [ ] 200 VUs: comparar com 4,19 s / 5,04 s.
- [ ] `http_req_failed < 1%`.
- [ ] Nenhum `too many clients already`.
- [ ] Conexões PostgreSQL abaixo de 100.
- [ ] Produtos, estoque e vendas devolvem até 50 itens por página.

## Otimizações aplicadas para 100 VUs

### Alterações realizadas

- Dashboard com cache Redis por `account_id` e TTL de 15 segundos.
- Proteção contra cache stampede com lock curto por conta.
- Invalidação automática do Dashboard após venda, exclusão de venda e movimento de estoque.
- Endpoints leves:
  - `GET /api/clients/options`
  - `GET /api/products/options`
- Tela de vendas paginada no servidor com busca/filtro via API.
- Selects de clientes e produtos deixam de buscar todas as páginas.
- Dashboard consolidado em uma única consulta SQL.
- Gunicorn ajustado progressivamente para 6 workers × 10 threads.
- Pool PostgreSQL ajustado para 6 conexões por worker, mantendo 42 conexões máximas.

O cache usa Redis compartilhado entre os workers. A configuração anterior baseada apenas
em cache local não era suficiente para garantir invalidação consistente entre processos.

### Resultado com 100 VUs

Configuração da rodada: 6 workers, 10 threads por worker, pool máximo de 42 conexões,
dataset de 1.000 clientes, 1.000 produtos, 1.000 lotes e 5.000 vendas.

| Endpoint | p95 | p99 | Resultado |
|---|---:|---:|---|
| Dashboard | 772 ms | 1,38 s | Aprovado |
| Estoque | 785 ms | 1,24 s | Aprovado |
| Vendas | 790 ms | 1,18 s | Aprovado |
| Clientes | 847 ms | 1,39 s | Falhou |
| Global | 801 ms | 1,50 s | Falhou por 1 ms |

Resultados agregados:

- Throughput: 113,70 requisições/s.
- Iterações completas: 8.561; 28,42 iterações/s.
- Erros HTTP: 0,0031%.
- Checks aprovados: 99,998%.
- PostgreSQL: 24 conexões totais, 1 ativa.
- Redis: 4,2 MiB e uso baixo de CPU.
- Backend: 331 MiB; PostgreSQL: 138 MiB.

O resultado mostra que Dashboard, Estoque e Vendas passaram no SLO. O limite global
falhou por apenas 1 ms, e `/api/clients` permaneceu o único endpoint acima de 800 ms.
Não houve saturação de banco, erros ou contenção de conexões.

### Próxima configuração documentada

Para eliminar a fila residual de `/api/clients`, o código agora define:

- 7 workers × 10 threads = 70 threads.
- 6 conexões por worker = 42 conexões PostgreSQL máximas.
- Margem segura de 58 conexões abaixo de `max_connections=100`.

Essa configuração ainda precisa ser validada por uma nova rodada de 100 VUs.

### Comando de revalidação

```powershell
docker compose up -d db redis backend
.\performance\k6\prepare-load-test.ps1

$env:K6_HUNDRED_VU_PROBE = 'true'
docker compose --profile performance run --rm k6
Remove-Item Env:K6_HUNDRED_VU_PROBE
```

Critérios de aprovação:

- [ ] p95 global < 800 ms.
- [ ] p99 global < 1.500 ms.
- [ ] Todos os endpoints individuais com p95 < 800 ms.
- [ ] `http_req_failed < 1%`.
- [ ] PostgreSQL abaixo de 100 conexões.
- [ ] Nenhum `too many clients already`.
