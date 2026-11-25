# Casos de Teste de Caixa Branca: AuthContext e Gestão de Sessão

- **Arquivo Alvo**: [`src/context/AuthContext.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/context/AuthContext.tsx)
- **Tipo de Teste**: Caixa Branca (Estrutural, Lógica Interna de Hook e Funções Auxiliares)
- **Identificadores**: `TC-WB-FE-AUTH-001` a `TC-WB-FE-AUTH-015`

---

## 1. Mapeamento de Estruturas Internas e Pontos de Decisão

```mermaid
flowchart TD
    A[postJson Chamado] --> B[Loop de Tentativas attempt = 0 até retries]
    B --> C[fetch POST path]
    C -->|res.ok == true| D[Retorna data]
    C -->|res.ok == false| E[Lança ApiRequestError]
    E --> F{shouldRetry?}
    C -->|Exceção TypeError de Rede| F
    F -->|Sim e attempt < retries| G[sleep exponencial: retryDelayMs * 2^attempt]
    G --> B
    F -->|Não ou attempt >= retries| H[Relança o Erro]
```

---

## 2. Especificação Detalhada dos Casos de Teste

### TC-WB-FE-AUTH-001: Função `shouldRetry` com Status 503 e 500
- **Alvo**: Função interna `shouldRetry(err: unknown)`
- **Técnica**: Cobertura de Desvios (Branch Coverage) e Condições Múltiplas.
- **Entrada de Teste**:
  - `err1 = new ApiRequestError('service_unavailable', 503)`
  - `err2 = new ApiRequestError('internal_error', 500)`
  - `err3 = new ApiRequestError('gateway_timeout', 504)`
- **Execução Interna Esperada**:
  - O código avalia `err instanceof ApiRequestError` como `true`.
  - Avalia `err.status === 503` ou `err.status >= 500` como `true`.
- **Critério de Aceite / Asserção**:
  - O retorno deve ser rigorosamente `true` para todas as três instâncias.

---

### TC-WB-FE-AUTH-002: Função `shouldRetry` com Códigos de Erro String Específicos
- **Alvo**: Função interna `shouldRetry(err: unknown)`
- **Técnica**: Cobertura de Ramos Booleanos Alternativos (`err.code === ...`).
- **Entrada de Teste**:
  - `err1 = new ApiRequestError('server_error', 400)` (Status não é $\ge 500$, mas código é `'server_error'`)
  - `err2 = new ApiRequestError('service_unavailable', 400)`
- **Execução Interna Esperada**:
  - Avalia o predicado do código string no operador `||`.
- **Critério de Aceite / Asserção**:
  - Retorno deve ser `true`, garantindo retry mesmo se o status HTTP tiver sido mascarado.

---

### TC-WB-FE-AUTH-003: Função `shouldRetry` com Falha de Rede Nativa (`TypeError`)
- **Alvo**: Função interna `shouldRetry(err: unknown)`
- **Técnica**: Cobertura de Ramo de Tipo Nativo do JavaScript.
- **Entrada de Teste**:
  - `err = new TypeError('Failed to fetch')`
- **Execução Interna Esperada**:
  - `err instanceof ApiRequestError` retorna `false`.
  - Avalia `err instanceof TypeError` como `true`.
- **Critério de Aceite / Asserção**:
  - Retorno deve ser `true`.

---

### TC-WB-FE-AUTH-004: Função `shouldRetry` com Erros Não Reexecutáveis (400, 401, 403, 404, 422)
- **Alvo**: Função interna `shouldRetry(err: unknown)`
- **Técnica**: Cobertura de Caminho Negativo.
- **Entrada de Teste**:
  - `err1 = new ApiRequestError('invalid_credentials', 401)`
  - `err2 = new ApiRequestError('validation_error', 422)`
  - `err3 = new Error('Generic unhandled error')`
- **Execução Interna Esperada**:
  - Nenhum predicado de retry é satisfeito.
- **Critério de Aceite / Asserção**:
  - Retorno deve ser `false`. Nenhuma tentativa extra deve ser consumida.

---

### TC-WB-FE-AUTH-005: Função `postJson` - Sucesso na Primeira Tentativa
- **Alvo**: Função `postJson<T>`
- **Técnica**: Cobertura de Instrução e Caminho Básico (Happy Path).
- **Entrada de Teste**:
  - Caminho: `/api/test`, Body: `{ ping: true }`, Opts: `{ retries: 2 }`
  - Mock de `fetch`: resolve com `{ ok: true, json: () => Promise.resolve({ pong: true }) }`
- **Execução Interna Esperada**:
  - Loop entra em `attempt = 0`.
  - Executa chamada com cabeçalho `'Content-Type': 'application/json'` e `'credentials': 'include'`.
  - Recebe `res.ok === true` e retorna dados imediatamente.
- **Critério de Aceite / Asserção**:
  - Retorno resolve `{ pong: true }`.
  - `fetch` deve ter sido invocado exatamente 1 vez. A função `sleep` não pode ser chamada.

---

### TC-WB-FE-AUTH-006: Função `postJson` - Retry com Backoff Exponencial após 503
- **Alvo**: Mecanismo de loop e cálculo de tempo em `postJson`
- **Técnica**: Análise de Fluxo de Dados e Laços de Repetição (Loop Testing).
- **Entrada de Teste**:
  - Caminho: `/api/auth/refresh`, Opts: `{ retries: 2, retryDelayMs: 100 }`
  - Mock de `fetch`:
    - Tentativa 0: Retorna status 503 (`ApiRequestError`).
    - Tentativa 1: Retorna status 503 (`ApiRequestError`).
    - Tentativa 2: Retorna status 200 com `{ accessToken: 'token123', user: { id: 1 } }`.
- **Execução Interna Esperada**:
  - Tentativa 0: dispara `sleep(100 * 2^0) = sleep(100ms)`.
  - Tentativa 1: dispara `sleep(100 * 2^1) = sleep(200ms)`.
  - Tentativa 2: retorna sucesso.
- **Critério de Aceite / Asserção**:
  - `fetch` chamado exatamente 3 vezes.
  - Temporizador avança conforme $100\text{ms} \rightarrow 200\text{ms}$.
  - Resolução final entrega o payload esperado.

---

### TC-WB-FE-AUTH-007: Função `postJson` - Esgotamento de Retries e Lançamento de Erro
- **Alvo**: `postJson`
- **Técnica**: Condição de Saída de Laço com Falha.
- **Entrada de Teste**:
  - Mock de `fetch` falha continuamente com 500 Internal Server Error.
  - Chamada com `opts: { retries: 1, retryDelayMs: 50 }`.
- **Execução Interna Esperada**:
  - `attempt = 0`: falha, aguarda 50ms.
  - `attempt = 1`: falha; condição `attempt >= retries` avalia para `true`.
  - Erro capturado é relançado imediatamente.
- **Critério de Aceite / Asserção**:
  - Promise é rejeitada com `ApiRequestError` (status 500).
  - `fetch` chamado exatamente 2 vezes.

---

### TC-WB-FE-AUTH-008: Função `apiBaseUrl` - Sanitização de Variável de Ambiente
- **Alvo**: Função interna `apiBaseUrl()`
- **Técnica**: Partição de Equivalência e Análise de Valores Limite de Strings.
- **Cenários Avaliados**:
  1. `VITE_API_BASE_URL = undefined` -> Deve retornar `''`.
  2. `VITE_API_BASE_URL = '   '` -> Deve retornar `''`.
  3. `VITE_API_BASE_URL = 'https://api.nexa.agro/  '` -> Deve retornar `'https://api.nexa.agro/'` (trimmed).
- **Critério de Aceite / Asserção**:
  - Garante ausência de URLs nulas ou contendo espaços que corrompam requisições.

---

### TC-WB-FE-AUTH-009: `AuthProvider` - Inicialização a partir do `localStorage`
- **Alvo**: Estado inicial de `user` em `AuthProvider`
- **Técnica**: Inicialização Preguiçosa (*Lazy Initial State*) de `useState`.
- **Pré-condições**:
  - Mock de `localStorage.getItem('nexa.auth.user')` configurado para retornar `JSON.stringify({ id: 10, name: 'Pedro', email: 'p@nexa.com', role: 'super_admin' })`.
- **Execução Interna**:
  - Montagem de `<AuthProvider><ChildComponent /></AuthProvider>`.
- **Critério de Aceite / Asserção**:
  - `user` inicial disponibilizado via contexto possui os dados parseados.
  - Se `localStorage` contiver `null`, o estado inicial de `user` é estritamente `null`.

---

### TC-WB-FE-AUTH-010: `AuthProvider` - Sincronização Reativa com `localStorage`
- **Alvo**: Efeito colateral `useEffect([user])`
- **Técnica**: Cobertura de Mutação de Estado e Efeitos Colaterais.
- **Execução Interna**:
  1. Estado de `user` transita de `null` para objeto `User`.
  2. Estado de `user` transita de objeto `User` para `null`.
- **Critério de Aceite / Asserção**:
  - Na transição 1: `localStorage.setItem` é invocado com a chave `'nexa.auth.user'` e o JSON serializado.
  - Na transição 2: `localStorage.removeItem` é invocado com a chave `'nexa.auth.user'`.

---

### TC-WB-FE-AUTH-011: `AuthProvider` - Ciclo de Vida do Refresh Token na Montagem
- **Alvo**: Efeito `useEffect([], ...)` em `AuthProvider`
- **Técnica**: Teste de Ciclo de Vida e Inicialização Assíncrona.
- **Cenário de Sucesso**:
  - Mock de `/api/auth/refresh` resolve com `{ accessToken: 'jwt.token.here', user: { id: 2, role: 'user' } }`.
- **Execução Interna**:
  - Monta o componente.
  - `postJson` executa com retries: 2.
- **Critério de Aceite / Asserção**:
  - Contexto atualiza `token` para `'jwt.token.here'` e `user` para o objeto retornado.

---

### TC-WB-FE-AUTH-012: `AuthProvider` - Prevenção de Memory Leak / Race Condition via Flag `cancelled`
- **Alvo**: Função de limpeza (*cleanup*) do `useEffect` de refresh
- **Técnica**: Cobertura de Desmontagem e Descarte de Resposta Assíncrona.
- **Execução Interna**:
  - Inicia a chamada de `/api/auth/refresh`.
  - Imediatamente antes da resolução da Promise, o `<AuthProvider>` é desmontado (unmount).
  - O cleanup do efeito executa: `cancelled = true`.
  - A Promise do `fetch` resolve em seguida.
- **Critério de Aceite / Asserção**:
  - O bloco `.then` verifica `if (cancelled) return`.
  - Nenhum método `setUser` ou `setToken` é disparado após a desmontagem (evitando warning de `unmounted component update`).

---

### TC-WB-FE-AUTH-013: Método `login` - Atualização de Estados Concomitante
- **Alvo**: Função `login(email, password)` no Provider
- **Técnica**: Transição de Estados e Parâmetros de Chamada.
- **Entrada de Teste**:
  - `login('admin@nexa.com', 'SenhaForte123!')`
  - Mock de `/api/auth/login` retorna 200 com novo token e usuário.
- **Execução Interna**:
  - Disparo de `postJson('/api/auth/login', { email, password }, { retries: 1 })`.
- **Critério de Aceite / Asserção**:
  - `token` e `user` são atualizados.
  - Em caso de falha HTTP (ex.: 401), a exceção é propagada para quem chamou para permitir feedback visual.

---

### TC-WB-FE-AUTH-014: Método `logout` - Reset Completo e Limpeza Silenciosa
- **Alvo**: Função `logout()` no Provider
- **Técnica**: Limpeza de Sessão e Isolamento de Falhas.
- **Execução Interna**:
  - Mock de `/api/auth/logout` rejeita com erro de rede (500).
  - Executa `logout()`.
- **Critério de Aceite / Asserção**:
  - O `.catch(() => {})` engole o erro da chamada de logout no backend.
  - Os estados locais `user` e `token` são definidos como `null` imediatamente.
  - `localStorage.removeItem('nexa.auth.user')` é acionado pelo efeito reativo.

---

### TC-WB-FE-AUTH-015: Hook `useAuth` - Verificação de Limites de Contexto (Context Guard)
- **Alvo**: Função exportada `useAuth()`
- **Técnica**: Cobertura de Lançamento de Exceção Estrutural.
- **Execução Interna**:
  - Renderiza um componente que consome `useAuth()` fora de `<AuthProvider>`.
- **Critério de Aceite / Asserção**:
  - Deve lançar obrigatoriamente `new Error('useAuth must be used within AuthProvider')`.
