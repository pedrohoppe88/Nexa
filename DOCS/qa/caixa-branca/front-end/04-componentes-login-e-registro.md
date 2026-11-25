# Casos de Teste de Caixa Branca: Telas de Login e Registro

- **Arquivos Alvo**: 
  - [`src/pages/Login.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Login.tsx)
  - [`src/pages/Register.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Register.tsx)
- **Tipo de Teste**: Caixa Branca (Estrutural, Controle de Fluxo de Formulários, Hooks e Event Listeners)
- **Identificadores**: `TC-WB-FE-AUTH-051` a `TC-WB-FE-AUTH-070`

---

## 1. Grafo de Fluxo de Controle: Submissão de Login

```mermaid
flowchart TD
    A[Disparo onSubmit no Login] --> B[e.preventDefault + setError null]
    B --> C{!email || !password ?}
    C -->|Sim| D[setError: Preencha e-mail e senha... + RETURN]
    C -->|Não| E[setLoading true + await login email, password]
    E -->|Sucesso| F[navigate /dashboard]
    E -->|Catch err| G[status = err.status || 0]
    G --> H{status === 429 ?}
    H -->|Sim| I[setError: Muitas requisições...]
    H -->|Não| J{status === 503 ?}
    J -->|Sim| K[navigate /status/503 com state.from]
    J -->|Não| L{status >= 500 ?}
    L -->|Sim| M[navigate /status/:code com state.from]
    L -->|Não| N[setError: Não foi possível entrar...]
    E --> O[Finally: setLoading false]
```

---

## 2. Especificação Detalhada dos Casos de Teste

### TC-WB-FE-AUTH-051: Validação de Campos Obrigatórios no Login
- **Alvo**: Ramo `if (!email || !password)` em `Login.tsx`
- **Técnica**: Cobertura de Desvio e Condições Múltiplas.
- **Cenários Avaliados**:
  1. `email = ''`, `password = '123456'`
  2. `email = 'user@nexa.com'`, `password = ''`
  3. `email = ''`, `password = ''`
- **Execução Interna Esperada**:
  - `setError` é chamado com `'Preencha e-mail e senha para continuar.'`.
  - A função `login()` do contexto **não** é chamada.
  - O estado `loading` permanece `false`.
- **Critério de Aceite / Asserção**:
  - O alerta de erro (`data-testid="login-error"`) é renderizado no DOM.

---

### TC-WB-FE-AUTH-052: Submissão com Sucesso e Redirecionamento para Dashboard
- **Alvo**: Bloco `try` em `onSubmit` de `Login.tsx`
- **Técnica**: Cobertura de Caminho Básico (Happy Path).
- **Pré-condições**:
  - Função `login` mockada para resolver com sucesso.
- **Execução Interna**:
  - Preenche `email` e `password` válidos.
  - Dispara evento `submit` do formulário (`data-testid="login-form"`).
- **Critério de Aceite / Asserção**:
  - `setLoading(true)` é chamado (botão de submit exibe spinner).
  - `login` é invocado com as credenciais.
  - `navigate('/dashboard')` é chamado.
  - No `finally`, `loading` volta para `false`.

---

### TC-WB-FE-AUTH-053: Ramo de Erro HTTP 429 (Rate Limit) no Login
- **Alvo**: Ramo `if (status === 429)` no `catch` de `Login.tsx`
- **Técnica**: Cobertura de Desvio de Exceção por Código HTTP.
- **Pré-condições**:
  - Mock de `login` rejeita com `{ status: 429 }`.
- **Execução Interna Esperada**:
  - Submete o formulário.
  - O bloco `catch` avalia `status === 429` como verdadeiro.
  - `setError('Muitas requisições. Aguarde alguns instantes e tente novamente.')` é acionado.
- **Critério de Aceite / Asserção**:
  - Mensagem de rate limit é exibida em tela.
  - `navigate` **não** é chamado.

---

### TC-WB-FE-AUTH-054: Ramo de Erro HTTP 503 - Redirecionamento para Status com `state.from`
- **Alvo**: Ramo `if (status === 503)` no `catch` de `Login.tsx`
- **Técnica**: Cobertura de Desvio com Preservação de Estado de Navegação.
- **Pré-condições**:
  - Mock de `login` rejeita com `{ status: 503 }`.
  - Página atual: `/login`.
