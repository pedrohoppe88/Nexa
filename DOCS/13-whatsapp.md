# 13 — WhatsApp (Baileys)

## Visão geral

Integração WhatsApp via microserviço Node.

- Inbound: endpoint assinado via HMAC
- Envio: backend chama microserviço `/send`
- Saúde e sessão: endpoints `/health`, `/qr`, `/status`

## Endpoints no backend

- `POST /api/whatsapp/inbound`
- `POST /api/whatsapp/send`
- `GET /api/whatsapp/status`
- `GET /api/whatsapp/qr`

## Segurança (assinatura HMAC)

O backend valida `X-Nexa-Signature` com `WHATSAPP_SHARED_SECRET`.

## Comando de pedido

Quando receber mensagens que contenham `pedido <valor>` registra compra via `client_purchases`.

## Integração com IA (opcional)

Se `WHATSAPP_USE_AI=true`, o texto pode ser encaminhado para o serviço de IA antes de registrar pedido.


