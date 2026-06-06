# 🤖 Arquitetura do Agente de IA

O microsserviço de IA (`ai_service`) é estruturado em torno do framework **LangChain** para gerenciar a tomada de decisão do modelo (LLM) e a execução de ferramentas (Tools) dinâmicas.

---

## 🧩 Modelo de Tomada de Decisão (ReAct Agent)

O agente utiliza uma estrutura baseada em **Tool Calling Agent** (adaptada para funcionar nativamente tanto no GPT da OpenAI quanto no Llama do Groq). Ele decide se precisa consultar ferramentas externas com base na mensagem do cliente ou se pode responder diretamente.

---

## 🔄 Lógica de Seleção de LLM (Fallback Dinâmico)

No arquivo [main.py](file:///c:/Users/Brayan/Desktop/Nexa-Solution/ai_service/main.py#L93-L124), o serviço avalia as variáveis de ambiente em tempo real a cada requisição no endpoint `/api/ai/chat`:

1. **Groq (Llama 3.3)**: Se `GROQ_API_KEY` estiver configurada, inicializa `ChatGroq(model="llama-3.3-70b-versatile")`.
2. **OpenAI (GPT-4o-Mini)**: Se `GROQ_API_KEY` estiver ausente mas `OPENAI_API_KEY` estiver presente, inicializa `ChatOpenAI(model="gpt-4o-mini")`.
3. **Modo Mock (Fallback de Testes)**: Se nenhuma chave estiver configurada, o endpoint retorna uma resposta estática amigável avisando sobre a falta de configuração.

---

## 🛠️ Ferramentas Ativas (Agent Tools)

Atualmente, o agente possui a seguinte ferramenta integrada:

### 1. `get_product_stock`
* **Descrição**: Consulta a quantidade em estoque e detalhes de um produto rural no catálogo pelo seu nome diretamente no PostgreSQL.
* **Funcionamento**: 
  * Abre uma conexão psycopg direta com o banco de dados.
  * Executa uma consulta `ILIKE` na tabela `public.products` buscando por produtos com status `ativo`.
  * Retorna o nome, SKU, quantidade, unidade e preço formatado em reais.

---

## 📊 Rastreamento com Langfuse

Se `LANGFUSE_PUBLIC_KEY` e `LANGFUSE_SECRET_KEY` forem fornecidas:
* Um manipulador de callbacks do Langfuse (`CallbackHandler`) é registrado no agente.
* Cada etapa de decisão, chamada de ferramenta e resposta da LLM é gravada no console do Langfuse para análise de custo, tempo de resposta e depuração de prompts.
