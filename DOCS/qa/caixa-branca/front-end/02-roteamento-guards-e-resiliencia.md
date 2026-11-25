# Casos de Teste de Caixa Branca: Roteamento, Guards e Resiliência

- **Arquivos Alvo**: 
  - [`src/App.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/App.tsx)
  - [`src/components/ProtectedRoute.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/components/ProtectedRoute.tsx)
  - [`src/components/ErrorBoundary.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/components/ErrorBoundary.tsx)
  - [`src/pages/Status.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Status.tsx)
- **Tipo de Teste**: Caixa Branca (Estrutural, Controle de Fluxo, Branches e Ciclos de Vida)
- **Identificadores**: `TC-WB-FE-ROUTER-016` a `TC-WB-FE-ROUTER-030`

---

## 1. Diagrama de Transição de Estados do Sistema (App.tsx)

```mermaid
stateDiagram-v2
    [*] --> Checking: Montagem inicial (checkBackend)
    Checking --> Ok: /api/health retorna res.ok == true
    Checking --> Down: /api/health falha ou Timeout (4.5s)
    
    state DecisionUser <<choice>>
    Checking --> DecisionUser
    DecisionUser --> LoaderScreen: Se user logado
    DecisionUser --> PublicRoutes: Se user anonimo
    
    Down --> RetryPolling: Intervalo de 15s ativo
    RetryPolling --> Checking: Dispara checkBackend
    Down --> ErrorScreen503: Renderiza tela de manutenção (se user logado)
```

---

## 2. Especificação Detalhada dos Casos de Teste

### TC-WB-FE-ROUTER-016: Health Check com Timeout e AbortController (4500ms)
- **Alvo**: Função `checkBackend()` em `App.tsx`
- **Técnica**: Cobertura de Caminho com Temporizadores e Cancelamento de Requisição.
- **Entrada de Teste**:
  - Mock de `fetch` configurado para demorar 5000ms (não responde a tempo).
- **Execução Interna Esperada**:
  - `AbortController` criado com `setTimeout` de 4500ms.
  - Aos 4500ms, `controller.abort()` é invocado.
  - O `fetch` é abortado, caindo no bloco `catch`.
  - `setBackendStatus('down')` é chamado.
  - `clearTimeout(timeoutId)` é executado no bloco `finally`.
- **Critério de Aceite / Asserção**:
  - `backendStatus` transita para `'down'`.
  - Timer é devidamente limpo sem vazamento de memória.

---

### TC-WB-FE-ROUTER-017: Resolução Bem-Sucedida de `/api/health`
- **Alvo**: `checkBackend()` em `App.tsx`
- **Técnica**: Cobertura de Instrução de Caminho Positivo.
- **Entrada de Teste**:
  - Mock de `/api/health` retorna `{ ok: true, status: 200 }`.
- **Execução Interna Esperada**:
  - Chamada fetch com headers `{ Accept: 'application/json' }` e `cache: 'no-store'`.
  - Expressão ternária `res.ok ? 'ok' : 'down'` avalia para `'ok'`.
  - `setBackendStatus('ok')` é acionado.
- **Critério de Aceite / Asserção**:
  - Estado `backendStatus` fica `'ok'`. Nenhuma tela de erro 503 é exibida.

---

### TC-WB-FE-ROUTER-018: Polling Recorrente de 15s Quando Backend Está `'down'`
- **Alvo**: Efeito `useEffect([backendStatus, checkBackend])` em `App.tsx`
- **Técnica**: Cobertura de Ramos de Efeito e Temporizadores Contínuos.
- **Execução Interna Esperada**:
  - Caso 1: `backendStatus === 'ok'` -> Condição `if (backendStatus !== 'down') return` executa; nenhum intervalo é criado.
  - Caso 2: `backendStatus === 'down'` -> Cria intervalo `window.setInterval(..., 15000)`.
  - Avança o relógio simulado em 15000ms -> `checkBackend` é chamado.
  - Avança mais 15000ms -> `checkBackend` é chamado pela segunda vez.
  - Desmontagem do componente ou transição para `'ok'` -> `clearInterval(id)` é invocado.
- **Critério de Aceite / Asserção**:
  - `checkBackend` é invocado periodicamente a cada 15 segundos somente no estado `'down'`.
  - Limpeza correta do intervalo ao desmontar.

---

