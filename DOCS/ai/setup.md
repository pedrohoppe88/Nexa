# Configuração e Uso do Módulo de IA (Clima IA)

Este guia cobre tudo que você precisa para rodar e testar o módulo de IA do Nexa-Solution localmente.

---

## Pré-requisitos

- Docker e Docker Compose instalados
- Arquivo `.env` configurado na raiz do projeto (veja abaixo)

---

## 1. Configurar o `.env`

Copie o arquivo de exemplo e preencha as variáveis obrigatórias:

```bash
cp .env.example .env
```

### Variável obrigatória para o Clima IA

```env
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxx
```

> **Onde obter:** Crie uma conta gratuita em [console.groq.com](https://console.groq.com), vá em **API Keys** e gere uma chave. O plano gratuito é suficiente para desenvolvimento e testes.

### Variáveis opcionais

```env
# Necessário apenas para IA no WhatsApp
ANTHROPIC_API_KEY=sk-ant-...

# Observabilidade / rastreamento de prompts (não obrigatório)
LANGFUSE_PUBLIC_KEY=pk-lf-...
LANGFUSE_SECRET_KEY=sk-lf-...
LANGFUSE_HOST=https://cloud.langfuse.com
```

---

## 2. Subir os containers

```bash
docker compose up -d --build
```

Aguarde todos os serviços ficarem `healthy`. Verifique com:

```bash
docker compose ps
```

Resultado esperado:

```
NAME              STATUS
nexa-postgres     Up (healthy)
nexa-backend      Up
nexa-ai-service   Up
nexa-front-end    Up
nexa-whatsapp     Up
```

---

## 3. Testar o Clima IA

1. Acesse o frontend em **http://localhost:5173**
2. Faça login com uma conta existente (ou registre-se)
3. No **Dashboard**, role até o card **Clima IA**
4. Digite o nome de uma cidade — exemplos que funcionam:
   - `Ribeirão Preto - SP`
   - `Santa Maria - RS`
   - `Cuiabá - MT`
   - `Londrina - PR`
5. Clique em **Consultar**

### Resultado esperado

O card exibe:
- 7 cards diários com emoji de clima, temperatura (máx/mín), chuva e ETo
- Bloco verde com recomendações agrícolas (irrigação, plantio, colheita)

---

## 4. Verificar logs em tempo real

```bash
docker compose logs -f ai-service
```

Consulta bem-sucedida gera:

```
INFO:nexa.ai:Atalho clima detectado para cidade: 'Ribeirão Preto - SP'
INFO:httpx:HTTP Request: POST https://api.groq.com/openai/v1/chat/completions "HTTP/1.1 200 OK"
INFO:     172.x.x.x - "POST /api/ai/chat HTTP/1.1" 200 OK
```

---

## 5. Solução de problemas

### "Não foi possível obter a previsão"

**Causa mais comum:** `GROQ_API_KEY` ausente ou inválida no `.env`.

Verifique se a chave está no arquivo:
```bash
grep GROQ_API_KEY .env
```

Confirme que o container recebeu a variável:
```bash
docker compose exec ai-service env | grep GROQ
```

Se aparecer vazio ou a chave estiver errada, edite o `.env`, depois reinicie:
```bash
docker compose restart ai-service
```

---

### "GROQ_API_KEY não configurada no backend"

A mensagem de erro no próprio frontend já indica isso. Siga os passos acima.

---

### "Erro de conexão com o serviço de IA"

O container `nexa-ai-service` pode não ter subido. Verifique:

```bash
docker compose ps
docker compose logs ai-service --tail=20
```

Se o container não estiver rodando:
```bash
docker compose up -d ai-service
```

---

### Cidade não encontrada

O geocoding funciona melhor com o nome limpo da cidade. Use o formato **`Cidade - UF`**:

| Funciona | Não funciona |
|---|---|
| `Sorriso - MT` | `Sorriso/MT` |
| `Passo Fundo - RS` | `Passo Fundo RS` |
| `Campo Grande - MS` | `campo grande` |

---

## 6. Endpoint direto (debug)

O ai-service também pode ser acessado diretamente na porta **8001** para testes sem o frontend:

```bash
curl -X POST http://localhost:8001/api/ai/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Qual a previsão do tempo para Londrina - PR?", "phone": "test"}'
```

Via backend (porta 8000, mesmo caminho usado pelo frontend):

```bash
curl -X POST http://localhost:8000/api/ai/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Qual a previsão do tempo para Londrina - PR?", "phone": "test"}'
```
