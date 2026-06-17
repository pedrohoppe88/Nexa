# 05 — Códigos de erro

## Formato real

O backend usa um formato compacto, espelhando `nexa_backend/views.py` e o `ApiExceptionMiddleware`:

```json
{ "error": "<code>" }
```

Alguns erros carregam campos adicionais (ex.: throttle):

```json
{ "error": "too_many_attempts", "retryAfterSeconds": 837 }
```

> **Sem `message`, sem `details`, sem `requestId`.** Mensagens amigáveis em pt-BR são responsabilidade do front-end, mapeando o `code` para texto. Para depurar, use os logs do servidor (filtrados por `nexa.security`).

## Status codes em uso

| HTTP | Onde acontece                                       |
|------|-----------------------------------------------------|
| 200  | sucesso geral                                       |
| 201  | criação (`POST /api/clients`, `POST /api/clients/:id/purchases`) |
| 204  | preflight `OPTIONS` da `CorsMiddleware`             |
| 400  | validação de payload e regras de negócio (consent)  |
| 401  | autenticação/credenciais                            |
| 403  | Origin não permitido (e `PermissionDenied`)         |
| 404  | `Http404` em rotas `/api/*` + recursos inexistentes |
| 405  | método HTTP errado                                  |
| 409  | conflito (e-mail ou CPF/CNPJ duplicado)             |
| 429  | throttle de login                                   |
| 500  | exceção não tratada em `/api/*` (logada com stacktrace) |
| 503  | DB indisponível (`OperationalError`/`InterfaceError`) |

## Tabela de códigos

### Auth
| HTTP | `error` code           | Endpoint(s)                | O que significa |
|------|------------------------|----------------------------|-----------------|
| 400  | `invalid_payload`      | `register`, `login`, etc.  | Campo ausente/malformado/control chars/tamanho |
| 400  | `weak_password`        | `register`                 | Senha não atende `_is_strong_password` |
| 400  | `consent_required`     | `register`                 | `termsAccepted`/`privacyAccepted` ≠ `true` |
| 400  | `register_failed`      | `register`                 | Erro inesperado na criação (não-conflict) |
| 401  | `unauthorized`         | `refresh`, `me`, etc.      | Token ausente/inválido/expirado, ou refresh revogado |
| 401  | `invalid_credentials`  | `login`, `delete`          | Credenciais erradas |
| 403  | `forbidden`            | `/api/auth/*`              | Origin fora de `CORS_ALLOWED_ORIGINS`; ou `PermissionDenied` |
| 405  | `method_not_allowed`   | qualquer endpoint          | Método HTTP errado |
| 409  | `email_exists`         | `register`                 | E-mail já cadastrado |
| 429  | `too_many_attempts`    | `login`                    | Lockout ativo; ver `retryAfterSeconds` |

### Clients / Purchases
| HTTP | `error` code           | Endpoint(s)                | O que significa |
|------|------------------------|----------------------------|-----------------|
| 400  | `invalid_payload`      | `POST/PUT` clients, `POST purchases` | Falhou em alguma validação (CPF/CNPJ, CEP, UF, tipo, `amountCents`, etc.) |
| 401  | `unauthorized`         | todos                      | Bearer ausente/inválido |
| 404  | `not_found`            | `GET/PUT/DELETE :id`, purchases | Cliente ou compra inexistente para a conta |
| 405  | `method_not_allowed`   | todos                      | |
| 409  | `email_exists`         | `POST/PUT clients`         | Conflito no índice `clients_account_email_uidx` |
| 409  | `cpf_cnpj_exists`      | `POST/PUT clients`         | Conflito no índice `clients_account_cpf_cnpj_uidx` |

### Products
| HTTP | `error` code           | Endpoint(s)                | O que significa |
|------|------------------------|----------------------------|-----------------|
| 400  | `invalid_payload`      | `POST/PUT /api/products[/:id]` | Falhou em alguma validação (`name` curto/longo, `sku` fora do regex, `barcode` com não-dígitos, `unit` fora do enum, `priceCents`/`costCents` fora de range, `stockQuantity`/`stockMin` inválidos) |
| 401  | `unauthorized`         | todos                      | |
| 404  | `not_found`            | `GET/PUT/DELETE /api/products/:id` | Produto inexistente para a conta |
| 405  | `method_not_allowed`   | todos                      | |
| 409  | `sku_exists`           | `POST/PUT /api/products[/:id]` | Conflito no índice `products_account_sku_uidx` (case-insensitive) |
| 409  | `barcode_exists`       | `POST/PUT /api/products[/:id]` | Conflito no índice `products_account_barcode_uidx` |

