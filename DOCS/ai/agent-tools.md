# 🛠️ Ferramentas do Agente de IA (Agent Tools)

No framework LangChain, **Tools** (ferramentas) são funções que o agente inteligente (LLM) pode decidir executar para buscar informações externas, rodar cálculos ou interagir com APIs e bancos de dados antes de responder ao usuário.

Esta documentação descreve as ferramentas ativas integradas ao agente do **Nexa-Agro**, explicando suas finalidades, parâmetros e funcionamento interno.

---

## 📋 Resumo das Ferramentas

| Ferramenta | Objetivo | Tipo de Busca | Fonte de Dados |
| :--- | :--- | :--- | :--- |
| `get_product_stock` | Consultar quantidade e preços exatos do catálogo. | Correspondência exata / parcial (`ILIKE`). | Tabela `public.products` (SQL). |
| `search_semantic_catalog` | Responder perguntas conceituais, utilidades ou recomendações. | Similaridade Semântica (Vetorial). | Tabela `public.product_embeddings` (pgvector). |

---

## 📦 1. `get_product_stock`

Esta ferramenta permite ao agente consultar informações transacionais precisas (quantidade física de estoque, SKU, preço e limite mínimo) de produtos cadastrados no catálogo.

* **Assinatura da Função**: `get_product_stock(product_name: str) -> str`
* **Quando o Agente Usa**: Quando o cliente pergunta especificamente se um produto está disponível, qual a quantidade exata em estoque ou qual o preço unitário.

### ⚙️ Funcionamento Interno:
1. Recebe o termo de pesquisa (ex: `"milho"`).
2. Abre uma conexão psycopg direta com o banco PostgreSQL.
3. Executa a seguinte query SQL buscando correspondências parciais case-insensitive:
   ```sql
   SELECT name, stock_quantity, unit, price_cents, stock_min, sku
   from public.products
   where name ilike %s and status = 'ativo'
   limit 3;
   ```
4. Formata a resposta com preços convertidos para Reais (R$) e retorna a string formatada para o agente.

### 📥 Exemplo de Entrada da LLM:
`"milho"`

### 📤 Exemplo de Retorno:
`- Milho Híbrido KWS (SKU: MLH-001): 150 sacos em estoque (Mínimo: 20 sacos). Preço: R$ 85.00`

---

## 🔍 2. `search_semantic_catalog`

Esta ferramenta viabiliza a busca semântica (RAG). Ela permite que o agente encontre produtos e recomendações com base no contexto, mesmo que as palavras pesquisadas não combinem exatamente com o nome do produto.

* **Assinatura da Função**: `search_semantic_catalog(query: str) -> str`
* **Quando o Agente Usa**: Quando a pergunta envolve recomendações técnicas, utilidades do produto ou dúvidas gerais (ex: *"Vocês têm algum defensivo contra lagarta do cartucho?"*).

### ⚙️ Funcionamento Interno:
1. Recebe a dúvida em texto livre do usuário (ex: `"recomendações para solo argiloso"`).
2. Gera um vetor numérico de **384 dimensões** utilizando o modelo HuggingFace local `all-MiniLM-L6-v2`.
3. Executa uma query SQL no PostgreSQL utilizando o operador de distância por cosseno (`<=>`) do `pgvector`:
   ```sql
   select p.name, e.content, (e.embedding <=> %s::vector) as distance
   from public.product_embeddings e
   join public.products p on p.id = e.product_id
   where p.status = 'ativo' and (e.embedding <=> %s::vector) < 0.45
   order by distance asc
   limit 3;
   ```
4. Calcula a confiança semântica (`1 - distância`) e retorna os 3 resultados mais próximos ordenados por similaridade.

### 📥 Exemplo de Entrada da LLM:
`"defensivo contra ferrugem polissora"`

### 📤 Exemplo de Retorno:
`Produto: Milho Híbrido KWS`
`Detalhes: O Milho Híbrido KWS é ideal para solos argilosos e clima temperado. Ele apresenta altíssima resistência a pragas de lagarta-do-cartucho e ferrugem polissora, com excelente rendimento por hectare.`
`(Confiança Semântica: 88.54%)`

---

## ➕ Como Adicionar uma Nova Ferramenta ao Agente

Para integrar uma nova habilidade ao agente, siga as etapas abaixo no arquivo [main.py](file:///c:/Users/Brayan/Desktop/Nexa-Solution/ai_service/main.py):

### Passo 1: Criar a função decorada com `@tool`
O docstring da função é crucial, pois a LLM o lê para decidir quando utilizar a ferramenta.
```python
@tool
def minha_nova_ferramenta(parametro: str) -> str:
    """Escreva um docstring claro explicando exatamente o que a ferramenta faz
    e quando a IA deve decidir usá-la."""
    # Lógica de integração ou consulta
    return "Resultado útil para a LLM"
```

### Passo 2: Registrar a ferramenta na lista do Agente
No endpoint `/api/ai/chat`, adicione sua função à lista `tools`:
```diff
- tools = [get_product_stock, search_semantic_catalog]
+ tools = [get_product_stock, search_semantic_catalog, minha_nova_ferramenta]
```
O agente `create_tool_calling_agent` irá ler e disponibilizar a ferramenta automaticamente na próxima chamada.