- **Execução Interna Esperada**:
  - Submissão dispara rejeição 503.
  - `navigate('/status/503', { replace: true, state: { from: '/login' } })` é executado.
- **Critério de Aceite / Asserção**:
  - Rota transita para `/status/503` com histórico substituído e rota de origem preservada.

---

### TC-WB-FE-AUTH-055: Ramo de Erro HTTP $\ge 500$ Genérico (ex.: 502 Bad Gateway)
- **Alvo**: Ramo `if (status >= 500)` no `catch` de `Login.tsx`
- **Técnica**: Cobertura de Desvio de Erro de Servidor Genérico.
- **Pré-condições**:
  - Mock de `login` rejeita com `{ status: 502 }`.
- **Execução Interna Esperada**:
  - `navigate('/status/502', { replace: true, state: { from: '/login' } })` é acionado.
- **Critério de Aceite / Asserção**:
  - Valida que qualquer código de status na faixa 500-599 redireciona dinamicamente para sua respectiva página de status.

---

### TC-WB-FE-AUTH-056: Erro Genérico de Credenciais Inválidas (401 / 400)
- **Alvo**: Fallback do `catch` de `Login.tsx`
- **Técnica**: Cobertura de Caminho Negativo Padrão.
- **Pré-condições**:
  - Mock de `login` rejeita com `{ status: 401 }`.
- **Execução Interna Esperada**:
  - Todas as checagens (429, 503, $\ge 500$) avaliam para `false`.
  - Executa: `setError('Não foi possível entrar. Tente novamente.')`.
- **Critério de Aceite / Asserção**:
  - Alerta padrão exibido no formulário sem navegação.

---

### TC-WB-FE-AUTH-057: Alternância de Visibilidade da Senha (`showPassword`)
- **Alvo**: Estado `showPassword` e botão `login-show-password-btn` em `Login.tsx`
- **Técnica**: Cobertura de Transição de Estado Booleano e Acessibilidade.
- **Execução Interna**:
  - Estado inicial: `showPassword = false`, input `type="password"`, `aria-label="Mostrar senha"`.
  - Dispara clique no botão do olho.
  - Estado transita: `showPassword = true`, input `type="text"`, `aria-label="Ocultar senha"`.
  - Dispara novo clique: volta para `type="password"`.
- **Critério de Aceite / Asserção**:
  - Atributo `type` do campo de senha reflete imediatamente a alternância do estado.

---

### TC-WB-FE-AUTH-058: Validação de Campos Obrigatórios no Registro
- **Alvo**: Ramo `if (!name || !email || !password || !company)` em `Register.tsx`
- **Técnica**: Cobertura de Condição Múltipla (4 variáveis).
- **Entradas Avaliadas**:
  - Omissão de `name`, de `company`, de `email` ou de `password`.
- **Execução Interna Esperada**:
  - `setError('Preencha todos os campos obrigatórios.')` é chamado.
  - `register()` do contexto **não** é invocado.
- **Critério de Aceite / Asserção**:
  - A submissão é abortada com feedback no topo do formulário.

---

### TC-WB-FE-AUTH-059: Rejeição no Registro por Senha Fraca no Front-End
- **Alvo**: Ramo `if (!isStrongPassword(password))` em `Register.tsx`
- **Técnica**: Cobertura de Desvio Baseado em Validação Algorítmica.
- **Entrada de Teste**:
  - `name = 'João'`, `company = 'Fazenda Sol'`, `email = 'j@sol.com'`, `password = 'senha123'` (fraca).
- **Execução Interna Esperada**:
  - `isStrongPassword` retorna `false`.
  - `setError` recebe `'A senha deve ter no mínimo 12 caracteres e conter letra minúscula, letra maiúscula, número e símbolo.'`.
- **Critério de Aceite / Asserção**:
  - Requisição de registro não é enviada à API.

---

