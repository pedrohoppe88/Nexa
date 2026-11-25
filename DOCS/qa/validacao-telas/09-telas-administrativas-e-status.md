# Roteiro de Testes de QA: Telas Administrativas e Telas de Erro

- **Telas Alvo**: 
  - Gestão de Usuários (`/usuarios`)
  - Logs de Auditoria (`/logs`)
  - Telas de Erro HTTP e Resiliência (`/status/:code`)
- **Arquivos Fonte**: 
  - [`src/pages/Users.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Users.tsx)
  - [`src/pages/Logs.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Logs.tsx)
  - [`src/pages/Status.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Status.tsx)
- **Responsável QA**: Engenharia de Qualidade Nexa

---

## Casos de Teste das Telas Administrativas e Status

### TC-UI-ADM-001: Bloqueio de Acesso a `/usuarios` por Usuário Não-Administrador (RBAC Guard)
- **Tipo**: Segurança / RBAC
- **Prioridade**: P1
- **Pré-condições**: Usuário logado com papel comum (`role = 'user'`).
- **Passo a Passo**:
  1. No menu lateral, verificar que o item "Usuários" **não** está visível.
  2. Forçar a navegação digitando diretamente na barra de endereços: `http://localhost:5173/usuarios`.
- **Resultado Esperado**:
  - O componente intercepta o acesso através da guarda estrutural:
    ```ts
    if (user && user.role !== 'super_admin') navigate('/dashboard')
    ```
  - O usuário é redirecionado instantaneamente de volta para `/dashboard`.
  - A tela de gerenciamento de usuários não é renderizada nem por uma fração de segundo.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-ADM-002: Acesso Permitido à Gestão de Usuários para `super_admin`
- **Tipo**: Funcional / RBAC
- **Prioridade**: P1
- **Pré-condições**: Usuário logado com `role = 'super_admin'`.
- **Passo a Passo**:
  1. Acessar `/usuarios`.
  2. Verificar as colunas da tabela: Nome, E-mail, Empresa, Papel (Super Admin / Usuário) e Ações.
- **Resultado Esperado**:
  - O acesso é concedido com sucesso.
  - A lista de usuários cadastrados na plataforma é carregada via chamada autorizada a `/api/admin/users`.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-ADM-003: Bloqueio de Auto-Exclusão do Próprio Administrador Logado
- **Tipo**: Regra de Negócio / Segurança
- **Prioridade**: P1
- **Passo a Passo**:
  1. Na tabela de usuários, localizar a linha correspondente ao usuário atualmente autenticado.
  2. Observar o botão de lixeira ("Excluir").
- **Resultado Esperado**:
  - O botão de exclusão para o próprio usuário está desabilitado (`disabled`) ou oculto, impedindo que um administrador delete a si mesmo acidentalmente e tranque o sistema.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-ADM-004: Visualização e Filtragem de Logs de Auditoria por Severidade
- **Tipo**: Funcional / Auditoria
- **Prioridade**: P2
- **Pré-condições**: Logado como `super_admin`; acessar `/logs`.
- **Passo a Passo**:
  1. Acessar a tela de logs.
  2. Verificar a listagem com: Data/Hora, Evento, Nível (`info`, `warning`, `error`), Mensagem, Rota e IP.
  3. No filtro de nível, selecionar `"error"`.
- **Resultado Esperado**:
  - A tabela filtra instantaneamente, exibindo exclusivamente registros com badges vermelhos de erro.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-ADM-005: Inspeção de Metadados JSON de Logs em Modal / Expansor
- **Tipo**: Usabilidade / Técnico
- **Prioridade**: P3
- **Passo a Passo**:
  1. Localizar um log de auditoria que possua dados extras no campo `metadata`.
  2. Clicar no botão "Ver Detalhes" ou expandir a linha.
- **Resultado Esperado**:
  - Um bloco formatado com destaque de sintaxe exibe o JSON identado com 2 espaços (`JSON.stringify(log.metadata, null, 2)`).
  - Se `metadata` for nulo, a interface exibe traço `"-"` sem quebrar.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-ADM-006: Indicador Visual de Latência da API em Logs de Auditoria
- **Tipo**: Visual / Monitoramento
- **Prioridade**: P3
- **Passo a Passo**:
  1. Inspecionar a coluna "Latência" na tabela de logs.
- **Resultado Esperado**:
  - Requisições rápidas ($< 300\text{ms}$): exibidas em texto cinza/verde discreto.
  - Requisições lentas ($> 1000\text{ms}$): exibidas em destaque vermelho/âmbar alertando lentidão na rota do backend.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-ADM-007: Tela de Erro 404 (Página Não Encontrada)
- **Tipo**: Visual / Resiliência
- **Prioridade**: P2
- **Passo a Passo**:
  1. Digitar uma rota inexistente na barra de endereços (ex.: `http://localhost:5173/rota-que-nao-existe`).
- **Resultado Esperado**:
  - A rota curinga `*` direciona para `<Status defaultCode={404} />`.
  - Exibe a ilustração oficial de erro (`CatErrorArt`).
  - Título: `"Página não encontrada"`.
  - Subtítulo: `"O endereço acessado não existe ou foi movido."`.
  - Exibe botão `"Ir para o início"`, que redireciona o usuário de volta com segurança.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-ADM-008: Tela de Erro 403 (Acesso Negado)
- **Tipo**: Segurança / Visual
- **Prioridade**: P2
- **Passo a Passo**:
  1. Acessar `/status/403`.
- **Resultado Esperado**:
  - Título: `"Acesso negado"`.
  - Subtítulo: `"Você não tem permissão para acessar este recurso. Se achar que isso é um erro, entre em contato com o suporte."`.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-ADM-009: Tela de Erro 503 (Manutenção) e Botão "Tentar Novamente" com Health Check
- **Tipo**: Resiliência / Recuperação
- **Prioridade**: P1
- **Passo a Passo**:
  1. Acessar `/status/503` vindo da rota `/produtos`.
  2. Verificar a exibição do botão "Tentar novamente" com ícone `RefreshCw`.
  3. Clicar no botão "Tentar novamente" com o backend restabelecido.
- **Resultado Esperado**:
  - O ícone gira em animação (`animate-spin`) enquanto dispara fetch em `/api/health`.
  - Ao receber status 200 de saúde, o sistema redireciona automaticamente o usuário de volta para a rota em que ele estava (`/produtos`), utilizando o histórico armazenado em `location.state.from`.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-ADM-010: Tela de Erro 500 (Erro Interno do Servidor)
- **Tipo**: Resiliência / Visual
- **Prioridade**: P2
- **Passo a Passo**:
  1. Acessar `/status/500`.
- **Resultado Esperado**:
  - Título: `"Erro interno do servidor"`.
  - Subtítulo orienta o usuário a tentar novamente em alguns instantes.
  - Oferece ações seguras de retorno ao início ou recarregamento.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`
