# 13 — WhatsApp (Baileys)

> Integração não-oficial com WhatsApp via biblioteca [Baileys](https://github.com/WhiskeySockets/Baileys). Permite parear uma conta WhatsApp e usá-la como canal de atendimento: enviar mensagens a clientes e **registrar compras automaticamente** quando o cliente envia um comando.
>
> Microserviço Node em `whatsapp/`. Endpoints expostos pelo Django em `/api/whatsapp/*`. Comunicação entre os dois autenticada por **HMAC-SHA256** com `WHATSAPP_SHARED_SECRET`.
>
> **Não é a API oficial do WhatsApp Business.** Sujeito a banimentos pela Meta se usado abusivamente. Adequado para volumes baixos/médios em ambientes controlados.

## Arquitetura

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────────┐
│ Cliente final   │◄────┤ WhatsApp (Meta)  │◄────┤ Microserviço Node   │
│ no WhatsApp     │────►│                  │────►│ container whatsapp  │
└─────────────────┘     └──────────────────┘     │ porta 3001          │
                                                  │ auth_state/ (vol.)  │
                                                  └────────┬────────────┘
                                                           │  HMAC X-Nexa-Signature
                                                           │  POST /api/whatsapp/inbound  ← (inbound)
                                                           │  GET  /health, /qr           → (status, qr)
                                                           │  POST /send                  ← (envio)
                                                           ▼
                                                  ┌─────────────────────┐
                                                  │ Django (nexa-backend)│
                                                  │ /api/whatsapp/*     │
                                                  │ db_clients          │
                                                  └─────────────────────┘
```

## Componentes

### Microserviço Node (`whatsapp/`)

- `index.js` — Express + `@whiskeysockets/baileys` 6.7 + Pino
- `package.json` — só 3 deps
- `Dockerfile` — `node:20-alpine` + `apk add git` + `npm install --omit=dev` + `npm start`
- `auth_state/` — sessão WA pareada (gerada por `useMultiFileAuthState`). **Secreto.**

> **Por que `apk add --no-cache git` no Dockerfile?** Algumas dependências transitivas do Baileys são referenciadas como URLs git no `package-lock.json`. Sem `git` instalado, o `npm install` falha dentro do container (`node:20-alpine` não traz `git` por padrão). Se você mudar a base para `node:20` (Debian-based) ou trocar a dep que usa git URL, esta linha pode ser removida.

**Endpoints expostos** (rede interna):

| Método | Rota      | Auth                 | Descrição |
|--------|-----------|----------------------|-----------|
| `GET`  | `/health` | nenhuma              | `{ ok, state }` — state: `starting`, `connecting`, `open`, `close` |
| `GET`  | `/qr`     | nenhuma              | `{ qr }` — string QR para parear nova sessão; `null` quando já pareado |
| `POST` | `/send`   | HMAC `X-Nexa-Signature` | Envia mensagem; valida número com `sock.onWhatsApp`; aguarda ACK 4s |

**Reconexão**: ao receber `connection: "close"`, reconecta automaticamente **salvo** quando `lastDisconnect.error.output.statusCode === DisconnectReason.loggedOut` (logout explícito).

**Inbound**: ouvinte de `messages.upsert` — para cada mensagem 1:1 (ignora grupos `@g.us` e mensagens próprias), extrai o texto (conversation / extendedTextMessage / caption), e faz `POST` para `WHATSAPP_DJANGO_INBOUND_URL` com HMAC. Se a resposta tiver `replyText`, devolve no WhatsApp.

### Backend Django (`/api/whatsapp/*`)

4 endpoints implementados em `nexa_backend/views.py`:

| Método | Rota                       | Auth                  | Resumo |
|--------|----------------------------|-----------------------|--------|
| `POST` | `/api/whatsapp/inbound`    | HMAC `X-Nexa-Signature` | Recebe mensagens entrantes |
| `POST` | `/api/whatsapp/send`       | Bearer                | Envia mensagem via Baileys |
| `GET`  | `/api/whatsapp/status`     | Bearer                | Proxy para `/health` |
| `GET`  | `/api/whatsapp/qr`         | Bearer                | Proxy para `/qr` |

Detalhes de payload em [03-api-reference.md → WhatsApp](./03-api-reference.md#whatsapp).

## Fluxo: inbound

1. Cliente envia mensagem WhatsApp para o número pareado.
2. Microserviço captura via `messages.upsert`, extrai `from` (só dígitos), `text`, `messageId`, `timestamp`.
3. `POST WHATSAPP_DJANGO_INBOUND_URL` com body JSON + header `X-Nexa-Signature = hmac_sha256(SHARED_SECRET, raw_body)`.
4. Django (`whatsapp_inbound_view`):
   - Valida HMAC com `hmac.compare_digest` (timing-safe).
   - Valida campos (`from` ≤ 128 chars, `text` ≤ 4000 chars, sem control chars).
   - **Resolve cliente** via `get_client_by_phone(account_id=WHATSAPP_DEFAULT_ACCOUNT_ID, phone_digits=from)`.
   - Se **não encontrar** → `replyText` pedindo cadastro.
   - Se **encontrar**: tenta parsear comando de pedido (`_parse_amount_cents`).
5. Microserviço lê `result.data.replyText` e, se presente, envia de volta no WhatsApp.

### Parser de comando

Regex: `(?i)\b(?:pedido|comprar|compra)\s+(\d+(?:[.,]\d{1,2})?)\b`

Exemplos válidos:
- `pedido 120` → 12000 centavos
- `pedido 120,50` → 12050 centavos
- `Pedido 120.50` → 12050 centavos
- `quero comprar 99,90 reais` → 9990 centavos

Limites: `cents` entre `0` e `10_000_000_000` (R$ 100.000.000).

Quando matcha, cria `client_purchase`:
- `amount_cents = cents`
- `notes = "WhatsApp: " + text` (truncado em 500 chars)
- `purchased_at = now()`
- Side effects automáticos em `clients`: `total_spend_cents += amount`, `last_contact_at = max(...)`.

Resposta de confirmação:
```
Pedido registrado, João.
Valor: R$ 120,50
Código: #17
```

> **Importante**: o cliente continua recebendo `replyText` mesmo quando não tem cadastro (orientação para procurar a equipe) ou quando o texto não vira pedido (orientação de uso). **Nunca silencia**.

## Fluxo: send (operador → cliente)

1. Operador no front (rota `/whatsapp`) digita destino e mensagem.
2. `POST /api/whatsapp/send` com Bearer.
3. Django valida payload (`to` 8–15 dígitos, `text` 1–2000 chars).
4. Django chama `GET /health` no microserviço — `502` se inalcançável, `503` se `state != "open"`.
5. Django chama `POST /send` com HMAC. Microserviço:
   - Verifica HMAC.
   - Confere se número existe no WhatsApp (`sock.onWhatsApp`) → `400 not_on_whatsapp` se não.
   - Envia mensagem; aguarda ACK 4s (`waitForAck`).
6. Resposta no Django mapeia para códigos semânticos (ver [05-errors.md → WhatsApp](./05-errors.md#whatsapp)).

Resposta de sucesso típica:
```json
{ "ok": true, "delivery": "sent", "messageId": "ABC...", "ack": 2 }
```

## Configuração

Variáveis necessárias (ver [06-environment.md](./06-environment.md)):

| Variável                       | Onde lê                       | Default |
|--------------------------------|-------------------------------|---------|
| `WHATSAPP_SHARED_SECRET`       | backend **e** microserviço    | vazio (módulo desligado) |
| `WHATSAPP_BAILEYS_BASE_URL`    | backend                       | `http://localhost:3001` (compose: `http://whatsapp:3001`) |
| `WHATSAPP_DEFAULT_ACCOUNT_ID`  | backend                       | `1` |
| `WHATSAPP_DJANGO_INBOUND_URL`  | microserviço                  | `http://localhost:8000/api/whatsapp/inbound` (compose: `http://backend:8000/api/whatsapp/inbound`) |
| `WHATSAPP_PORT`                | microserviço                  | `3001` |
| `WHATSAPP_AUTH_STATE_DIR`      | microserviço                  | `./auth_state` (no compose, mapeado para volume `nexa_whatsapp_auth`) |

> Quando `WHATSAPP_SHARED_SECRET` é vazio no Django, **todos** os 4 endpoints `/api/whatsapp/*` retornam `503 service_unavailable`. Forma de "feature flag" sem código adicional.

## Pareamento inicial

```bash
docker compose up -d whatsapp
docker compose logs -f whatsapp     # ou: curl http://localhost:3001/qr
```

Cole a string QR em qualquer renderizador (ou abra `/whatsapp` no front — ele já renderiza usando a lib `qrcode`, com `@types/qrcode` instalado em dev). No celular: WhatsApp → Configurações → Aparelhos conectados → Conectar aparelho.

Sessão fica em `auth_state/` (volume `nexa_whatsapp_auth`). Persiste entre restarts. Só perde com `docker compose down -v` ou apagando o volume.

## Pendência crítica: multi-tenant

`whatsapp_inbound_view` usa um **único** `WHATSAPP_DEFAULT_ACCOUNT_ID` para resolver clientes. **Implicação**: hoje a integração WhatsApp é **mono-tenant**. Funciona perfeitamente para um único negócio rodando o Nexa, mas quebra se múltiplas contas tentarem usar a integração simultaneamente — todos os clientes seriam procurados sob o mesmo `account_id`.

Caminhos possíveis para resolver:

1. **Vincular sessão WA → account**: cada conta Nexa pareia sua própria sessão Baileys. Implica múltiplos `auth_state/` (um por account) e múltiplas conexões simultâneas no microserviço, ou um microserviço por account.
2. **Mapear número-do-bot → account**: detectar qual número WhatsApp recebeu a mensagem (`sock.user.id` no momento do inbound) e usar isso como chave. Funciona se cada account tiver seu próprio bot.
3. **Cliente compartilhado**: aceitar que `clients.phone` pode existir em várias contas e o WhatsApp só atende uma ("conta master"). Solução mais simples mas limita o produto.

Decisão pendente.

## Pendências menores

- **HMAC do Node em constant-time** (hoje usa `!==`); usar `crypto.timingSafeEqual` quando comprimentos batem.
- **Índice de expressão** em `regexp_replace(phone, '\D', '', 'g')` para acelerar `get_client_by_phone` quando o volume crescer.
- **Idempotência**: se o microserviço re-entregar a mesma mensagem (`messageId` igual) após restart, hoje vamos registrar a compra duas vezes. Adicionar tabela `whatsapp_processed_messages(message_id PK)` ou checar `client_purchases.notes` contendo `messageId`.
- **Rate-limiting** de `/api/whatsapp/send` para evitar burst que dispare ban da Meta.
- **Logs estruturados** com `nexa.security`: `whatsapp_inbound`, `whatsapp_send`, `whatsapp_match_purchase`, `whatsapp_unmatched_client`.
- **`SensitiveDataFilter`** não cobre `WHATSAPP_SHARED_SECRET` nem conteúdo de `auth_state` — adicionar regex.
- **Recuperação de senha / 2FA do WhatsApp** quando a Meta exige reverificação: hoje o microserviço só reconecta; não há fluxo de UI para situações que pedem código.
- **Migração para a API oficial WhatsApp Business** quando o produto ficar comercial — Baileys é cinza-legal e pode quebrar a qualquer momento.

## Segurança operacional

Pontos a observar antes de produção:

- **Não expor a porta 3001 publicamente.** Em compose dev é OK; em prod, remova `ports` do serviço `whatsapp` e deixe só a rede interna.
- **Auth state é credencial.** Tratar o volume `nexa_whatsapp_auth` como secret. Backup cifrado, acesso restrito.
- **Banimento**: a Meta detecta automação não-oficial. Volumes altos, mensagens repetitivas, envios sem interação prévia → ban. Use com moderação.
- **Conteúdo das mensagens vai para o banco.** Notes das compras contêm o texto bruto do cliente. Considerar PII e LGPD ([10-privacy-lgpd.md](./10-privacy-lgpd.md)).
