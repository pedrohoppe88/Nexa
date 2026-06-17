# 11 — Módulo de Clientes

> Implementação em `backend/nexa_backend/views.py` (handlers) + `backend/nexa_backend/db_clients.py` (camada de dados).
> Schema em `backend/sql/30_clients.sql`.
> Front: `front-end/src/pages/Clients.tsx` (rota `/clientes`).

## Escopo

Cadastro de clientes do usuário (CRM básico) + histórico de compras. Tudo isolado por `account_id` (multi-tenant) — clientes não são compartilhados entre contas.

## Endpoints

| Método | Rota                                          | Descrição |
|--------|-----------------------------------------------|-----------|
| GET    | `/api/clients`                                | Lista clientes (com agregações de compras) |
| POST   | `/api/clients`                                | Cria cliente |
| GET    | `/api/clients/:id`                            | Detalhe |
| PUT    | `/api/clients/:id`                            | Atualiza (substituição total) |
| DELETE | `/api/clients/:id`                            | Apaga (CASCADE em compras) |
| GET    | `/api/clients/:id/purchases`                  | Lista compras |
| POST   | `/api/clients/:id/purchases`                  | Registra compra |
| DELETE | `/api/clients/:id/purchases/:purchaseId`      | Apaga compra |

Todas exigem `Authorization: Bearer <accessToken>`. Detalhes de payload em [03-api-reference.md](./03-api-reference.md#clients).

## Modelo

Detalhamento completo de colunas, índices e constraints em [04-data-models.md → clients](./04-data-models.md#tabela-publicclients). Resumo:

- `public.clients` — dados cadastrais + endereço completo.
- `public.client_purchases` — uma linha por compra; `amount_cents` em `bigint`.
- **Uniqueness por conta**: `(account_id, email)` e `(account_id, cpf_cnpj)`.
- **CHECK** garantem `cep` com 8 dígitos, `cpf_cnpj` com 11 ou 14, `status ∈ {ativo, inativo}`, `client_type` na lista enumerada.

## Validação de payload (`views.py`)

Todo `POST` e `PUT` aplicam **normalização → validação** nessa ordem:

| Campo | Normalização | Validação |
|-------|--------------|-----------|
| `name` | `_normalize_person_name` — Title Case respeitando hífen e apóstrofo | `_is_valid_name` — obrigatório, ≤ 120 chars, sem control |
| `email` | `.strip().lower()` | `_is_valid_email` — regex, ≤ 254 chars |
| `phone` | `_normalize_phone_br` — só dígitos, remove DDI `55`, formata `(DD) NNNNN-NNNN` ou `(DD) NNNN-NNNN` | obrigatório, ≤ 40 chars, sem control |
| `cpfCnpj` | `_normalize_cpf_cnpj` — só dígitos | `_is_valid_cpf_cnpj` — 11 ou 14 dígitos. Tipo PF → exige `_is_valid_cpf` (11). Demais → `_is_valid_cnpj` (14) |
| `clientType` | `_normalize_client_type` — mapeia variações (`pessoa fisica`, `emporio`, etc.) para o canônico | obrigatório, deve estar na lista |
| `birthDate` | string ISO trim | `_is_valid_birth_date` — `date.fromisoformat`, ≤ hoje. **Só obrigatório para `Pessoa física`**. Outros tipos têm `birthDate` zerado pelo servidor |
| `city` | `.strip()` | obrigatório, ≤ 120 chars, sem control |
| `state` | `_normalize_state` — uppercase trim | `_is_valid_state` — `^[A-Z]{2}$` |
| `cep` | `_normalize_cep` — só dígitos | `_is_valid_cep` — 8 dígitos |
| `addressStreet` | `.strip()` | obrigatório, ≤ 120 chars |
| `addressNumber` | `.strip()` | obrigatório, ≤ 20 chars |
| `addressComplement` | `.strip()` | opcional, ≤ 60 chars |
| `addressNeighborhood` | `.strip()` | obrigatório, ≤ 120 chars |
| `social` | `.strip()` | obrigatório, ≤ 120 chars |
| `preferences` | dict; ou `preferencesText` (string) → `{ "text": ... }` | precisa ser `dict` |
| `status` | `.strip()` (`PUT` exige enviado) | ∈ `{ativo, inativo}` |

Se **qualquer** check falhar → `400 invalid_payload`. A view não retorna **qual** campo falhou (responsabilidade do front validar antes; servidor é a última linha de defesa).

### Campo `address` (derivado)

O servidor monta automaticamente a string `address` no formato:

```
"<addressStreet>, <addressNumber>[, <addressComplement>] - <addressNeighborhood> - <city>/<state> - CEP <cep>"
```

Persistida na coluna `clients.address`. **Não é enviada pelo cliente** — sempre recalculada no `POST`/`PUT`.

## Agregações na listagem

`GET /api/clients` e `GET /api/clients/:id` usam `LATERAL JOIN` em `client_purchases` para calcular:

| Campo                | Cálculo |
|----------------------|---------|
| `purchasesCount`     | `count(*)` |
| `avgTicketCents`     | `round(avg(amount_cents))` |
| `recurrenceDays`     | Média de dias entre 1ª e última compra, dividido por `n−1`. **`null` se < 2 compras**. |
| `lastPurchaseAt`     | `max(purchased_at)` |

Implementação SQL (em `db_clients.py`):

```sql
left join lateral (
  select
    count(*)::int as purchases_count,
    round(avg(amount_cents))::bigint as avg_ticket_cents,
    case
      when count(*) >= 2
        then round(extract(epoch from (max(purchased_at) - min(purchased_at))) / 86400 / (count(*) - 1))::int
      else null
    end as recurrence_days,
    max(purchased_at) as last_purchase_at
  from public.client_purchases p
  where p.account_id = c.account_id
    and p.client_id = c.id
) pagg on true
```

> O índice `client_purchases_account_client_idx (account_id, client_id, purchased_at desc)` cobre todos esses agregados sem table-scan.

## Formatação na saída

`db_clients._row_to_client` aplica formatações cosméticas antes de devolver para a view:

- `cpf_cnpj` (só dígitos no banco) → `"xxx.xxx.xxx-xx"` (CPF) ou `"xx.xxx.xxx/xxxx-xx"` (CNPJ) via `_format_cpf_cnpj`.
- `birth_date` (date) → ISO 8601 string.
- timestamps → ISO 8601 com timezone.
- `preferences` (jsonb) → `dict` Python. Aceita tanto `dict` quanto string JSON na leitura (compat com migrações futuras).

## Erros específicos

| Código              | HTTP | Origem                                                         |
|---------------------|------|----------------------------------------------------------------|
| `invalid_payload`   | 400  | qualquer validação falhar                                      |
| `email_exists`      | 409  | índice `clients_account_email_uidx` violado                    |
| `cpf_cnpj_exists`   | 409  | índice `clients_account_cpf_cnpj_uidx` violado                 |
| `not_found`         | 404  | `GET/PUT/DELETE` com id inexistente para a conta               |
| `unauthorized`      | 401  | Bearer ausente/inválido                                        |
| `service_unavailable` | 503 | DB indisponível                                                |

> O servidor **detecta o conflito pelo nome do índice na mensagem do IntegrityError** (`db_clients.py`). Mudar o nome do índice quebra essa lógica — atualize os dois juntos.

## Multi-tenancy reforçada

- `account_id` vem **sempre** do JWT, via `_account_id_from_bearer(request)`. Nunca do payload.
- Todas as queries em `db_clients.py` recebem `account_id` como primeiro parâmetro nomeado e filtram `where account_id = %s`.
- `client_purchases` carrega `account_id` redundante (além do `client_id`) — defesa em profundidade contra um futuro bug que esqueça do join.
- `delete_client` apenas faz `delete ... where account_id = %s and id = %s`. Resultado `rowcount = 0` → `404 not_found`. Garante que cliente de outra conta **não vaza** nem por id-guessing.

## Estado atual no front

`front-end/src/pages/Clients.tsx` (rota `/clientes`):

- Tabela com listagem, busca, filtros por tipo/status.
- Modal de criação e edição com todos os campos.
- Aba/seção de histórico de compras com adição/remoção.
- Cards/resumo usando os campos agregados (`avgTicketCents`, `recurrenceDays`, etc.).

## Pendências e ideias

- **`PATCH` parcial** — hoje `PUT` exige payload completo.
- **Busca/filtro server-side** — hoje vem tudo no `GET /api/clients` (ok para volumes pequenos, vai estourar com >10k).
- **Paginação** — adicionar `?page=&pageSize=` quando o volume crescer.
- **Soft delete** opcional (`deleted_at`) caso seja necessário recuperar clientes apagados por engano.
- **Criptografia de `cpf_cnpj` e `birth_date`** quando `DATA_ENCRYPTION_KEY` estiver setado (ver [10-privacy-lgpd.md → pendências](./10-privacy-lgpd.md#pendências)).
- **Logs estruturados** para criação/edição/deleção (`client_create`, `client_update`, `client_delete`) no logger `nexa.security`.
- **Importação CSV** para onboarding.

> **Resolvido**: `total_spend_cents` e `last_contact_at` agora são mantidos automaticamente em `add_client_purchase` / `delete_client_purchase` (na mesma transação do INSERT/DELETE da compra). Ver [12-sales-dashboard.md → consistência de totais em clients](./12-sales-dashboard.md#consistencia-de-totais-em-clients).
