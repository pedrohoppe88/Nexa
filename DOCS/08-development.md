# 08 — Setup de desenvolvimento

## Pré-requisitos

- **Docker** + **Docker Compose** (caminho recomendado)
- ou: **Python** 3.12 + **Node.js** 20 LTS (caminho nativo, sem container)
- **Git**

---

## Caminho A — Tudo via Docker compose (recomendado)

```bash
git clone <repo-url> Nexa-Solution
cd Nexa-Solution

cp .env.example .env                 # ajustar se quiser

docker compose up -d
docker compose logs -f backend       # acompanhar o bootstrap (ensure_schema)
```

- API: `http://localhost:8000`
- Front: `http://localhost:5173`
- Postgres: `localhost:65091` (no host) / `db:5432` (na rede do compose)

Comandos úteis:

```bash
docker compose up -d                       # subir tudo
docker compose down                        # parar
docker compose down -v                     # apagar volume do DB também
docker compose restart backend             # reiniciar só a API
docker compose exec backend bash           # shell no container backend
docker compose exec db psql -U nexa        # psql no DB
docker compose logs -f front-end           # logs do Vite
```

> **Hot reload está ativo**: alterações em `backend/` e `front-end/` recarregam automaticamente (volumes montados + `runserver` + `vite dev`). O microserviço `whatsapp` **não** tem hot reload (Node sem nodemon); `docker compose restart whatsapp` após editar.

### Pareando o WhatsApp (primeira execução)

```bash
# 1. Garanta que WHATSAPP_SHARED_SECRET está setado no .env (qualquer string longa serve em dev)
docker compose up -d whatsapp

# 2. Acompanhe os logs até aparecer "whatsapp_qr" — a string crua do QR vai aparecer no log
docker compose logs -f whatsapp

# 3. Mais prático: pegue o QR via API
curl http://localhost:3001/qr
# {"qr": "2@AbCdEf..."}

# 4. Cole esse texto em qualquer gerador de QR (ou abra /whatsapp no front e a página já renderiza)
#    No celular: WhatsApp → Configurações → Aparelhos conectados → Conectar aparelho → escanear

# 5. Quando pareado, /health vai mostrar state: "open"
curl http://localhost:3001/health
# {"ok": true, "state": "open"}
```

O `auth_state/` persiste no volume `nexa_whatsapp_auth` — não precisa parear de novo entre restarts. Só se você fizer `docker compose down -v`.

---

## Caminho B — Nativo (sem container, exceto DB)

```bash
# 1. Subir só o Postgres
docker compose up -d db

# 2. Backend
python -m venv .venv
# Windows
.\.venv\Scripts\activate
# Linux/macOS
source .venv/bin/activate
pip install -r backend/requirements.txt

cp .env.example .env
# ⚠️ Para uso nativo, ajustar POSTGRES_PORT=65091 (porta mapeada pelo compose)

python backend/manage.py runserver

# 3. Front-end (em outro terminal)
cd front-end
npm install
npm run dev
```

> O Vite tem proxy: chamadas `/api/*` vão para `127.0.0.1:8000` (ver `front-end/vite.config.ts`).

---

## Estrutura do código

