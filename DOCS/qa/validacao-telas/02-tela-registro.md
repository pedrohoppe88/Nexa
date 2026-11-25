# Roteiro de Testes de QA: Tela de Registro / Onboarding

- **Tela Alvo**: Cadastro de Nova Empresa e Usuário Administrador
- **Rota**: `/register`
- **Arquivo Fonte**: [`src/pages/Register.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Register.tsx)
- **Responsável QA**: Engenharia de Qualidade Nexa

---

## Casos de Teste da Tela de Registro

### TC-UI-REG-001: Validação de Layout e Elementos Iniciais do Formulário
- **Tipo**: Visual / Layout
- **Prioridade**: P3
- **Pré-condições**: Acessar `/register`.
- **Passo a Passo**:
  1. Acessar a tela de cadastro.
  2. Verificar a presença dos 4 campos principais:
     - "Seu nome completo" (com ícone `User`)
     - "Nome da empresa / fazenda" (com ícone `Building2`)
     - "E-mail corporativo" (com ícone `Mail`)
     - "Senha de acesso" (com ícone `Lock` e botão de visualização)
  3. Verificar o medidor de força de senha posicionado abaixo do campo de senha.
  4. Verificar a caixa de seleção de aceite de termos e links para os modais LGPD.
  5. Verificar o botão principal "Criar conta e começar".
  6. Verificar o link "Já tem conta? Faça login".
- **Resultado Esperado**:
  - Todos os elementos visuais estão presentes e alinhados conforme o design system.
  - O medidor de senha inicia vazio com a barra na cor neutra `bg-slate-200` e o texto "Muito fraca".
  - O checkbox de consentimento inicia desmarcado.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-REG-002: Tentativa de Submissão com Campos Obrigatórios em Branco
- **Tipo**: Validação de Campo / Negativo
- **Prioridade**: P1
- **Passo a Passo**:
  1. Manter todos os campos vazios.
  2. Clicar no botão "Criar conta e começar".
- **Dados de Teste**: Nenhum campo preenchido.
- **Resultado Esperado**:
  - A submissão é bloqueada no cliente.
  - Exibe alerta no topo: `"Preencha todos os campos obrigatórios."`.
  - Nenhum dado é enviado para a API.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-REG-003: Validação Dinâmica do Medidor de Força de Senha (Critérios Graduais)
- **Tipo**: Funcional / Usabilidade
- **Prioridade**: P2
- **Passo a Passo**:
  1. Digitar uma senha com apenas letras minúsculas: `"senha"`.
     - Observar a cor e rótulo do medidor.
  2. Adicionar letras maiúsculas: `"senhaABC"`.
     - Observar atualização do medidor.
  3. Adicionar números: `"senhaABC123"`.
     - Observar atualização do medidor.
  4. Adicionar símbolos especiais: `"senhaABC123!@"`.
     - Observar se a regra de comprimento ($\ge 12$ caracteres) foi atendida.
- **Dados de Teste**:
  - Nível 1: `"senha"` $\rightarrow$ 1 critério atendido $\rightarrow$ Cor `bg-red-400`, Rótulo `"Fraca"`.
  - Nível 2: `"senhaABC"` $\rightarrow$ 2 critérios atendidos $\rightarrow$ Cor `bg-amber-400`, Rótulo `"Razoável"`.
  - Nível 3: `"senhaABC123"` $\rightarrow$ 3 critérios atendidos $\rightarrow$ Cor `bg-amber-400`, Rótulo `"Boa"`.
  - Nível 4: `"senhaABC123!@"` $\rightarrow$ 4 critérios (falta comprimento total $\ge 12$) $\rightarrow$ Cor `bg-lime-500`, Rótulo `"Forte"`.
  - Nível 5: `"NexaAgro@2026Forte!"` $\rightarrow$ Todos os 5 critérios atendidos $\rightarrow$ Cor `bg-emerald-500`, Rótulo `"Muito forte"`.
- **Resultado Esperado**:
  - O medidor e a barra de progresso respondem instantaneamente a cada tecla digitada sem atrasos na interface.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-REG-004: Bloqueio de Submissão por Senha Fora dos Padrões de Segurança
- **Tipo**: Segurança / Negativo
- **Prioridade**: P1
- **Passo a Passo**:
  1. Preencher Nome: `"Carlos Fazendeiro"`.
  2. Preencher Empresa: `"Fazenda Boa Esperança"`.
  3. Preencher E-mail: `"carlos@boaesperanca.com"`.
  4. Preencher Senha fraca: `"12345678"`.
  5. Marcar o checkbox de consentimento.
  6. Clicar em "Criar conta e começar".
- **Dados de Teste**: Senha `"12345678"` (não atende maiúsculas, minúsculas, símbolos nem comprimento $\ge 12$).
- **Resultado Esperado**:
  - A submissão é interceptada pela função `isStrongPassword(password)`.
  - Alerta exibido: `"A senha deve ter no mínimo 12 caracteres e conter letra minúscula, letra maiúscula, número e símbolo."`.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-REG-005: Bloqueio por Ausência de Consentimento LGPD
- **Tipo**: Conformidade / Regra de Negócio
- **Prioridade**: P1
- **Passo a Passo**:
  1. Preencher todos os campos com dados válidos e senha forte.
  2. Deixar a caixa de seleção de aceite de termos desmarcada.
  3. Clicar no botão "Criar conta e começar".
- **Dados de Teste**:
  - Checkbox desmarcado (`accept = false`).
- **Resultado Esperado**:
  - A submissão é bloqueada.
  - Alerta exibido: `"Você precisa aceitar os termos para continuar."`.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-REG-006: Abertura e Leitura do Modal de "Termos de Uso"
- **Tipo**: Funcional / LGPD
- **Prioridade**: P2
- **Passo a Passo**:
  1. Clicar no link em destaque "Termos de Uso".
  2. Verificar a exibição da janela modal sobreposta com fundo escurecido.
  3. Verificar a presença do cabeçalho com o título "Termos de Uso do Nexa Solution".
  4. Rolar o conteúdo do texto legal até o final.
  5. Clicar no botão "Fechar" ou no botão "X" do topo do modal.
- **Resultado Esperado**:
  - O modal abre suavemente com rolagem interna de texto.
  - Ao clicar em "Fechar" ou no "X", o modal fecha e o foco retorna ao formulário sem perda dos campos já preenchidos.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-REG-007: Abertura do Modal de "Política de Privacidade" e Fechamento com a Tecla `Escape`
- **Tipo**: Acessibilidade / Funcional
- **Prioridade**: P3
- **Passo a Passo**:
  1. Clicar no link "Política de Privacidade".
  2. Verificar a abertura do modal correspondente com as cláusulas LGPD de tratamento de dados.
  3. Pressionar a tecla `Esc` (Escape) no teclado físico.
- **Resultado Esperado**:
  - O listener de janela captura a tecla `Escape`.
  - O modal é fechado imediatamente.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-REG-008: Tratamento de E-mail Já Cadastrado (Conflito HTTP 409)
- **Tipo**: Funcional / Negativo
- **Prioridade**: P1
- **Passo a Passo**:
  1. Preencher o formulário utilizando um e-mail que já existe na base de dados.
  2. Fornecer senha forte e marcar os termos.
  3. Clicar em "Criar conta e começar".
- **Dados de Teste**: E-mail duplicado `"admin@nexa.com"`.
- **Resultado Esperado**:
  - O backend retorna status 409 Conflict.
  - O formulário exibe mensagem clara: e-mail já cadastrado, sugerindo que o usuário realize o login.
  - O botão de cadastro é reabilitado para nova tentativa.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-REG-009: Cadastro com Sucesso, Criação de Conta e Redirecionamento
- **Tipo**: Funcional / Happy Path
- **Prioridade**: P1
- **Passo a Passo**:
  1. Preencher Nome: `"Ana Engenheira Agrônoma"`.
  2. Preencher Empresa: `"Cooperativa Agro Verde"`.
  3. Preencher E-mail inédito: `"ana@agroverde.com.br"`.
  4. Preencher Senha: `"AgroNexa#2026Forte!"`.
  5. Marcar a caixa de aceite dos termos.
  6. Clicar em "Criar conta e começar".
- **Resultado Esperado**:
  - O botão exibe o spinner e o texto `"Cadastrando..."`.
  - A API cria a empresa e o usuário administrador.
  - A sessão é inicializada automaticamente.
  - Redireciona para o `/dashboard`.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-REG-010: Retorno para a Tela de Login
- **Tipo**: Navegação
- **Prioridade**: P3
- **Passo a Passo**:
  1. Clicar no link "Já tem conta? Faça login".
- **Resultado Esperado**:
  - Transição de rota para `/login` sem recarregar a janela.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`
