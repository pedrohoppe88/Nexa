# 📡 Referência dos Endpoints da API de IA

O microsserviço de IA (`ai_service`) expõe endpoints HTTP rápidos e bem estruturados usando FastAPI. A porta padrão exposta no ambiente Docker é a **`8001`**.

---

## 💬 1. Conversa com o Agente (Chat)

Envia a mensagem de um cliente (vinda do WhatsApp) para ser interpretada e respondida pela IA.

* **Rota**: `/api/ai/chat`
* **Método**: `POST`
* **Content-Type**: `application/json`

### 📥 Exemplo de Payload (Envio)
```json
{
  "message": "Quais defensivos agrícolas temos no estoque?",
  "phone": "5551999999999"
}
```

### 📤 Exemplo de Resposta (Sucesso - 200 OK)
```json
{
  "reply": "No momento, temos os seguintes defensivos ativos no estoque:\n- Fertilizante NPK (SKU: FT-001): 80 sacos disponíveis.\n- Defensivo Orgânico Neem (SKU: DEF-002): 15 litros disponíveis."
}
```

---

## 🏥 2. Verificação de Saúde (Health Check)

Verifica o status da aplicação FastAPI e a conexão com o Langfuse.

* **Rota**: `/health`
* **Método**: `GET`

### 📤 Exemplo de Resposta (200 OK)
```json
{
  "ok": true,
  "langfuse_connected": true
}
```

---

## 🧪 Testes Manuais com cURL

### Testar Health Check:
```bash
curl http://localhost:8001/health
```

### Testar Envio de Mensagem para o Agente:
```bash
curl -X POST http://localhost:8001/api/ai/chat \
     -H "Content-Type: application/json" \
     -d '{"message": "Olá assistente", "phone": "5551999999999"}'
```