```
backend/
├── manage.py
├── requirements.txt
├── Dockerfile
├── sql/                          # schema + funções (idempotentes)
│   ├── 00_extensions.sql
│   ├── 10_accounts.sql
│   ├── 20_accounts_functions.sql
│   ├── 30_clients.sql
│   └── 40_products.sql
└── nexa_backend/
    ├── settings.py
    ├── urls.py                   # 12 rotas: auth, privacy, clients, purchases, health
    ├── views.py                  # JWT + validação + handlers (auth, privacy, clients, purchases)
    ├── middleware.py             # CSP, CORS, error handler (incl. 503), log masking
    ├── db_accounts.py            # cursor + funções SQL (auth)
    ├── db_clients.py             # cursor + agregações (clients, purchases)
    ├── db_products.py            # cursor + CRUD (products)
    ├── db_bootstrap.py           # aplica os SQLs no boot
    ├── env.py                    # loader minimalista de .env
    ├── asgi.py / wsgi.py
    └── __init__.py

front-end/
├── Dockerfile
├── package.json
├── vite.config.ts                # proxy /api → 127.0.0.1:8000
└── src/
    ├── App.tsx                   # rotas + health-check do backend + ErrorBoundary global
    ├── index.css                 # tokens Tailwind, .auth-bg, .error-bg
    ├── context/AuthContext.tsx   # ApiRequestError + retry exponencial
    ├── components/
    │   ├── CatErrorArt.tsx       # ilustração do gato + número grande de fundo
    │   ├── ErrorScreen.tsx       # layout das telas de erro (logo + art + título + ações)
    │   ├── ErrorBoundary.tsx     # captura erros de render → tela 500
    │   ├── ProtectedRoute.tsx
    │   └── Logo.tsx
    ├── pages/Login.tsx
    ├── pages/Register.tsx
    ├── pages/Dashboard.tsx       # GET /api/dashboard/summary
    ├── pages/Clients.tsx         # CRUD de clientes + modal de compras
    ├── pages/Products.tsx        # CRUD de produtos (/produtos)
    ├── pages/Sales.tsx           # GET /api/sales com filtros
    ├── pages/WhatsApp.tsx        # pareamento (QR), status, envio
    └── pages/Status.tsx          # /status/:code (403/404/429/500/502/503/504) + retry inteligente
```

---

## Comandos úteis (nativo)

```bash
# Backend
python backend/manage.py runserver           # dev server (reloader on)
python backend/manage.py runserver --noreload
python backend/manage.py shell               # REPL com Django carregado
python backend/manage.py createsuperuser     # admin do Django (/admin/)
python backend/manage.py migrate             # tabelas internas do Django

# Postgres
docker compose up -d db                      # subir
docker compose down                          # parar
docker compose down -v                       # apagar volume (zera dados!)
docker exec -it nexa-postgres psql -U nexa   # psql interativo

# Front
cd front-end && npm run dev
cd front-end && npm run build
```

---

## Workflow de Git

1. Branch a partir de `main`: `feat/<descricao>` ou `fix/<descricao>`.
2. Commits seguindo o padrão observado: **"Recurso (escopo): ..."**, **"Correção: ..."**, **"Build: ..."**.
3. PR para `main`; sem CI configurado ainda — revisar manualmente antes de merge.

## Como adicionar um endpoint novo

1. Crie a função em `nexa_backend/views.py` (decorada com `@csrf_exempt` se for POST/PUT/DELETE consumido pelo front).
2. Registre a rota em `nexa_backend/urls.py`.
3. Se precisar de dados, adicione função em `db_accounts.py` ou `db_clients.py` (ou crie novo módulo `db_*.py`) usando `connection.cursor()`. Padrão: parameter binding com `%s`, **nunca** interpolação de string.
4. Se mudar schema, criar/adicionar SQL em `backend/sql/` (próximo número, ex.: `40_*.sql`) e registrar em `db_bootstrap.ensure_schema()`.
5. **Atualizar o schema OpenAPI** em `nexa_backend/views.py::openapi_schema_view` — adicionar o path, request body, response schemas e códigos de erro. O Swagger UI em `/api/docs` reflete essa mudança automaticamente.
6. Documentar o endpoint em [03-api-reference.md](./03-api-reference.md) e novos códigos de erro em [05-errors.md](./05-errors.md). Se for um novo módulo de domínio, criar arquivo dedicado em `DOCS/` (ex.: `12-<modulo>.md`).
7. Reiniciar o `runserver` se mudou SQL ou settings.

> **O schema OpenAPI é escrito à mão** — não há geração automática. Toda mudança em payload precisa ser refletida em três lugares: a view (`views.py`), o schema (`openapi_schema_view`) e esta doc.