### TC-WB-FE-ROUTER-019: Exibição do Loader Provisório de Verificação para Usuário Autenticado
- **Alvo**: Ramo condicional `if (user && backendStatus === 'checking')` em `App.tsx`
- **Técnica**: Cobertura de Desvio Condicional Múltiplo.
- **Entrada de Teste**:
  - `user = { id: 1, name: 'Pedro' }` e `backendStatus = 'checking'`.
- **Execução Interna Esperada**:
  - Avaliação do `if` retorna `true`.
  - Renderiza `<Logo />` e elemento de texto `"Verificando o sistema..."` com spinner `Loader2`.
  - Não renderiza o componente `<Routes>` principal.
- **Critério de Aceite / Asserção**:
  - DOM contém o texto `"Verificando o sistema..."`.

---

### TC-WB-FE-ROUTER-020: Bloqueio Total e Exibição de ErrorScreen 503 Quando Usuário Logado e Backend Down
- **Alvo**: Ramo condicional `if (user && backendStatus === 'down')` em `App.tsx`
- **Técnica**: Cobertura de Renderização de Tela de Erro Estrutural.
- **Entrada de Teste**:
  - `user = { id: 1 }`, `backendStatus = 'down'`.
- **Execução Interna Esperada**:
  - Renderiza `<ErrorScreen code={503} title="Sistema em manutenção" ... />`.
  - Exibe botão `"Tentar novamente"` associado ao callback interno `retry()`.
- **Critério de Aceite / Asserção**:
  - O código de erro 503 e o texto de manutenção são renderizados. As rotas internas permanecem inacessíveis.

---

### TC-WB-FE-ROUTER-021: Execução do Callback Interno `retry()` na Tela 503
- **Alvo**: Função `retry()` dentro de `App.tsx`
- **Técnica**: Transição de Estados (`retrying` e `backendStatus`).
- **Execução Interna Esperada**:
  - Clique no botão `"Tentar novamente"`.
  - `setRetrying(true)` é chamado (ícone `RefreshCw` recebe classe `animate-spin`).
  - `setBackendStatus('checking')` é invocado.
  - `checkBackend()` é executado.
  - No `.finally()`, `setRetrying(false)` é chamado.
- **Critério de Aceite / Asserção**:
  - Garantir que o estado de carregamento é desativado mesmo se `checkBackend()` falhar novamente.

---

### TC-WB-FE-ROUTER-022: Redirecionamento de Rotas Públicas para Usuário Autenticado
- **Alvo**: Rotas `/`, `/login`, `/register` em `App.tsx`
- **Técnica**: Cobertura de Desvio Ternário nas Rotas.
- **Entrada de Teste**:
  - `user` preenchido.
  - Acessa URL `/login`.
- **Execução Interna Esperada**:
  - Expressão `user ? <Navigate to="/dashboard" replace /> : <Login />` avalia para o ramo do `<Navigate>`.
- **Critério de Aceite / Asserção**:
  - Histórico de navegação é redirecionado para `/dashboard` com a flag `replace: true`.

---

### TC-WB-FE-ROUTER-023: `ProtectedRoute` - Redirecionamento para Login Quando `user` é Nulo
- **Alvo**: Componente `ProtectedRoute.tsx`
- **Técnica**: Cobertura de Guarda de Rota (Guard Branching).
- **Entrada de Teste**:
  - Contexto provê `user = null`.
  - Tenta renderizar `<ProtectedRoute><Dashboard /></ProtectedRoute>`.
- **Execução Interna Esperada**:
  - Avaliação `if (!user)` é verdadeira.
  - Retorna `<Navigate to="/login" replace />`.
- **Critério de Aceite / Asserção**:
  - O componente filho `<Dashboard />` **não** é montado em hipótese alguma.
  - Redireciona para `/login`.

---

### TC-WB-FE-ROUTER-024: `ProtectedRoute` - Renderização de Filhos Quando `user` Está Presente
- **Alvo**: Componente `ProtectedRoute.tsx`
- **Técnica**: Passagem Direta de Filhos (Children Passthrough).
- **Entrada de Teste**:
  - Contexto provê `user = { id: 5, role: 'user' }`.
  - Renderiza `<ProtectedRoute><div data-testid="protected-content">Segredo</div></ProtectedRoute>`.
- **Execução Interna Esperada**:
  - Avaliação `if (!user)` é falsa.
  - Retorna `<>{children}</>`.
- **Critério de Aceite / Asserção**:
  - Elemento com `data-testid="protected-content"` está presente na árvore DOM.

---

