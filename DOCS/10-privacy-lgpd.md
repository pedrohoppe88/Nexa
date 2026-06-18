# 10 — Privacidade & LGPD

## Objetivo

Garantir controle de consentimentos e possibilidade de deleção de conta.

## Consentimentos versionados

A API expõe:

- `GET /api/privacy/consents`
- `POST /api/privacy/consents`

A atualização grava:

- `termsVersion`
- `privacyVersion`
- timestamps de aceites
- `marketingOptIn`

## Deleção de conta

- `POST /api/privacy/delete`

Requisitos:

- autenticação via Bearer
- validação de senha

A deleção é em cascata no banco para remover dados dependentes do domínio.


