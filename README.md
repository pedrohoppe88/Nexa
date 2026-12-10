# Nexa Solution

A **Nexa Solution** é uma plataforma web (SPA + APIs) para gerir o ciclo comercial de uma empresa — desde **clientes (CRM)** e **histórico de compras** até **produtos**, **estoque (lotes/FEFO/alertas)**, **vendas/dashboard** e um **portal B2B para clientes compradores**. A aplicação é multi-tenant (isolamento por `account_id`) e integra também **WhatsApp** via microserviço (Baileys).

## Executar o projeto localmente

### Pré-requisitos

- Git
- Docker instalado e em execução, com Docker Compose

### Configurar o ambiente

Crie o arquivo `.env` local a partir do exemplo. No Windows (PowerShell):

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

No macOS/Linux:

```bash
test -f .env || cp .env.example .env
```

Configure no `.env` as variáveis necessárias para os serviços que deseja executar. Consulte [DOCS/06-environment.md](./DOCS/06-environment.md). Não compartilhe nem versione esse arquivo.

### Iniciar

Na raiz do projeto, construa e inicie os serviços:

```bash
docker compose up -d --build
```

Quando os containers estiverem prontos, acesse:

- Aplicação: [http://localhost:5173](http://localhost:5173)
- Cadastro de conta: [http://localhost:5173/register](http://localhost:5173/register)
- Documentação da API: [http://localhost:8000/api/docs](http://localhost:8000/api/docs)

Verifique o estado dos serviços e acompanhe os logs:

```powershell
docker compose ps
docker compose logs -f backend front-end
```

Para parar os serviços sem remover os dados persistidos:

```powershell
docker compose down
```

### Executar verificações

```powershell
docker compose exec -T backend python manage.py check
docker compose exec -T backend python manage.py test nexa_backend.tests
docker compose exec -T front-end npm run build
```

---

> **Documentação técnica** (APIs + front-end). **Fonte da verdade**: o código em `backend/` (Django e SQL), `front-end/` (SPA), `services/` (serviços auxiliares) e `docker-compose.yml`. A seção B2B abaixo documenta o comportamento implementado; [DOCS/17](./DOCS/17-arquitetura-reestruturacao-b2b.md) contém o contexto arquitetural e não substitui esses detalhes operacionais.

---

## Índice completo da documentação

Guias disponíveis na pasta `DOCS/`:

- **Visão geral & Arquitetura**: [DOCS/01-overview.md](./DOCS/01-overview.md)
- **Autenticação**: [DOCS/02-authentication.md](./DOCS/02-authentication.md)
- **Referência da API**: [DOCS/03-api-reference.md](./DOCS/03-api-reference.md)
- **Modelos de dados**: [DOCS/04-data-models.md](./DOCS/04-data-models.md)
- **Códigos de erro**: [DOCS/05-errors.md](./DOCS/05-errors.md)
- **Variáveis de ambiente**: [DOCS/06-environment.md](./DOCS/06-environment.md)
- **Deploy & Infraestrutura**: [DOCS/07-deployment.md](./DOCS/07-deployment.md)
- **Setup de desenvolvimento**: [DOCS/08-development.md](./DOCS/08-development.md)
- **Segurança**: [DOCS/09-security.md](./DOCS/09-security.md)
- **Privacidade & LGPD**: [DOCS/10-privacy-lgpd.md](./DOCS/10-privacy-lgpd.md)
- **Módulo de Clientes (CRM + compras)**: [DOCS/11-clients.md](./DOCS/11-clients.md)
- **Vendas & Dashboard**: [DOCS/12-sales-dashboard.md](./DOCS/12-sales-dashboard.md)
- **WhatsApp (Baileys)**: [DOCS/13-whatsapp.md](./DOCS/13-whatsapp.md)
- **Produtos**: [DOCS/14-products.md](./DOCS/14-products.md)
- **Inventário**: [DOCS/15-inventory.md](./DOCS/15-inventory.md)
- **Gerenciamento Administrativo**: [DOCS/16-admin-management.md](./DOCS/16-admin-management.md)
- **Arquitetura & Reestruturação B2B**: [DOCS/17-arquitetura-reestruturacao-b2b.md](./DOCS/17-arquitetura-reestruturacao-b2b.md)
- **Atualização B2B implementada**: [DOCS/b2b-fluxo-implementado.md](./DOCS/b2b-fluxo-implementado.md)
- **Qualidade & Casos de Teste (QA)**: [DOCS/qa/README.md](./DOCS/qa/README.md)
- **Teste de carga k6**: [performance/k6/README.md](./performance/k6/README.md)
- **IA / Agente**: [DOCS/ai/README.md](./DOCS/ai/README.md)
- **Fluxo B2B implementado**: seção [Fluxo B2B](#fluxo-b2b-implementado)

---

## Documentação técnica

| #  | Documento | Descrição |

|----|-----------|-----------|
| 01 | [Visão geral & Arquitetura](./DOCS/01-overview.md) | Stack, estrutura, fluxos principais |
| 02 | [Autenticação](./DOCS/02-authentication.md) | JWT HS256, refresh rotativo, throttle de login |
| 03 | [Referência da API](./DOCS/03-api-reference.md) | Endpoints reais implementados (auth, privacy, clients) |
| 04 | [Modelos de dados](./DOCS/04-data-models.md) | Schema PostgreSQL (`accounts`, `refresh_tokens`, `login_throttles`, `clients`, `client_purchases`) |
| 05 | [Códigos de erro](./DOCS/05-errors.md) | Formato `{ "error": "<code>" }` e tabela de códigos |
| 06 | [Variáveis de ambiente](./DOCS/06-environment.md) | `.env`, `.env.example`, settings do Django |
| 07 | [Deploy & Infraestrutura](./DOCS/07-deployment.md) | Docker compose (db + backend + front), checklist |
| 08 | [Setup de desenvolvimento](./DOCS/08-development.md) | Como rodar com Docker ou nativamente |
| 09 | [Segurança](./DOCS/09-security.md) | Middlewares (CSP, CORS, headers, masking, 503 handler) |
| 10 | [Privacidade & LGPD](./DOCS/10-privacy-lgpd.md) | Consentimentos versionados, deleção de conta em cascata |
| 11 | [Módulo de clientes](./DOCS/11-clients.md) | CRUD de clientes + tracking de compras |
| 12 | [Vendas & Dashboard](./DOCS/12-sales-dashboard.md) | Listagem unificada de vendas e KPIs do mês |
| 13 | [WhatsApp (Baileys)](./DOCS/13-whatsapp.md) | Microserviço Node, integração HMAC, registro de compras por mensagem |
| 14 | [Produtos](./DOCS/14-products.md) | CRUD de produtos com SKU/barcode únicos por conta, estoque e categoria |
| 15 | [Inventário](./DOCS/15-inventory.md) | Gestão de estoque, lotes, FEFO, movimentações e alertas |
| 16 | [Gerenciamento Administrativo](./DOCS/16-admin-management.md) | Gestão de usuários, permissões e logs do sistema |
| 17 | [Arquitetura & Reestruturação B2B](./DOCS/17-arquitetura-reestruturacao-b2b.md) | Plataforma B2B, Gestão de Insumos, Expedição & Rastreabilidade |
| B2B | [Atualização B2B implementada](./DOCS/b2b-fluxo-implementado.md) | Detalhes do portal comprador, pedidos, lotes, pagamento demonstrativo, despacho, rastreio, segurança e limites atuais |
| 18 | [Qualidade & Casos de Teste (QA)](./DOCS/qa/README.md) | Planos de Teste de UI, Validação de Telas e Caixa Branca |
| ai | [IA / Agente](./DOCS/ai/README.md) | Agente conversacional com LangChain, Groq/OpenAI, RAG semântico |

---

## Documentação interativa

A API expõe **OpenAPI 3.0.3** e **Swagger UI** servidos pelo próprio Django:

| Rota             | O que é |
|------------------|---------|
| `GET /`          | Redirect para `/api/docs` |
| `GET /api/docs`  | Swagger UI (renderizado em HTML) |
| `GET /api/schema`| Schema OpenAPI 3.0.3 em JSON |

> O schema é a **fonte da verdade machine-readable** dos contratos. Esta doc descreve o "porquê" e os fluxos; o schema descreve o "o quê" — os dois precisam ficar em sincronia.

## Convenções

- **Backend**: Python 3.12 / Django 5 / PostgreSQL 16.
- **Banco**: acesso direto via `django.db.connection.cursor()` para o domínio (auth + clients) — sem ORM para essas tabelas. Funções SQL e DDL em `backend/sql/`.
- **Multi-tenancy**: por `account_id`. Entidades como clientes, produtos, lotes, pedidos B2B, compras e lançamentos financeiros são isoladas por conta nas consultas.
- **Formato de resposta**: JSON. Sucesso usa o shape específico de cada endpoint; erros usam `{ "error": "<code>" }` (ver [05-errors.md](./DOCS/05-errors.md)).
- **Timezone**: aplicação em `America/Sao_Paulo`, banco em UTC (`USE_TZ=True`).
- **Linguagem**: `pt-br` (Django `LANGUAGE_CODE`).
- **Casing**:
  - Banco: `snake_case`
  - Payloads JSON: `camelCase` (ex.: `accessToken`, `cpfCnpj`, `purchasedAt`)
  - Python: `snake_case`

## Estrutura do repositório

```
Nexa-Solution/
├── backend/                  # API Django, domínio e inicialização do schema
│   ├── nexa_backend/          # views, URLs, autenticação e regras de negócio
│   └── sql/                   # schema PostgreSQL, incluindo módulos B2B
├── front-end/                # SPA React + Vite + Tailwind
│   ├── src/pages/             # telas, incluindo PortalB2B e Expedição
│   └── vite.config.ts
├── whatsapp/                 # microserviço Node (Baileys)
│   ├── index.js              # Express + Baileys + Pino
│   ├── auth_state/           # SECRETO — sessão WA pareada (não commitado)
│   ├── package.json
│   └── Dockerfile
├── ai_service/               # microserviço Python (FastAPI + LangChain + RAG)
├── services/rastreability/   # serviço auxiliar de rastreabilidade
├── DOCS/                     # esta documentação
├── docker-compose.yml        # PostgreSQL + backend + front-end + serviços auxiliares
├── .env                      # variáveis (não commitado)
└── .env.example              # template
```

## Fluxo B2B implementado

Para o registro detalhado do escopo entregue, das regras, dos endpoints, dos testes e dos limites atuais, consulte [Atualização B2B — fluxo implementado](./DOCS/b2b-fluxo-implementado.md).

Este fluxo conecta a empresa fornecedora ao cliente comprador, mantendo os pedidos vinculados ao cliente cadastrado e ao estoque da conta fornecedora.

### Acesso do comprador

1. A empresa cadastra o cliente em **Clientes** e pode habilitar o acesso ao portal B2B no próprio fluxo de cadastro.
2. A empresa define a senha do comprador e compartilha as credenciais e o endereço `/portal-b2b/login`.
3. Após autenticar, o comprador acessa a rota `/portal-b2b`, vê a vitrine da fornecedora e consulta somente os próprios pedidos. O servidor obtém o `client_id` da sessão autenticada, sem confiar em um ID de cliente enviado pelo navegador.

### Pedido, aprovação, pagamento e venda

1. O comprador monta o carrinho e envia uma requisição; os preços são congelados no pedido.
2. A empresa fornecedora consulta o pedido em **Expedição → Ordens de Saída** e usa **Aprovar & Reservar FEFO**. Essa etapa reserva os lotes disponíveis por validade e habilita o pagamento para o comprador.
3. Na aba **Minhas Requisições & Rastreio**, o comprador clica em **Pagar (simulado)** no pedido aprovado. O botão só aparece depois da aprovação.
4. A confirmação simulada marca o pedido como pago, cria uma compra paga vinculada ao cliente e registra a receita no financeiro da fornecedora. A operação é idempotente para não duplicar a venda em uma repetição da confirmação.
5. A fornecedora vê **Pago - venda registrada** na tela de Expedição e pode localizar a compra em **Vendas** e o lançamento em **Financeiro**.
6. O despacho é uma etapa separada: ao confirmar a saída, o estoque reservado é baixado dos lotes e o pedido recebe informações de transportadora, rastreio e QR Code.

> **Importante:** o pagamento é exclusivamente demonstrativo. Não há integração com banco, adquirente, PIX ou cartão; nenhum valor real é cobrado. A receita criada é um registro de teste no financeiro da fornecedora.

### Estoque B2B e controle por lotes

- O saldo disponível da vitrine é calculado a partir dos lotes não vencidos, descontando as quantidades reservadas; o saldo geral de `products` sozinho não é tratado como estoque vendável.
- Ao cadastrar produto com saldo inicial positivo, o backend cria um lote para que o estoque possa ser reservado no fluxo FEFO.
- O bootstrap do schema cria lotes `ESTOQUE-LEGADO-*` para saldos anteriores ainda não cobertos por lotes. A reconciliação evita criar novamente um lote quando for executada em inicializações posteriores.
- Ao editar o saldo de um produto, o backend ajusta os lotes e registra movimentos de inventário. A redução é recusada se consumir quantidade já reservada por pedidos.

### Rotas de API B2B

| Método | Rota | Uso |
|---|---|---|
| `GET` | `/api/b2b/vitrine` | Consultar produtos e saldo livre |
| `GET`, `POST` | `/api/b2b/ordens` | Listar pedidos autorizados ou criar uma requisição |
| `GET` | `/api/b2b/ordens/{id}` | Consultar detalhes de um pedido |
| `POST` | `/api/b2b/ordens/{id}/aprovar` | Aprovar e reservar lotes FEFO (fornecedora) |
| `POST` | `/api/b2b/ordens/{id}/pagar` | Confirmar pagamento simulado (comprador vinculado) |
| `POST` | `/api/b2b/ordens/{id}/despachar` | Registrar despacho e baixar estoque (fornecedora) |
| `GET`, `POST` | `/api/b2b/lotes` | Consultar ou cadastrar lotes |
| `GET` | `/api/b2b/rastreabilidade/{lote}` | Consultar rastreabilidade reversa |

O schema B2B e a reconciliação de saldos ficam em `backend/sql/90_b2b_supply_chain.sql`; o bootstrap aplica esse SQL em inicializações do backend. Os endpoints e as regras de autorização estão em `backend/nexa_backend/`, e a interface está em `front-end/src/pages/PortalB2B.tsx` e `front-end/src/pages/Expedicao.tsx`.

### Executar e validar localmente

Com o `.env` configurado, inicie os serviços com `docker compose up -d --build`. A interface web fica em `http://localhost:5173`, a API em `http://localhost:8000` e a documentação da API em `http://localhost:8000/api/docs`.

O Vite usa polling a cada segundo em `front-end/vite.config.ts` para detectar alterações no volume montado pelo Docker.

Para validar as alterações B2B nos containers:

```powershell
docker compose exec -T backend python manage.py check
docker compose exec -T backend python manage.py test nexa_backend.tests
docker compose exec -T front-end npm run build
```

O teste do módulo B2B cobre a autorização de compradores/fornecedores; o build do front-end executa o TypeScript (`tsc`) e a compilação de produção do Vite.

## Histórico

| Data       | Versão | Mudança |
|------------|--------|---------|
| 2026-05-25 | 1.0.0  | Versão inicial (esboço Node/Fastify, depois descartada) |
| 2026-05-25 | 2.0.0  | Reescrita para refletir backend Django real |
| 2026-05-26 | 3.0.0  | Adiciona módulo de clientes, Docker compose completo, handler 503 |
| 2026-05-27 | 3.1.0  | Documenta OpenAPI 3.0.3 (`/api/schema`) e Swagger UI (`/api/docs`) |
| 2026-05-27 | 3.2.0  | Documenta `/api/sales`, `/api/dashboard/summary`, manutenção automática de `total_spend_cents`/`last_contact_at` e segundo Swagger em `openapi.py` |
| 2026-05-27 | 3.3.0  | Documenta módulo WhatsApp (Baileys): microserviço Node, HMAC, registro de compras por comando `pedido <valor>` |
| 2026-05-28 | 3.3.1  | Patch: documenta `apk add git` no Dockerfile do WhatsApp e `@types/qrcode` no front |
| 2026-05-28 | 3.4.0  | Documenta sistema de páginas de erro no front: rota `/status/:code`, `ErrorBoundary`, ilustração `CatErrorArt`, roteamento automático das páginas para `/status/<code>` em 403/503/5xx |
| 2026-05-28 | 3.4.1  | Documenta retry inteligente no `Status` (health-check real + `state.from` para voltar à origem) e que `403` em rotas autenticadas agora dispara logout em vez de `/status/403` |
| 2026-05-28 | 3.5.0  | Documenta módulo Produtos: `GET/POST /api/products`, `GET/PUT/DELETE /api/products/:id`, tabela `public.products`, SKU/barcode únicos por conta, página `/produtos` |
| 2026-06-06 | 3.6.0  | Arquitetura: adiciona gateway Nginx e separa APIs em microserviços (`services/core` e `services/products`) mantendo o mesmo contrato `/api/*` |
| 2026-11-25 | 3.7.0  | Documenta o fluxo B2B implementado: login comprador vinculado ao cliente, pedidos, reserva FEFO, pagamento simulado registrado como venda/receita, despacho, rastreabilidade e reconciliação do estoque por lotes; ver [documentação detalhada](./DOCS/b2b-fluxo-implementado.md) |