### TC-WB-FE-ROUTER-025: `ErrorBoundary` - `getDerivedStateFromError` e Transição de Estado
- **Alvo**: Método estático `getDerivedStateFromError` em `ErrorBoundary.tsx`
- **Técnica**: Cobertura de Método de Ciclo de Vida de Classe React.
- **Entrada de Teste**:
  - Disparo de exceção durante a renderização de um componente filho: `throw new Error('Crash')`.
- **Execução Interna Esperada**:
  - React chama `ErrorBoundary.getDerivedStateFromError()`.
- **Critério de Aceite / Asserção**:
  - Deve retornar exatamente o estado `{ hasError: true }`.

---

### TC-WB-FE-ROUTER-026: `ErrorBoundary` - `componentDidCatch` e Registro no Console
- **Alvo**: Método `componentDidCatch(error, info)` em `ErrorBoundary.tsx`
- **Técnica**: Cobertura de Efeito de Captura de Falha.
- **Pré-condição**:
  - `console.error` espionado via mock (`vi.spyOn(console, 'error')`).
- **Execução Interna Esperada**:
  - Componente filho dispara erro.
- **Critério de Aceite / Asserção**:
  - `console.error` é invocado com a mensagem `'UI crashed:'`, a instância do erro e o objeto `ErrorInfo`.

---

### TC-WB-FE-ROUTER-027: `ErrorBoundary` - Ações de Recuperação (`handleReload` e `handleHome`)
- **Alvo**: Métodos privados de recuperação em `ErrorBoundary.tsx`
- **Técnica**: Invocação de Handlers e Interação com Objeto Global `window.location`.
- **Execução Interna Esperada**:
  - Estado `hasError === true`.
  - Disparo do clique no botão `"Recarregar"` -> chama `window.location.reload()`.
  - Disparo do clique no botão `"Ir para o início"` -> chama `window.location.assign('/')`.
- **Critério de Aceite / Asserção**:
  - Os métodos nativos de navegação do browser são invocados conforme cada ação.

---

### TC-WB-FE-ROUTER-028: Função `configFor(code)` em `Status.tsx` - Mapeamento Direto
- **Alvo**: Função pura `configFor(code: number)` em `Status.tsx`
- **Técnica**: Cobertura de Tabela de Decisão / Dicionário.
- **Entradas de Teste**: Códigos exatos `[403, 404, 429, 500, 502, 503, 504]`.
- **Execução Interna Esperada**:
  - Retorna o objeto `{ title, subtitle }` correspondente registrado em `COPY`.
- **Critério de Aceite / Asserção**:
  - Para `403`: `title` é `'Acesso negado'`.
  - Para `404`: `title` é `'Página não encontrada'`.
  - Para `429`: `title` é `'Muitas requisições'`.
  - Para `503`: `title` é `'Sistema em manutenção'`.

---

### TC-WB-FE-ROUTER-029: Função `configFor(code)` em `Status.tsx` - Fallback de Status $\ge 500$ e Genéricos
- **Alvo**: Lógica ternária `COPY[code] ?? (code >= 500 ? COPY[500] : FALLBACK)`
- **Técnica**: Cobertura de Ramos de Coalescência e Condições Não Mapeadas.
- **Entradas de Teste**:
  1. `code = 508` (não mapeado, mas $\ge 500$).
  2. `code = 418` (não mapeado e $< 500$).
- **Critério de Aceite / Asserção**:
  - Para `508`: retorna a configuração idêntica a `COPY[500]` ('Erro interno do servidor').
  - Para `418`: retorna o objeto `FALLBACK` ('Ocorreu um erro').

---

### TC-WB-FE-ROUTER-030: Página `Status.tsx` - Lógica de Retry e Redirecionamento `state?.from`
- **Alvo**: Callback `retry()` em `Status.tsx`
- **Técnica**: Cobertura de Fluxo de Retorno de Navegação.
- **Pré-condições**:
  - Rota acessada via redirecionamento de erro com estado: `{ state: { from: '/produtos' } }`.
  - Código exibido é `503`.
  - Mock de `/api/health` retorna status 200.
- **Execução Interna Esperada**:
  - Usuário aciona o botão de retry.
  - Requisição de health check é disparada com timeout de 4500ms.
  - Ao receber 200, executa `navigate('/produtos', { replace: true })`.
- **Critério de Aceite / Asserção**:
  - Redireciona exatamente para a rota original armazenada em `state.from`. Se ausente, redireciona para `/dashboard`.