### TC-WB-FE-AUTH-060: Bloqueio por Falta de Consentimento LGPD (`accept = false`)
- **Alvo**: Ramo `if (!accept)` em `Register.tsx`
- **Técnica**: Cobertura de Regra de Conformidade Legal.
- **Entrada de Teste**:
  - Todos os campos preenchidos e válidos, mas checkbox `accept` permanece desmarcado.
- **Execução Interna Esperada**:
  - Avaliação `if (!accept)` é verdadeira.
  - `setError('Você precisa aceitar os termos para continuar.')`.
- **Critério de Aceite / Asserção**:
  - Registro impedido até que o usuário marque o consentimento.

---

### TC-WB-FE-AUTH-061: Abertura e Fechamento dos Modais de Termos e Privacidade
- **Alvo**: Estado `openModal: 'terms' | 'privacy' | null` em `Register.tsx`
- **Técnica**: Cobertura de Renderização Condicional de Modais.
- **Execução Interna**:
  - Clique em "Termos de Uso" -> `setOpenModal('terms')` -> Modal de Termos visível.
  - Clique em "Fechar" -> `setOpenModal(null)` -> Modal removido da árvore.
  - Clique em "Política de Privacidade" -> `setOpenModal('privacy')` -> Modal de Privacidade visível.
- **Critério de Aceite / Asserção**:
  - Apenas um modal é montado por vez; conteúdo específico renderizado.

---

### TC-WB-FE-AUTH-062: Fechamento de Modal via Tecla `Escape` e Limpeza de Event Listener
- **Alvo**: Efeito `useEffect([openModal])` em `Register.tsx`
- **Técnica**: Cobertura de Listener Global de Janela e Função de Desmontagem.
- **Execução Interna**:
  1. Abre modal (`openModal = 'terms'`). Listener `keydown` registrado em `window`.
  2. Dispara evento `keydown` com `{ key: 'Escape' }`.
  3. Handler `onKeyDown` avalia `e.key === 'Escape'` e chama `setOpenModal(null)`.
  4. Modal fecha.
  5. Desmontagem verifica se `window.removeEventListener('keydown', ...)` foi devidamente invocado.
- **Critério de Aceite / Asserção**:
  - Modal é fechado e não há vazamento do listener no objeto global `window`.

---

### TC-WB-FE-AUTH-063: Medidor Visual Reativo de Força de Senha (`score`)
- **Alvo**: Memorização `score = useMemo(() => strengthOf(password), [password])`
- **Técnica**: Cobertura de Renderização Reativa e Classes Dinâmicas de Estilo.
- **Execução Interna**:
  - Digita caracteres no campo de senha progressivamente.
  - Verifica a atualização das barras coloridas de progresso:
    - 0 critérios: cor `bg-slate-200`
    - 1-2 critérios: cor `bg-red-400` / `bg-amber-400`
    - 4 critérios: cor `bg-lime-500`
    - 5 critérios: cor `bg-emerald-500`
- **Critério de Aceite / Asserção**:
  - A classe CSS da barra e o label textual refletem o `score` calculado.

---

### TC-WB-FE-AUTH-064 a TC-WB-FE-AUTH-070: Tratamento de Mensagens Específicas do Backend no Registro
- **Alvo**: Mapeamento de mensagens no `catch` de `Register.tsx`
- **Técnica**: Cobertura de Desvios de Respostas Específicas da API.
- **Cenários Cobertos**:
  - `TC-WB-FE-AUTH-064`: Erro retornado pela API com mensagem `'weak_password'`.
  - `TC-WB-FE-AUTH-065`: Erro retornado pela API com mensagem `'consent_required'`.
  - `TC-WB-FE-AUTH-066`: Erro 409 Conflict (e-mail já cadastrado).
  - `TC-WB-FE-AUTH-067`: Desativação do botão de submissão enquanto `loading === true`.
  - `TC-WB-FE-AUTH-068`: Botões sociais Google e Apple marcados com `disabled` e estilo visual desabilitado.
  - `TC-WB-FE-AUTH-069`: Link de transição entre Login e Registro preserva histórico.
  - `TC-WB-FE-AUTH-070`: Reset do estado de erro (`setError(null)`) a cada nova tentativa de submissão.
