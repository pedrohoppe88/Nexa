# Casos de Teste de Caixa Branca: Catálogo de Produtos e API Client

- **Arquivos Alvo**: 
  - [`src/api/products.ts`](file:///c:/Users/pedro/Nexa/front-end/src/api/products.ts)
  - [`src/pages/Products.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Products.tsx)
- **Tipo de Teste**: Caixa Branca (Estrutural, Cliente HTTP, Cálculos Financeiros em Tela e Gestão de Estados)
- **Identificadores**: `TC-WB-FE-PROD-071` a `TC-WB-FE-PROD-095`

---

## 1. Mapeamento Estrutural: Cliente HTTP e Fluxo de CRUD

```mermaid
flowchart LR
    A[productsApi] -->|Injeta Bearer Token| B[requestJson]
    B -->|GET /api/products| C[Listagem / Polling]
    B -->|POST /api/products| D[Criação de Produto]
    B -->|PUT /api/products/:id| E[Atualização de Produto]
    B -->|DELETE /api/products/:id| F[Exclusão de Produto]
    B -->|res.ok == false| G[Lança ApiRequestError]
```

---

## 2. Especificação Detalhada dos Casos de Teste

### TC-WB-FE-PROD-071: `requestJson` - Injeção do Cabeçalho de Autorização Bearer
- **Alvo**: Função `requestJson<T>` em `src/api/products.ts`
- **Técnica**: Cobertura de Instrução e Montagem de Headers HTTP.
- **Entrada de Teste**:
  - `path = '/api/products'`, `token = 'meu.token.jwt'`, `method = 'GET'`.
- **Execução Interna Esperada**:
  - `fetch` é chamado com o cabeçalho `Authorization: 'Bearer meu.token.jwt'`.
  - `credentials` configurado como `'include'`.
- **Critério de Aceite / Asserção**:
  - Verifica se o token informado é rigidamente repassado no header da requisição.

---

### TC-WB-FE-PROD-072: `requestJson` - Comportamento com Payload e Cabeçalho `Content-Type`
- **Alvo**: Expressão ternária `opts.body ? { 'Content-Type': 'application/json' } : {}`
- **Técnica**: Cobertura de Desvio Condicional em Parâmetros de Requisição.
- **Cenário 1 (Com body)**:
  - `opts.body = { name: 'Milho Híbrido' }`.
  - Asserção: Header `'Content-Type': 'application/json'` presente; body serializado com `JSON.stringify`.
- **Cenário 2 (Sem body / GET)**:
  - `opts.body = undefined`.
  - Asserção: Nenhum header `'Content-Type'` presente; `body` é `undefined`.

---

### TC-WB-FE-PROD-073: `requestJson` - Tratamento de Resposta Não-OK e Lançamento de `ApiRequestError`
- **Alvo**: Ramo `if (!res.ok) throw new ApiRequestError(...)`
- **Técnica**: Cobertura de Ramo de Erro e Extração de Payload de Falha.
- **Entrada de Teste**:
  - Mock de `fetch` retorna `res.ok = false`, `status = 404`, body `{ error: 'product_not_found' }`.
- **Execução Interna Esperada**:
  - Tenta fazer `res.json().catch(() => ({}))`.
  - Extrai a mensagem `'product_not_found'`.
  - Lança `new ApiRequestError('product_not_found', 404)`.
- **Critério de Aceite / Asserção**:
  - A Promise é rejeitada com uma instância de `ApiRequestError` contendo `code: 'product_not_found'` e `status: 404`.

---

### TC-WB-FE-PROD-074: `requestJson` - Resposta com JSON Inválido no Erro (Fallback)
- **Alvo**: `res.json().catch(() => ({}))` em caso de erro 500 HTML da infraestrutura
- **Técnica**: Cobertura de Resiliência a Corrupção de Payload de Erro.
- **Entrada de Teste**:
  - Mock de `fetch` retorna 500 com corpo `<html>500 Internal Error</html>` (não é JSON).
- **Execução Interna Esperada**:
  - `res.json()` falha e cai no catch retornando `{}`.
  - Expressão `String(data?.error || 'request_failed')` avalia para o fallback `'request_failed'`.
- **Critério de Aceite / Asserção**:
  - Lança `ApiRequestError('request_failed', 500)` sem quebrar a aplicação com erro de parsing JSON.

---

### TC-WB-FE-PROD-075: Mapeamento de Métodos em `productsApi` (list, get, create, update, delete)
- **Alvo**: Objeto `productsApi`
- **Técnica**: Cobertura de Rotas e Verbos HTTP.
- **Verificações**:
  - `productsApi.list(token)` $\rightarrow$ GET `/api/products`
  - `productsApi.get(token, 42)` $\rightarrow$ GET `/api/products/42`
  - `productsApi.create(token, payload)` $\rightarrow$ POST `/api/products` com body
  - `productsApi.update(token, 42, payload)` $\rightarrow$ PUT `/api/products/42` com body
  - `productsApi.delete(token, 42)` $\rightarrow$ DELETE `/api/products/42`
- **Critério de Aceite / Asserção**:
  - Cada método envia o verbo, rota e parâmetros corretos.

---

### TC-WB-FE-PROD-076: `Products.tsx` - Carregamento Inicial com Token
- **Alvo**: Efeito `useEffect` de busca de produtos
- **Técnica**: Cobertura de Ciclo de Vida de Montagem com Requisição.
- **Pré-condições**:
  - Contexto com `token = 'valid.jwt'`.
  - `productsApi.list` retorna lista de 3 produtos.
- **Execução Interna**:
  - Componente monta; `setLoading(true)` é chamado.
  - Carrega produtos; `setProducts(data.products)` é chamado; `setLoading(false)`.
- **Critério de Aceite / Asserção**:
  - A tabela renderiza as 3 linhas correspondentes. Spinner de loading é ocultado.

---

### TC-WB-FE-PROD-077: `Products.tsx` - Cálculo em Tempo Real da Margem de Contribuição e Percentual
- **Alvo**: Estados e cálculos de margem no modal de edição
- **Técnica**: Cobertura de Lógica Aritmética Interna.
- **Entradas e Fórmulas**:
  - Preço de venda: R$ 150,00 (`priceCents = 15000`)
  - Custo do produto: R$ 100,00 (`costCents = 10000`)
  - Margem em centavos: $15000 - 10000 = 5000$ (R$ 50,00)
  - Margem percentual: $(5000 / 15000) \times 100 = 33.33\%$
- **Critério de Aceite / Asserção**:
  - Os campos de visualização de margem exibem R$ 50,00 e 33,33%.

---

### TC-WB-FE-PROD-078: `Products.tsx` - Proteção de Divisão por Zero no Cálculo de Margem
- **Alvo**: Expressão `priceCents > 0 ? (marginCents / priceCents) * 100 : 0`
- **Técnica**: Análise de Valor Limite e Prevenção de `NaN` ou `Infinity`.
- **Entrada de Teste**:
  - Preço digitado: `'0,00'` (`priceCents = 0`), Custo: `'50,00'` (`costCents = 5000`).
- **Execução Interna Esperada**:
  - Avaliação `priceCents > 0` resulta em `false`.
  - Margem percentual retorna `0%`.
- **Critério de Aceite / Asserção**:
  - Não produz divisão por zero e exibe `0,00%`.

---

### TC-WB-FE-PROD-079: `Products.tsx` - Filtro Reativo por Busca Textual Composta (Nome, SKU, Código de Barras)
- **Alvo**: Pipeline de filtragem `useMemo(() => products.filter(...), [products, search, ...])`
- **Técnica**: Cobertura de Predicados Múltiplos com `||`.
- **Entrada de Teste**:
  - Três produtos no catálogo:
    - P1: Nome `'Adubo NPK'`, SKU `'AD-01'`, Barcode `'7890001'`
    - P2: Nome `'Semente Soja'`, SKU `'SOJ-99'`, Barcode `'7890002'`
    - P3: Nome `'Herbicida'`, SKU `'HB-55'`, Barcode `'7890003'`
  - Termo de busca `search = 'SOJ-99'`.
- **Execução Interna Esperada**:
  - P1 avalia falso em todos os campos.
  - P2 avalia verdadeiro no predicado de SKU.
  - P3 avalia falso.
- **Critério de Aceite / Asserção**:
  - Lista filtrada contém exclusivamente o produto P2.

---

### TC-WB-FE-PROD-080: `Products.tsx` - Filtro por Status (`ativo`, `inativo`, `all`)
- **Alvo**: Filtro condicional `statusFilter === 'all' || product.status === statusFilter`
- **Técnica**: Cobertura de Ramo Curto-Circuito Booleano.
- **Cenários Avaliados**:
  1. `statusFilter = 'all'` $\rightarrow$ Retorna todos os produtos sem filtrar.
  2. `statusFilter = 'ativo'` $\rightarrow$ Retorna apenas produtos com `status === 'ativo'`.
  3. `statusFilter = 'inativo'` $\rightarrow$ Retorna apenas produtos com `status === 'inativo'`.
- **Critério de Aceite / Asserção**:
  - O número de itens na tabela reflete fielmente o estado do filtro selecionado.

---

### TC-WB-FE-PROD-081: `Products.tsx` - Paginação: Fatiamento de Array e Cálculo de Páginas
- **Alvo**: Lógica de paginação `(page - 1) * pageSize` até `page * pageSize`
- **Técnica**: Análise de Limite de Índices de Coleção.
- **Entrada de Teste**:
  - 25 produtos disponíveis no total, `pageSize = 10`.
  - `page = 1`: itens nos índices $[0, 9]$ (10 itens).
  - `page = 2`: itens nos índices $[10, 19]$ (10 itens).
  - `page = 3`: itens nos índices $[20, 24]$ (5 itens).
- **Critério de Aceite / Asserção**:
  - `totalPages = Math.ceil(25 / 10) = 3`.
  - Botão "Próximo" desabilitado na página 3; botão "Anterior" desabilitado na página 1.

---

### TC-WB-FE-PROD-082: `Products.tsx` - Reset de Página ao Alterar Filtros de Busca
- **Alvo**: Efeito reativo de sincronização de página
- **Técnica**: Cobertura de Reset de Estado Dependente.
- **Execução Interna**:
  - Usuário está navegando na página 3.
  - Digita novo texto no campo de busca.
- **Critério de Aceite / Asserção**:
  - O estado `page` é automaticamente resetado para `1`, prevenindo visualização de páginas vazias inexistentes.

---

### TC-WB-FE-PROD-083: `Products.tsx` - Validação de Submissão no Modal (Nome Obrigatório e Preço Válido)
- **Alvo**: Função `handleSave` no formulário de produtos
- **Técnica**: Cobertura de Ramos de Validação Pré-Request.
- **Cenários de Bloqueio**:
  1. `name.trim() === ''` $\rightarrow$ Exibe erro "Nome é obrigatório" e aborta.
  2. `priceCents === null` $\rightarrow$ Exibe erro "Preço inválido" e aborta.
  3. `isValidSku(sku) === false` $\rightarrow$ Exibe erro de formato de SKU.
- **Critério de Aceite / Asserção**:
  - Nenhuma chamada à API é realizada se qualquer validação falhar.

---

### TC-WB-FE-PROD-084: `Products.tsx` - Criação de Novo Produto vs Atualização de Existente
- **Alvo**: Desvio `editingProduct ? productsApi.update(...) : productsApi.create(...)`
- **Técnica**: Cobertura de Desvio Ternário de Ação.
- **Cenário A (`editingProduct === null`)**:
  - Submete formulário $\rightarrow$ Dispara `productsApi.create` com payload completo.
  - Adiciona o novo produto ao início do array `products`.
- **Cenário B (`editingProduct = { id: 10 }`)**:
  - Submete formulário $\rightarrow$ Dispara `productsApi.update(token, 10, payload)`.
  - Mapeia o array `products`, substituindo o item de `id === 10`.
- **Critério de Aceite / Asserção**:
  - Chamada correta do endpoint e atualização imutável do estado sem necessidade de reload.

---

### TC-WB-FE-PROD-085: `Products.tsx` - Exclusão de Produto e Atualização Otimista / Reativa
- **Alvo**: Função `handleDelete(productId)`
- **Técnica**: Cobertura de Remoção Imutável de Item de Estado.
- **Pré-condições**:
  - Mock de `productsApi.delete` retorna `{ ok: true }`.
- **Execução Interna**:
  - Confirma a exclusão do produto de `id = 5`.
  - Aguarda resolução da API.
  - Executa `setProducts((prev) => prev.filter((p) => p.id !== 5))`.
- **Critério de Aceite / Asserção**:
  - Produto com `id = 5` é removido imediatamente da lista visível.

---

### TC-WB-FE-PROD-086 a TC-WB-FE-PROD-095: Casos Complementares de Catálogo
- **Alvo**: Regras de negócio estendidas do módulo de produtos
- **Cenários Cobertos**:
  - `TC-WB-FE-PROD-086`: Alerta visual quando o estoque atual (`stockQuantity`) for menor ou igual ao estoque mínimo (`stockMin`).
  - `TC-WB-FE-PROD-087`: Validação de data de validade (`expirationDate` anterior à data atual).
  - `TC-WB-FE-PROD-088`: Toggle de produto como "Kit" (`isKit = true`) e desativação de pesagem individual.
  - `TC-WB-FE-PROD-089`: Conversão correta da lista de unidades (`UNITS: ['un', 'kg', 'g', ...]`) no select HTML.
  - `TC-WB-FE-PROD-090`: Tratamento de erro 409 Conflict ao tentar cadastrar SKU já existente no banco.
  - `TC-WB-FE-PROD-091`: Limpeza completa de todos os campos do formulário ao fechar o modal.
  - `TC-WB-FE-PROD-092`: Formatação do preço promocional e validação para garantir que seja menor que o preço original.
  - `TC-WB-FE-PROD-093`: Preservação dos filtros selecionados ao voltar de detalhes do produto.
  - `TC-WB-FE-PROD-094`: Fechamento do modal ao clicar no botão de cancelar ou no "X".
  - `TC-WB-FE-PROD-095`: Desabilitação do botão de salvar durante o envio (`isSaving === true`) para evitar double-submit.
