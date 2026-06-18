# IA / Endpoints

## Proxy no backend

O backend expõe um proxy genérico:

- `POST /api/ai/<path>`
- `POST /api/ai` (root)

Exemplo:

- `POST /api/ai/chat`

Request/Response segue o contrato do microserviço de IA.


