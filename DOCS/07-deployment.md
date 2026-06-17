# 07 — Deploy & Infraestrutura

## Ambientes (sugestão)

| Ambiente   | URL (sugerida)               | DEBUG | Auto-deploy |
|------------|------------------------------|-------|-------------|
| Local      | `http://localhost:8000` (API) / `http://localhost:5173` (web) | true  | —           |
| Staging    | `https://api.stg.nexa.com`   | false | a definir   |
| Produção   | `https://api.nexa.com`       | false | manual      |

## Dev local — Docker compose (caminho recomendado)

`docker-compose.yml` na raiz do repo sobe **db + gateway + serviços + front-end + whatsapp**:

```yaml
services:
  db:
    image: postgres:16
    container_name: nexa-postgres
    ports: ["65091:5432"]
    environment:
      POSTGRES_DB: nexa
      POSTGRES_USER: nexa
      POSTGRES_PASSWORD: nexa
    volumes:
      - nexa_postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U nexa -d nexa"]
      interval: 5s
      timeout: 5s
      retries: 10

  gateway:
    image: nginx:alpine
    container_name: nexa-gateway
    ports: ["8000:80"]
    volumes:
      - ./gateway/nginx.conf:/etc/nginx/nginx.conf:ro
    depends_on:
      - core-service
      - product-service

  core-service:
    build: { context: ./services/core, dockerfile: Dockerfile }
    container_name: nexa-core-service
    env_file: [./.env]
    environment:
      POSTGRES_HOST: db
      POSTGRES_PORT: "5432"
    depends_on:
      db: { condition: service_healthy }
    volumes:
      - ./services/core:/app

  product-service:
    build: { context: ./services/products, dockerfile: Dockerfile }
    container_name: nexa-product-service
    env_file: [./.env]
    environment:
      POSTGRES_HOST: db
      POSTGRES_PORT: "5432"
    depends_on:
      db: { condition: service_healthy }
    volumes:
      - ./services/products:/app

  front-end:
    build: { context: ./front-end, dockerfile: Dockerfile }
    container_name: nexa-front-end
    environment:
      VITE_API_BASE_URL: http://localhost:8000
      CHOKIDAR_USEPOLLING: "true"
      WATCHPACK_POLLING: "true"
    ports: ["5173:5173"]
    depends_on: [gateway]
    volumes:
      - ./front-end:/app
      - /app/node_modules        # mantém node_modules do container

  whatsapp:
    build: { context: ./whatsapp, dockerfile: Dockerfile }
    container_name: nexa-whatsapp
    env_file: [./.env]
    environment:
      WHATSAPP_DJANGO_INBOUND_URL: http://core-service:8000/api/whatsapp/inbound
      WHATSAPP_PORT: "3001"
    ports: ["3001:3001"]
    depends_on: [core-service]
    volumes:
      - ./whatsapp:/app
      - nexa_whatsapp_auth:/app/auth_state   # SECRETO — preserva sessão WA pareada
      - /app/node_modules

volumes:
  nexa_postgres_data:
  nexa_whatsapp_auth:
```

### Subindo

```bash
cp .env.example .env             # se ainda não fez
# Configure WHATSAPP_SHARED_SECRET no .env antes (senão /api/whatsapp/* dão 503)
docker compose up -d
docker compose logs -f core-service  # acompanha bootstrap (ensure_schema)
docker compose logs -f whatsapp  # acompanha QR de pareamento na primeira subida
```

- API (via gateway): `http://localhost:8000` (API)
- Front:   `http://localhost:5173`
- Postgres: porta `65091` no host (`localhost:65091`), `db:5432` na rede do compose.
- WhatsApp Baileys: porta `3001` no host (apenas para health/qr; `/send` exige HMAC).

### Notas

- O `core-service` e o `product-service` fazem **hot reload** com volume montado (`./services/...:/app`) e `runserver 0.0.0.0:8000`.
- O `front-end` tem `CHOKIDAR_USEPOLLING/WATCHPACK_POLLING=true` para que o Vite detecte mudanças de arquivo via volume mount (FS bind no Windows/macOS não dispara `inotify` confiavelmente).
- `node_modules` do front usa um **volume anônimo** (`/app/node_modules`) para não sobrescrever o que foi instalado no `npm ci` da imagem.
- Os serviços recebem as variáveis do `.env` via `env_file`. **Importante**: o compose sobrescreve `POSTGRES_HOST=db` e `POSTGRES_PORT=5432` (rede interna), independentemente do que está no `.env`.

## Dockerfiles

### `services/core/Dockerfile`

```dockerfile
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt
COPY . /app
EXPOSE 8000
CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]
```

