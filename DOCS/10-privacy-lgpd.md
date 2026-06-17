# 10 — Privacidade & LGPD

> Implementação em `views.py` (`/api/privacy/*`) + `db_accounts.py` (`set_account_consents`, `get_account_consents`, `delete_account`).
> Schema em `accounts` (colunas `terms_*`, `privacy_*`, `marketing_opt_in*`).

## Consentimentos versionados

Ao criar conta ou aceitar termos, gravamos **um snapshot da versão do documento aceito**, não apenas um booleano. Isso permite saber **exatamente qual versão** o usuário aceitou e quando.

Colunas em `public.accounts`:

| Coluna                 | Tipo          | O que registra |
|------------------------|---------------|----------------|
| `terms_version`        | `text`        | Cópia de `settings.TERMS_VERSION` no momento do aceite |
| `terms_accepted_at`    | `timestamptz` | Quando aceitou |
| `privacy_version`      | `text`        | Cópia de `settings.PRIVACY_POLICY_VERSION` no momento do aceite |
| `privacy_accepted_at`  | `timestamptz` | Quando aceitou |
| `marketing_opt_in`     | `boolean`     | Opt-in para comunicações de marketing |
| `marketing_opt_in_at`  | `timestamptz` | Última mudança de opt-in |

Versões vivem em `settings.py`:

```python
TERMS_VERSION = os.environ.get("TERMS_VERSION", "2026-05-25").strip()
PRIVACY_POLICY_VERSION = os.environ.get("PRIVACY_POLICY_VERSION", "2026-05-25").strip()
```

> **Política**: ao publicar um novo termo, **incremente a versão** (recomendado: `YYYY-MM-DD`). O front compara `consents.termsVersion` com a versão atual e, se divergir, exibe a tela de re-aceite.

## Endpoints

| Método | Rota                       | Descrição |
|--------|----------------------------|-----------|
| GET    | `/api/privacy/consents`    | Retorna consentimentos atuais |
| POST   | `/api/privacy/consents`    | Atualiza consentimentos (cada campo é opcional) |
| POST   | `/api/privacy/delete`      | Apaga a conta (exige senha) |

Detalhes em [03-api-reference.md](./03-api-reference.md).

## Direito ao esquecimento — exclusão de conta

`POST /api/privacy/delete` exige `Authorization: Bearer` + `{ "password": "..." }` no body. O fluxo:

1. Valida o access token.
2. Carrega `email` da conta.
3. Reautentica a senha (proteção contra "shoulder surfing" / sessão sequestrada).
4. Em sucesso: chama `db_accounts.delete_account(account_id)`:
   - `DELETE` em `refresh_tokens` da conta (também cobertos por `ON DELETE CASCADE`, mas é explícito).
   - `DELETE` em `accounts`.
   - **`ON DELETE CASCADE` propaga para `clients` e `client_purchases`** — todo o histórico do usuário desaparece.
   - `DELETE` em `login_throttles` para aquele email (evita reter o identifier).
5. Cookie `nexa_refresh` é limpo.
6. Eventos logados em `nexa.security` (`account_delete_requested`, `account_deleted`).

> **Hard delete**, não soft. Não há "lixeira" de 30 dias. Decisão LGPD-first.
> O CASCADE garante que **nenhum dado de cliente cadastrado** sobrevive à exclusão da conta-mãe.

## Dados pessoais armazenados

### Conta do usuário (`accounts`)

| Campo            | Sensibilidade | Armazenamento |
|------------------|---------------|---------------|
| `email`          | identificador direto | plain (`citext`, indexado UNIQUE) |
| `name`           | identificador direto | plain |
| `company`        | identificador indireto | criptografado AES-256 (em `company_enc`) quando `DATA_ENCRYPTION_KEY` setado; senão plain |
| `password_hash`  | credencial | bcrypt cost 12 (irreversível) |
| `last_login_at`  | telemetria | timestamp |
| `created_at`     | telemetria | timestamp |
| Throttles        | telemetria (e-mail) | linha temporária em `login_throttles`, apagada em sucesso/delete |

### Clientes cadastrados pelo usuário (`clients`)

> Aqui o usuário é **controlador** dos dados de terceiros (seus próprios clientes). Implicações LGPD reais — pode ser necessário um DPA com o cliente final.

