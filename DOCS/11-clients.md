# 11 — Módulo de Clientes

## Escopo

CRM básico + histórico de compras.

- multi-tenant por `account_id`
- clientes e compras não vazam entre contas

## Endpoints

- `GET /api/clients`
- `POST /api/clients`
- `GET /api/clients/<id>`
- `PUT /api/clients/<id>` (substituição total)
- `DELETE /api/clients/<id>` (CASCADE em compras)

Compras:

- `GET /api/clients/<id>/purchases`
- `POST /api/clients/<id>/purchases`
- `DELETE /api/clients/<id>/purchases/<purchaseId>`

## Validação

O servidor normaliza e valida:

- nome, email, telefone
- CPF/CNPJ
- tipo do cliente
- endereço (street/number/neighborhood/city/state/cep)
- status (`ativo`/`inativo`)

Payloads usam `camelCase`.

## Agregações

Na listagem, agregações incluem:

- `totalSpendCents`
- `lastContactAt`
- `purchasesCount`
- `avgTicketCents`
- `recurrenceDays`
- `lastPurchaseAt`


