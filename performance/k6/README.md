# Teste de carga k6 — Nexa

Este teste representa o primeiro ciclo de performance do Nexa: **carga normal e de pico**.
Ele mede a API Django com PostgreSQL usando o mesmo caminho de autenticação e consultas
do produto.

## Objetivo e limites

- Ramp-up: 50 → 200 → 500 usuários virtuais.
- Duração: 8 minutos, incluindo ramp-down.
- Cenário: 70% de leituras agregadas e consultas de estoque/vendas/clientes.
- SLO inicial:
  - erro HTTP inferior a 1%.
  - p95 global inferior a 800 ms.
  - p99 global inferior a 1.500 ms.
- Ambiente obrigatório: teste isolado com dados representativos. Não executar contra produção.

> Os limites são hipóteses iniciais, não metas aprovadas pelo negócio. Ajuste-os após
> estabelecer uma linha de base em ambiente equivalente ao de produção.

## Pré-requisitos

- Docker Desktop com Compose.
- Ambiente Nexa iniciado.
- Conta dedicada configurada em `.env`; o teste cria a conta automaticamente na primeira execução.
- Backend em Gunicorn, não em `runserver`; o Compose usa essa configuração por padrão.

## Executar

Na raiz do repositório:

```powershell
docker compose up -d db redis backend prometheus grafana
.\performance\k6\prepare-load-test.ps1
docker compose --profile performance run --rm k6
```

Abra o Grafana em `http://localhost:3000` com o usuário `admin` e a senha definida
em `GRAFANA_ADMIN_PASSWORD` (`admin` por padrão). O dashboard `Nexa - Teste de carga k6`
é provisionado automaticamente.

O k6 envia métricas para Prometheus usando `experimental-prometheus-rw`. O Prometheus
fica disponível em `http://localhost:9090`.

Os histogramas são enviados no formato clássico para manter compatibilidade com o
dashboard provisionado. Não habilite `K6_PROMETHEUS_RW_TREND_AS_NATIVE_HISTOGRAM`
sem ativar também native histograms no Prometheus.

Para localizar o ponto de saturação, execute o cenário com 50, 100 e 200 VUs:

```powershell
$env:K6_CAPACITY_PROBE = 'true'
docker compose --profile performance run --rm k6
Remove-Item Env:K6_CAPACITY_PROBE
```

Esse perfil mantém 3 minutos estáveis em cada nível, com ramp-ups de 1 minuto.

Para validar especificamente 100 VUs:

```powershell
$env:K6_HUNDRED_VU_PROBE = 'true'
docker compose --profile performance run --rm k6
Remove-Item Env:K6_HUNDRED_VU_PROBE
```

O k6 é executado em container; não é necessário instalar o binário no host. A conta
`K6_TEST_EMAIL` é criada uma vez e reutilizada. O login acontece apenas no `setup()`:
os usuários virtuais usam o access token resultante, evitando que o throttle de login
mascare a capacidade da API.

Para executar somente o teste sem manter o Grafana aberto:

```powershell
docker compose up -d db redis backend prometheus
docker compose --profile performance run --rm k6
```

O script de preparação cria ou reutiliza a conta dedicada e substitui somente os dados
dessa conta por um dataset representativo: 1.000 clientes, 1.000 produtos, 1.000 lotes
e 5.000 vendas. Ele não altera contas de usuários reais.

## Artefatos

Os resultados são gravados em `performance/k6/results/`:

- `load-test-summary.json`: resumo de métricas e thresholds.
- `load-test.json`: série de métricas por requisição.

O `handleSummary()` remove os dados do `setup()` antes de gravar o resumo, portanto o
access token não aparece nos artefatos.

Antes de guardar uma rodada como evidência, copie esses arquivos para um diretório com
timestamp, por exemplo `results/2026-12-09T1915Z/`.

## Métricas observadas

| Métrica | Uso |
|---|---|
| `http_req_duration` | Latência global p95/p99 |
| `http_req_failed` | Taxa de respostas HTTP não bem-sucedidas |
| `nexa_endpoint_duration{endpoint:*}` | Latência por dashboard, estoque, vendas e clientes |
| `nexa_request_errors` | Falhas de status ou conteúdo JSON |
| `vus`, `iterations` | Concorrência efetiva e volume executado |

## Observabilidade durante a rodada

Em outro terminal, capture recursos e conexões:

```powershell
docker stats nexa-backend nexa-postgres
docker compose exec db psql -U nexa -d nexa -c "select count(*) as connections from pg_stat_activity;"
docker compose logs --tail=200 backend
```

Registre a versão do commit, o tamanho do dataset, os recursos dos containers e a
configuração do PostgreSQL. Sem esses dados, a latência não é comparável entre rodadas.

## Interpretação

- `thresholds` falhando: a API não atende ao SLO definido para o cenário.
- p95/p99 crescendo enquanto o throughput estabiliza: provável saturação.
- aumento de `503`/`504`: verificar pool Django/PostgreSQL, CPU e filas.
- erro em autenticação do `setup`: validar credenciais e o estado do banco.
- conta já existente com senha diferente: definir `K6_TEST_EMAIL` para uma conta nova
  ou alinhar `K6_TEST_PASSWORD` à conta existente.

## Próximas etapas

1. Executar a carga com dataset representativo e registrar a primeira linha de base.
2. Repetir 3 vezes para medir variabilidade.
3. Adicionar testes de estresse, pico e resistência após fechar os gargalos da carga.
