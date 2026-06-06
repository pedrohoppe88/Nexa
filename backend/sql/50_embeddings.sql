CREATE TABLE IF NOT EXISTS public.product_embeddings (
    id bigserial PRIMARY KEY,
    product_id bigint NOT NULL UNIQUE REFERENCES public.products(id) ON DELETE CASCADE,
    content text NOT NULL,
    embedding vector(384) NOT NULL, -- 384 dimensões (compatível com all-MiniLM-L6-v2 local ou OpenAI)
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS product_embeddings_embedding_idx 
ON public.product_embeddings USING hnsw (embedding vector_cosine_ops);