> **Para produção** trocar `runserver` por `gunicorn nexa_backend.wsgi:application -b 0.0.0.0:8000 -w 4` e rodar `python manage.py collectstatic --noinput && ensure_schema()` no `entrypoint`.

### `front-end/Dockerfile`

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json /app/
RUN npm ci
COPY . /app
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]
```

> **Para produção** usar build estático: `npm run build` → servir `dist/` em **nginx/Caddy** (multi-stage Dockerfile recomendado).

## Migrations / Schema

- Tabelas internas do Django: `python manage.py migrate`.
- Schema do domínio: `ensure_schema()` (idempotente). Roda no `runserver` e, no container, na primeira request após o boot. Aplica em ordem:
  1. `sql/00_extensions.sql`
  2. `sql/10_accounts.sql`
  3. `sql/20_accounts_functions.sql`
  4. `sql/30_clients.sql`
  5. `sql/40_products.sql`
  6. `sql/50_inventory.sql`
- Para uma nova tabela / coluna, adicionar `CREATE TABLE IF NOT EXISTS` / `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` em um arquivo numerado (`60_*.sql`) e registrar em `db_bootstrap.ensure_schema()`.
- Remoções e renames precisam de planejamento (sem migrate "para baixo" automático).

## Checklist de produção

- [ ] `DJANGO_DEBUG=false`
- [ ] `DJANGO_SECRET_KEY` único, ≥ 50 chars (gere com `python -c "import secrets; print(secrets.token_urlsafe(64))"`)
- [ ] `DJANGO_ALLOWED_HOSTS` com o domínio real
- [ ] `DJANGO_CSRF_TRUSTED_ORIGINS` configurado (`https://app.nexa.com`)
- [ ] `CORS_ALLOWED_ORIGINS` restrito ao domínio do front
- [ ] `DATA_ENCRYPTION_KEY` setado e backupeado em secret manager separado
- [ ] Postgres atrás de rede privada, com TLS
- [ ] Backups automáticos do Postgres (`pg_dump` diário + WAL contínuo para PITR)
- [ ] Substituir `runserver` por `gunicorn` (≥ 2 workers, regra `2*CPU + 1`)
- [ ] Substituir `vite dev` por **build estático** servido por nginx
- [ ] Reverse proxy (nginx/ALB) com TLS terminator
- [ ] `X-Forwarded-Proto: https` propagado → `DJANGO_SECURE_PROXY_SSL_HEADER=true`
- [ ] `DJANGO_SECURE_SSL_REDIRECT=true`, HSTS 1 ano + preload (cuidado: irreversível por TTL)
- [ ] Coleta de logs estruturados (stdout → driver do orquestrador → Loki/CloudWatch)
- [ ] Healthcheck do orquestrador apontando para `GET /api/health`
- [ ] Verificar que `503 service_unavailable` está sendo capturado/alertado quando o DB cai
- [ ] `WHATSAPP_SHARED_SECRET` gerado por ambiente (≥ 48 chars) e armazenado em secret manager
- [ ] Se usando IA: `GROQ_API_KEY` (e opcionalmente `OPENAI_API_KEY`) configurados em secret manager
- [ ] Se usando IA: `AI_SERVICE_BASE_URL` apontando para o container/serviço do `ai_service`
- [ ] Volume do `auth_state` do WhatsApp **com backup** (perda = repareamento manual via QR; é literalmente a sessão WA)
- [ ] Porta 3001 do microserviço WhatsApp **NÃO** exposta publicamente — apenas na rede interna. Em prod, remover `ports: ["3001:3001"]` ou colocar atrás de WAF

## Observabilidade

Hoje:
- **Logs**: logger Python padrão configurado em `settings.LOGGING`. Handler `console` com `SensitiveDataFilter` (mascara senha, accessToken, Bearer, cookie e parte de e-mails). Loggers: `nexa.security`, `django.request`, `django.server`.
- **Métricas / tracing**: ainda não. Quando adicionar, sugestão: OpenTelemetry → OTLP → Tempo/Jaeger; Prometheus + Grafana para RED metrics.
- **Erros**: ainda não há Sentry. `api_error` e `api_unavailable` são logados com `logger.exception` no `ApiExceptionMiddleware`.

## Backup & DR

- Postgres em volume `nexa_postgres_data` em dev. Em produção, usar instância gerenciada (RDS/Cloud SQL) com snapshot diário + retenção mínima de 30 dias.
- Restore drill trimestral.
- **Cuidado especial com `DATA_ENCRYPTION_KEY`**: perdê-la inutiliza `company_enc` em todos os backups. Guardar em local separado dos backups do banco.
