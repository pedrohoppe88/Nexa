# 🗄️ Integração com pgvector

O **Nexa-Agro** utiliza a extensão **`pgvector`** no banco PostgreSQL para viabilizar buscas semânticas (RAG) no catálogo de produtos, permitindo que a IA compreenda e busque itens mesmo que os termos digitados pelo cliente não coincidam exatamente com o cadastro.

---

## 🚀 Ativando a Extensão

A imagem de banco de dados configurada no contêiner `db` é a `pgvector/pgvector:pg16`. Para habilitar as operações vetoriais, execute o comando SQL abaixo no banco de dados `nexa`:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

---

## 📐 Estrutura de Embeddings (Sugestão de Schema)

Para armazenar os vetores de representação dos produtos, crie uma tabela de embeddings dedicada relacionada ao catálogo:

```sql
CREATE TABLE public.product_embeddings (
    id SERIAL PRIMARY KEY,
    product_id INTEGER REFERENCES public.products(id) ON DELETE CASCADE,
    content TEXT NOT NULL, -- O texto original que gerou o embedding
    embedding vector(384) NOT NULL -- Vetor de 384 dimensões (ex: all-MiniLM-L6-v2 local ou OpenAI)
);
```

---

## 🔍 Consultas de Similaridade (Busca Semântica)

Para buscar produtos semanticamente semelhantes à dúvida de um produtor rural, a IA gera o embedding da pergunta do usuário e realiza uma consulta de distância por cosseno (`<=>`):

```sql
SELECT product_id, content, (embedding <=> '[0.012,-0.023,...,0.045]') AS distance
FROM public.product_embeddings
WHERE (embedding <=> '[0.012,-0.023,...,0.045]') < 0.35 -- Limiar de corte de similaridade
ORDER BY distance ASC
LIMIT 3;
```

### Operadores de Distância Suportados:
* `<->`: Distância L2 (Euclidiana)
* `<#>`: Produto Interno Negativo
* `<=>`: Distância de Cosseno (Recomendado para embeddings de texto)