| Campo                            | Sensibilidade | Armazenamento |
|----------------------------------|---------------|---------------|
| `name`, `email`, `phone`         | identificador direto | plain |
| `cpf_cnpj`                       | identificador direto / fiscal | plain (só dígitos) — **ainda não criptografado**; ver [pendência](#pendências) |
| `birth_date`                     | sensível | plain |
| `cep`, `address_*`, `city`, `state` | localização | plain |
| `social`, `preferences`          | comportamental | plain (`jsonb`) |
| `last_contact_at`, `total_spend_cents` | telemetria | |

### Compras (`client_purchases`)

| Campo           | Sensibilidade | Armazenamento |
|-----------------|---------------|---------------|
| `amount_cents`  | transacional | plain |
| `purchased_at`  | telemetria | |
| `notes`         | livre | plain (≤ 500 chars) — **inclui o texto bruto da mensagem WhatsApp** quando a compra é registrada pelo bot (`notes = "WhatsApp: <texto>"`). Considerar revisar PII em conteúdo livre. |

### Sessão WhatsApp (`whatsapp/auth_state/`)

| Item              | Sensibilidade | Onde |
|-------------------|---------------|------|
| Pair key, signed identity, sender keys, sessions | credencial / **identidade da conta WA** | volume `nexa_whatsapp_auth` no container |

> Não é "dado pessoal do usuário" no sentido LGPD clássico, mas é uma **credencial de identidade**. Vazamento permite enviar mensagens pela conta WhatsApp pareada e ler tudo que ela receber. Tratar como secret de produção.

> **Logs**: contêm IP em `nexa.security`, e-mails parcialmente mascarados pelo `SensitiveDataFilter`.

## Criptografia de "company" no banco

Quando `DATA_ENCRYPTION_KEY` é definido no ambiente:

- Insert: `public.create_account(..., enc_key)` chama `public.encrypt_text_aes256(company, enc_key)` e grava em `company_enc bytea`. A coluna `company` plain fica `NULL`.
- Leitura: `get_account_by_id` faz `pgp_sym_decrypt(company_enc, enc_key)` transparente.
- Sem a chave: `company_enc` é inutilizável (e backups que vazem o banco **não** expõem o valor).

> **Atenção**: perda da chave = dado irrecuperável. Guarde em **secret manager separado** dos backups do banco.

## Logs e PII

Ver [09-security.md → masking de logs](./09-security.md#masking-de-logs-sensitivedatafilter):

- Senhas → `***`
- Access tokens / Bearer → `***`
- Cookie `nexa_refresh` → `***`
- E-mails → `an***@empresa.com`

## Direitos do titular (LGPD Art. 18)

Mapa de como cada direito é atendido hoje:

| Direito                              | Como atender |
|--------------------------------------|--------------|
| **Confirmação da existência**        | login + `GET /api/auth/me` |
| **Acesso aos dados**                 | `GET /api/auth/me` + `GET /api/privacy/consents` (entrega completa quanto ao que armazenamos) |
| **Correção de dados**                | ainda não há endpoint; fazer via suporte / admin Django |
| **Anonimização / bloqueio**          | parcial — temos `is_active=false` (não exposto via API ainda) |
| **Eliminação**                       | `POST /api/privacy/delete` |
| **Portabilidade**                    | ainda não — exportar JSON em endpoint dedicado é um próximo passo |
| **Revogação de consentimento**       | `POST /api/privacy/consents` com `marketingOptIn=false` |
| **Informação sobre compartilhamento**| nada é compartilhado com terceiros hoje |

## Retenção

- Conta deletada → linhas apagadas no ato.
- Refresh tokens revogados ficam na tabela para auditoria (não contém PII além do `account_id`).
- Logs de aplicação: política a definir (recomendado: 90 dias quente + arquivo cifrado por 1 ano).

## Pendências

- Endpoint de **exportação** dos dados pessoais (JSON) para atender portabilidade — incluir `accounts`, `clients`, `client_purchases`.
- Endpoint de **correção** de `name`/`email`/`company` da própria conta (hoje só via admin). Clientes já podem ser editados via `PUT /api/clients/:id`.
- **Criptografar `cpf_cnpj` e `birth_date`** em `clients` (`pgp_sym_encrypt`) quando `DATA_ENCRYPTION_KEY` estiver presente — mesma estratégia já aplicada a `accounts.company`.
- Política de retenção formal para logs.
- Documento legal: vincular `TERMS_VERSION`/`PRIVACY_POLICY_VERSION` a um arquivo versionado (ex.: `legal/terms-2026-05-25.md`) e link no front.