### Snippet de view padrão

```python
@csrf_exempt
def my_view(request):
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method != "POST":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    data = _json_body(request)
    # valide campos com helpers existentes: _is_valid_email, _is_valid_cpf_cnpj etc.
    # toda query no repository: passar account_id e filtrar por ele
    response = JsonResponse({"ok": True})
    _no_store(response)
    return response
```

## Padrões de código

- **Validação defensiva**: sempre rejeitar control chars, tamanhos absurdos, payload não-dict.
- **SQL parametrizado**: sempre `%s` + lista de parâmetros. **Nunca** f-strings em SQL.
- **Multi-tenant**: `account_id` vem do JWT (`_account_id_from_bearer`), nunca do payload. Toda query filtra por ele.
- **Normalização antes de validar**: e-mail vira lowercase, CPF/CNPJ vira só dígitos, UF vira maiúscula, telefone formatado pra `(DD) NNNNN-NNNN`. Padrão em `views.py`.
- **Logging**: `logger = logging.getLogger("nexa.security")` e mensagens curtas, parametrizadas.
- **Senhas/tokens**: nunca aparecem em logs — `SensitiveDataFilter` ajuda, mas não confie sozinho.
- **Sem `print`** em código de produção.

## Testes

Ainda não há suíte de testes. Recomendação para começar:
- `pytest` + `pytest-django`
- Banco de testes separado (`POSTGRES_DB=nexa_test`)
- Fixtures que rodam `ensure_schema()` antes da suíte

## Troubleshooting

| Sintoma | Causa provável | Solução |
|---------|----------------|---------|
| `ConnectionRefusedError` na conexão com DB (nativo) | Postgres não está rodando | `docker compose up -d db` |
| `password authentication failed for user "nexa"` | `.env` divergente do compose | Conferir `POSTGRES_*` |
| `503 service_unavailable` em todas as rotas | DB caiu / conexão expirou | Reiniciar `db`; o front retenta automaticamente em `/api/auth/refresh` e `login` |
| `relation "clients" does not exist` | bootstrap não rodou | Reiniciar `backend` (no compose) ou rodar `runserver --noreload` |
| `Origin not permitted` (403 em `/api/auth/*`) | Origin do front fora de `CORS_ALLOWED_ORIGINS` | Adicionar no `.env` e reiniciar |
| `401 unauthorized` constante após refresh | Cookie não está sendo enviado | Confirmar `credentials: 'include'` no `fetch` e `Access-Control-Allow-Credentials: true` |
| Vite não detecta mudanças no container | polling desabilitado | Confirmar `CHOKIDAR_USEPOLLING=true`/`WATCHPACK_POLLING=true` no compose |
| `409 email_exists` ou `409 cpf_cnpj_exists` ao criar cliente | Índices únicos por conta | Verificar se já existe registro com mesmo email/documento na conta |
| `503 service_unavailable` em `/api/whatsapp/*` | `WHATSAPP_SHARED_SECRET` vazio em `settings` | Setar no `.env` e reiniciar |
| `503 not_connected` em `/api/whatsapp/send` | Sessão WA não pareada ou caiu | `docker compose logs whatsapp` → renovar pareamento via `/api/whatsapp/qr` |
| `502 whatsapp_gateway_unauthorized` | `WHATSAPP_SHARED_SECRET` divergente entre backend e whatsapp | Mesma var no `.env`, reiniciar **ambos** os containers |
| `502 whatsapp_service_unreachable` | Container `whatsapp` parou ou network errada | `docker compose ps`; confirmar `WHATSAPP_BAILEYS_BASE_URL` |

## Onde pedir ajuda

1. Procure por keyword neste `DOCS/`.
2. Leia o próprio `views.py` / `db_*.py` — são curtos e auto-explicativos.
3. Issues no repositório.