### Sales / Dashboard
| HTTP | `error` code           | Endpoint(s)                | O que significa |
|------|------------------------|----------------------------|-----------------|
| 400  | `invalid_payload`      | `GET /api/sales`           | `q` > 120 chars ou com control chars; `clientId` não-inteiro ou ≤ 0; `limit`/`offset` não-inteiros; `from`/`to` não-ISO ou > 40 chars |
| 401  | `unauthorized`         | sales, dashboard           | Bearer ausente/inválido |
| 405  | `method_not_allowed`   | sales, dashboard           | Apenas `GET` |
| 503  | `service_unavailable`  | sales, dashboard           | DB indisponível |

### WhatsApp
| HTTP | `error` code                    | Endpoint(s)                     | O que significa |
|------|----------------------------------|---------------------------------|-----------------|
| 400  | `invalid_payload`               | `inbound`, `send`               | Campo fora dos limites / contém control chars |
| 400  | `not_on_whatsapp`               | `send`                          | Número não existe no WhatsApp (resposta do Baileys) |
| 401  | `unauthorized`                  | `inbound`                       | HMAC ausente ou não bate com `WHATSAPP_SHARED_SECRET` |
| 401  | `unauthorized`                  | `send`, `status`, `qr`          | Bearer ausente/inválido |
| 405  | `method_not_allowed`            | todos                           | |
| 502  | `whatsapp_service_unreachable`  | `send`                          | Microserviço Baileys não respondeu ao `/health` |
| 502  | `whatsapp_gateway_unauthorized` | `send`                          | Baileys rejeitou HMAC do Django (segredos divergentes) |
| 502  | `bad_gateway`                   | `send`, `status`, `qr`          | Falha upstream genérica |
| 503  | `not_connected`                 | `send`                          | Sessão WhatsApp não está pareada (`state != "open"`) |
| 503  | `service_unavailable`           | todos                           | `WHATSAPP_SHARED_SECRET` ausente em `settings` |

### Privacidade
| HTTP | `error` code           | Endpoint(s)                | O que significa |
|------|------------------------|----------------------------|-----------------|
| 400  | `invalid_payload`      | `consents`, `delete`       | |
| 401  | `unauthorized`         | `consents`, `delete`       | |
| 401  | `invalid_credentials`  | `delete`                   | Reauth de senha falhou |
| 405  | `method_not_allowed`   | `consents`, `delete`       | |

### Genéricos
| HTTP | `error` code           | Origem                     | O que significa |
|------|------------------------|----------------------------|-----------------|
| 404  | `not_found`            | `ApiExceptionMiddleware` (Http404) | Rota `/api/*` desconhecida ou recurso ausente |
| 403  | `forbidden`            | `ApiExceptionMiddleware` (`PermissionDenied`) | |
| 500  | `server_error`         | `ApiExceptionMiddleware`   | Exception não tratada — stacktrace nos logs (`api_error`) |
| 503  | `service_unavailable`  | `ApiExceptionMiddleware` (`OperationalError`/`InterfaceError`) | DB caiu ou conexão quebrou — stacktrace nos logs (`api_unavailable`) |

## Middleware de erros

`ApiExceptionMiddleware` (em `nexa_backend/middleware.py`) só intercepta rotas `/api/*`:

```python
def __call__(self, request):
    try:
        return self.get_response(request)
    except Exception as exc:
        if not request.path.startswith("/api/"):
            raise
        if isinstance(exc, Http404):
            return JsonResponse({"error": "not_found"}, status=404)
        if isinstance(exc, PermissionDenied):
            return JsonResponse({"error": "forbidden"}, status=403)
        if isinstance(exc, (OperationalError, InterfaceError)):
            logger.exception("api_unavailable method=%s path=%s", request.method, request.path)
            return JsonResponse({"error": "service_unavailable"}, status=503)
        logger.exception("api_error method=%s path=%s", request.method, request.path)
        return JsonResponse({"error": "server_error"}, status=500)
```

Rotas fora de `/api/` (ex.: `/admin/`) seguem o handler padrão do Django.

## Retry no cliente

`front-end/src/context/AuthContext.tsx` define `ApiRequestError` + `postJson(..., { retries })`:

- Retenta quando o erro for **5xx**, código `server_error` / `service_unavailable`, **ou** um `TypeError` (falha de rede).
- Backoff exponencial: `delay = 250ms * 2^attempt`.
- Usado em:
  - `/api/auth/refresh` na inicialização do app → `retries: 2` (sobrevive ao boot do backend logo após `docker compose up`).
  - `/api/auth/login` → `retries: 1`.

