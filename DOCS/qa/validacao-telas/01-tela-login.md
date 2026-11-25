# Roteiro de Testes de QA: Tela de Login

- **Tela Alvo**: Autenticação de Usuário
- **Rota**: `/login`
- **Arquivo Fonte**: [`src/pages/Login.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Login.tsx)
- **Responsável QA**: Engenharia de Qualidade Nexa

---

## Casos de Teste da Tela de Login

### TC-UI-LOG-001: Validação de Layout e Elementos Visuais Iniciais
- **Tipo**: Visual / Layout
- **Prioridade**: P3
- **Pré-condições**: Usuário não autenticado; acessar a URL `/login`.
- **Passo a Passo**:
  1. Abrir o navegador e acessar `http://localhost:5173/login`.
  2. Inspecionar o título e subtítulo da página.
  3. Verificar a presença dos campos de e-mail e senha com seus respectivos ícones.
  4. Verificar a presença do botão de visibilidade de senha (ícone de olho).
  5. Verificar o checkbox "Manter-me conectado" (marcado por padrão).
  6. Verificar os botões sociais (Google e Apple).
  7. Verificar o link "Cadastre sua empresa".
- **Dados de Teste**: N/A
- **Resultado Esperado**:
  - Título exibe "Bem-vindo de volta" e subtítulo "Acesse sua conta para continuar.".
  - Campo de e-mail possui placeholder `voce@empresa.com`.
  - Campo de senha possui placeholder `••••••••` e tipo inicial `password`.
  - Checkbox "Manter-me conectado" inicia marcado (`checked = true`).
  - Botões Google e Apple estão estilizados com classe desabilitada, opacidade reduzida e atributo `disabled`.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-LOG-002: Submissão com Campos Vazios (Validação em Tempo de Execução)
- **Tipo**: Validação de Campo / Negativo
- **Prioridade**: P2
- **Pré-condições**: Tela de login aberta e campos em branco.
- **Passo a Passo**:
  1. Deixar os campos "E-mail corporativo" e "Senha" totalmente vazios.
  2. Clicar no botão "Entrar" (`data-testid="login-submit-btn"`).
- **Dados de Teste**:
  - E-mail: `""`
  - Senha: `""`
- **Resultado Esperado**:
  - A página não recarrega.
  - Nenhuma requisição de rede para a API é disparada.
  - Um alerta visual vermelho (`data-testid="login-error"`, `role="alert"`) é exibido com o texto exato: `"Preencha e-mail e senha para continuar."`.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-LOG-003: Submissão com Apenas Senha Preenchida (Omissão de E-mail)
- **Tipo**: Validação de Campo / Negativo
- **Prioridade**: P2
- **Pré-condições**: Tela de login aberta.
- **Passo a Passo**:
  1. Deixar o campo de e-mail em branco.
  2. Digitar uma senha no campo "Senha".
  3. Clicar no botão "Entrar".
- **Dados de Teste**:
  - E-mail: `""`
  - Senha: `"1234567890"`
- **Resultado Esperado**:
  - O alerta vermelho permanece exibindo `"Preencha e-mail e senha para continuar."`.
  - O botão de login não entra em estado de carregamento permanente.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-LOG-004: Alternância de Visibilidade da Senha (Show/Hide Password)
- **Tipo**: Usabilidade / Funcional
- **Prioridade**: P3
- **Pré-condições**: Tela de login aberta.
- **Passo a Passo**:
  1. Digitar o valor `"SenhaSegura@2026"` no campo de senha.
  2. Constatar que os caracteres aparecem mascarados com bolinhas (`••••••••`).
  3. Clicar no botão com ícone de olho (`data-testid="login-show-password-btn"`).
  4. Observar a exibição do texto da senha e o ícone do botão.
  5. Clicar novamente no botão de olho.
- **Dados de Teste**: Senha `"SenhaSegura@2026"`
- **Resultado Esperado**:
  - No passo 3: o input muda o tipo para `type="text"`, o texto `"SenhaSegura@2026"` fica legível, o ícone muda para `EyeOff` e o `aria-label` muda para `"Ocultar senha"`.
  - No passo 5: o input volta para `type="password"`, os caracteres voltam a ficar ocultos e o `aria-label` volta para `"Mostrar senha"`.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-LOG-005: Login com Credenciais Inválidas (Erro 401)
- **Tipo**: Funcional / Negativo
- **Prioridade**: P1
- **Pré-condições**: Servidor backend ativo.
- **Passo a Passo**:
  1. Digitar um e-mail não cadastrado ou com senha incorreta.
  2. Clicar no botão "Entrar".
  3. Observar o estado do botão durante a requisição e a resposta em tela.
- **Dados de Teste**:
  - E-mail: `"usuario.inexistente@nexa.com"`
  - Senha: `"SenhaIncorreta!123"`
- **Resultado Esperado**:
  - Durante o envio: o botão fica desabilitado (`disabled`), exibe um spinner animado (`Loader2`) e o texto muda para `"Entrando..."`.
  - Após a resposta 401 da API: o botão volta ao estado normal com o texto `"Entrar"`.
  - Um box de alerta vermelho surge exibindo: `"Não foi possível entrar. Tente novamente."`.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-LOG-006: Tratamento de Excesso de Requisições / Rate Limit (HTTP 429)
- **Tipo**: Resiliência / Segurança
- **Prioridade**: P2
- **Pré-condições**: Disparar mais de 5 tentativas consecutivas de login inválidas para acionar a política de segurança anti-brute-force do backend.
- **Passo a Passo**:
  1. Submeter repetidamente credenciais erradas no formulário.
  2. Aguardar a resposta HTTP 429 Too Many Requests.
- **Dados de Teste**: Credenciais repetidas em rajada.
- **Resultado Esperado**:
  - O sistema exibe o alerta de erro específico: `"Muitas requisições. Aguarde alguns instantes e tente novamente."`.
  - O usuário não é redirecionado, podendo aguardar na tela.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-LOG-007: Redirecionamento Automático para Tela 503 Quando Backend em Manutenção
- **Tipo**: Resiliência / Tratamento de Falha
- **Prioridade**: P1
- **Pré-condições**: Simular ou disparar indisponibilidade de backend (retornando status 503 Service Unavailable).
- **Passo a Passo**:
  1. Preencher credenciais no formulário.
  2. Clicar em "Entrar".
  3. A API responde com status 503.
- **Dados de Teste**: E-mail e senha quaisquer.
- **Resultado Esperado**:
  - A aplicação intercepta o status 503 no bloco `catch`.
  - Executa redirecionamento imediato para a URL `/status/503`.
  - O objeto de histórico `location.state` armazena `{ from: '/login' }` para permitir retorno posterior.
  - A tela exibe a ilustração e a mensagem `"Sistema em manutenção"`.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-LOG-008: Login com Sucesso e Redirecionamento para o Dashboard
- **Tipo**: Funcional / Caminho Feliz (Happy Path)
- **Prioridade**: P1
- **Pré-condições**: Usuário cadastrado previamente e backend ativo.
- **Passo a Passo**:
  1. Digitar e-mail corporativo válido.
  2. Digitar a senha correta associada à conta.
  3. Clicar no botão "Entrar".
- **Dados de Teste**:
  - E-mail: `"admin@nexa.com"`
  - Senha: `"AdminNexa@2026"`
- **Resultado Esperado**:
  - Botão entra em estado de carregamento `"Entrando..."`.
  - O token JWT e os dados do usuário são salvos no contexto e persistidos no `localStorage` com a chave `'nexa.auth.user'`.
  - A aplicação redireciona automaticamente para a URL `/dashboard`.
  - A tela inicial do painel é renderizada.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-LOG-009: Persistência do Checkbox "Manter-me Conectado"
- **Tipo**: Funcional / Usabilidade
- **Prioridade**: P3
- **Pré-condições**: Tela de login aberta.
- **Passo a Passo**:
  1. Clicar sobre a caixa de seleção ou sobre o rótulo "Manter-me conectado".
  2. Observar a desmarcação do checkbox.
  3. Clicar novamente.
- **Dados de Teste**: N/A
- **Resultado Esperado**:
  - O estado do checkbox alterna perfeitamente entre marcado (`checked = true`) e desmarcado (`checked = false`).
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-LOG-010: Navegação para a Tela de Cadastro
- **Tipo**: Navegação
- **Prioridade**: P2
- **Pré-condições**: Tela de login aberta.
- **Passo a Passo**:
  1. Localizar o link "Cadastre sua empresa" (`data-testid="login-register-link"`).
  2. Clicar no link.
- **Dados de Teste**: N/A
- **Resultado Esperado**:
  - A rota do navegador muda instantaneamente para `/register`.
  - A tela de criação de conta é exibida sem recarregar a página (Single Page Application).
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`
