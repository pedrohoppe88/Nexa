# IA / Agente

## Visão geral

O projeto possui um microserviço de IA (`ai_service/`) e uma rota de proxy no backend:

- `POST /api/ai/chat`

## Arquitetura (alto nível)

- front-end/WhatsApp chamam o backend
- o backend encaminha requisições para o serviço de IA

## Configuração

- `AI_SERVICE_BASE_URL` deve apontar para o microserviço

> Documentação completa do agente/tools deve ser adicionada conforme o agente evolui.