Demais chamadas (clientes, etc.) não retentam automaticamente por padrão — a UI escolhe.

## Roteamento por código no front

Páginas autenticadas (`Dashboard`, `Clients`, `Products`, `Sales`, `WhatsApp`) e o fluxo de auth (`Login`, `Register`) inspecionam o status HTTP do erro e decidem entre **navegar para uma página de status** ou **mostrar mensagem inline**:

| Status HTTP | Comportamento na UI |
|-------------|---------------------|
| `401`       | `handleSessionExpired()` → `logout()` + redirect para `/login` |
| `403`       | Em rotas autenticadas: tratado como **sessão expirada** (`handleSessionExpired()`); a página `/status/403` continua acessível diretamente para deep-link |
| `429`       | Mantém na página atual e mostra mensagem inline: "Muitas requisições. Aguarde alguns instantes e tente novamente." |
| `503`       | `navigate('/status/503', { replace: true, state: { from: location.pathname + location.search } })` |
| `>= 500`    | `navigate('/status/<code>', { replace: true, state: { from: ... } })` (502, 504, etc.) |
| `4xx` específico (`weak_password`, `consent_required`, `sku_exists`, etc.) | Mensagem inline contextual no formulário |

> **Mudança recente**: antes, `403` em rotas autenticadas levava o usuário para `/status/403`. Hoje é interpretado como "sessão sem permissão" e dispara logout — comportamento equivalente ao `401`. Isso simplifica o fluxo do usuário (não fica preso em uma tela de erro sem ação) e cobre o caso em que o token ainda é válido mas perdeu permissão por algum motivo.

A página de destino é `front-end/src/pages/Status.tsx`, que renderiza o layout `ErrorScreen` + ilustração `CatErrorArt` com o número grande do código atrás. As mensagens por código vivem na tabela `COPY` dentro desse arquivo — único lugar a editar quando a cópia mudar.

### Retry inteligente em `/status/<code>`

O botão "Tentar novamente" não é um `window.location.reload()` cego. Quando o código é retentável (`429`, `5xx`), `Status.tsx` faz `GET /api/health` antes:

- **Backend respondeu 200**: navega de volta para `state.from` (a rota onde o erro aconteceu, com query string preservada) — ou `/` se `from` estiver ausente/inválido.
- **Backend respondeu não-200 ou rede falhou**: redireciona para `/status/503` (estado conhecido).

O `state.from` vem do `navigate('/status/<code>', { replace: true, state: { from: location.pathname + location.search } })` que cada página chama. Validações em `Status.tsx`:

- Precisa começar com `/`
- Não pode começar com `/status` (evita loop de redirect)
- Senão, cai no `/`

### Erros de render (não-HTTP)

Erros lançados durante o render React caem no `ErrorBoundary` global (em `App.tsx`), que mostra a tela `500` com botões "Ir para o início" e "Recarregar". O erro original é logado via `console.error("UI crashed:", error, info)` — em produção, plugar Sentry aqui.

### Backend indisponível

Antes mesmo das rotas autenticadas, `App.tsx` faz `GET /api/health` no boot. Enquanto resposta:
- `checking` → loader minimalista (logo + spinner)
- `down` → `ErrorScreen` 503 com botão "Tentar novamente" e card de tips no rodapé; refaz health-check a cada 15s automaticamente
- `ok` → renderiza as rotas dentro do `ErrorBoundary`

## Boas práticas

1. **Nunca vazar detalhes internos**. A view só devolve o `error` code; mensagens descritivas ficam nos logs.
2. **Sempre logar** as falhas de auth importantes (já feito em `views.py`):
   - `register_conflict`, `register_failed`, `register_success`
   - `login_failed`, `login_rate_limited`, `login_lockout`, `login_success`
   - `account_delete_denied`, `account_delete_requested`, `account_deleted`
   - `refresh_rejected`, `logout`
3. **Mapeamento no front**: idealmente uma tabela `code → mensagem pt-BR` num único lugar.
4. **Códigos são contrato.** Renomeá-los quebra o front — exige mudança coordenada.

## Pendências conhecidas

- Não há `requestId` propagado entre app/log/cliente. Útil para suporte; ver issue futura.
- Não há mensagens i18n no payload; tudo passa pelo front.
- `clients_*` ainda não emitem logs estruturados como auth.
