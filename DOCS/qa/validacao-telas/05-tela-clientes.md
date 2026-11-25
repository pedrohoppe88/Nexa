# Roteiro de Testes de QA: Tela de Clientes e Histórico

- **Tela Alvo**: Cadastro e Gestão de Clientes B2B / B2C e Histórico de Compras
- **Rota**: `/clientes`
- **Arquivo Fonte**: [`src/pages/Clients.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Clients.tsx)
- **Responsável QA**: Engenharia de Qualidade Nexa

---

## Casos de Teste da Tela de Clientes

### TC-UI-CLI-001: Listagem Inicial de Clientes e Apresentação de Avatares
- **Tipo**: Visual / Layout
- **Prioridade**: P2
- **Passo a Passo**:
  1. Acessar `/clientes`.
  2. Verificar as colunas da tabela: Cliente (com avatar), Contato (E-mail/Telefone), Documento (CPF/CNPJ), Tipo de Perfil, Total Comprado, Ticket Médio, Status e Ações.
- **Resultado Esperado**:
  - Cada cliente exibe um avatar circular com as iniciais do nome (ex.: "RS" para "Restaurante Silva").
  - O total acumulado de compras está formatado em moeda BRL.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-CLI-002: Filtro por Segmento de Cliente (Tipo)
- **Tipo**: Funcional / Filtro
- **Prioridade**: P2
- **Passo a Passo**:
  1. Localizar o seletor "Tipo de Cliente".
  2. Testar a seleção das opções:
     - "Restaurante"
     - "Mercado"
     - "Empório"
     - "Distribuidor"
     - "Pessoa física"
- **Resultado Esperado**:
  - A tabela filtra estritamente os clientes correspondentes à categoria selecionada.
  - Ao selecionar "Todos", a listagem completa é restaurada.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-CLI-003: Busca Textual por Nome, E-mail ou Telefone
- **Tipo**: Funcional / Busca
- **Prioridade**: P2
- **Passo a Passo**:
  1. No campo de busca, digitar parte do telefone do cliente (ex.: `"9988"`).
  2. Limpar e digitar parte do e-mail (ex.: `"contato@emporio"`).
- **Resultado Esperado**:
  - A lista filtra dinamicamente a cada caractere digitado, encontrando o cliente correto.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-CLI-004: Máscara Automática de CPF (11 dígitos) e CNPJ (14 dígitos)
- **Tipo**: Usabilidade / Validação
- **Prioridade**: P2
- **Passo a Passo**:
  1. Clicar em "+ Novo Cliente".
  2. Digitar 11 dígitos no campo "CPF / CNPJ": `"12345678909"`.
     - Observar a aplicação da máscara: `123.456.789-09`.
  3. Limpar o campo e digitar 14 dígitos: `"12345678000199"`.
     - Observar a aplicação da máscara de CNPJ: `12.345.678/0001-99`.
- **Resultado Esperado**:
  - A interface formata automaticamente a pontuação conforme o comprimento numérico digitado.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-CLI-005: Abertura da Gaveta Lateral (*Drawer*) com Histórico de Compras
- **Tipo**: Funcional / Visual
- **Prioridade**: P1
- **Pré-condições**: Cliente com histórico prévio de compras.
- **Passo a Passo**:
  1. Na linha do cliente, clicar no botão de histórico ("Ver Compras").
  2. Observar a abertura da gaveta lateral à direita da tela.
  3. Inspecionar as informações exibidas:
     - Nome e contato do cliente.
     - Quantidade total de compras realizadas.
     - Ticket médio de compra.
     - Lista cronológica de pedidos com ID, data e valor monetário.
  4. Clicar no botão "X" para fechar o drawer.
- **Resultado Esperado**:
  - O drawer abre com animação suave sem quebrar a tabela de fundo.
  - As compras passadas são listadas com data formatada e valores em reais.
  - Ao fechar, o drawer desaparece completamente da tela.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-CLI-006: Cálculo do Ticket Médio no Card do Cliente
- **Tipo**: Funcional / Matemática
- **Prioridade**: P2
- **Pré-condições**: Cliente com 2 compras cadastradas: Pedido 1 = R$ 400,00 e Pedido 2 = R$ 600,00.
- **Passo a Passo**:
  1. Observar a coluna "Ticket Médio" para este cliente.
- **Resultado Esperado**:
  - Valor total de compras: R$ 1.000,00.
  - Ticket médio exibido: R$ 500,00 ($1000 / 2$).
  - Se um cliente nunca comprou nada, exibe `R$ 0,00` ou `-` sem erros de divisão por zero.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-CLI-007: Cadastro de Novo Cliente com Sucesso
- **Tipo**: Funcional / Happy Path
- **Prioridade**: P1
- **Passo a Passo**:
  1. Clicar em "+ Novo Cliente".
  2. Preencher Nome: `"Empório da Serra Alimentos"`.
  3. Preencher E-mail: `"compras@emporiodaserra.com.br"`.
  4. Preencher Telefone: `"(19) 98765-4321"`.
  5. Preencher CNPJ: `"23.456.789/0001-12"`.
  6. Selecionar Tipo: `"Empório"`.
  7. Preencher Endereço / Cidade: `"Campinas - SP"`.
  8. Clicar em "Salvar Cliente".
- **Resultado Esperado**:
  - O modal fecha automaticamente.
  - Notificação de sucesso é exibida.
  - O novo cliente aparece listado imediatamente na tabela.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-CLI-008: Validação de E-mail Inválido no Formulário de Cliente
- **Tipo**: Validação / Negativo
- **Prioridade**: P2
- **Passo a Passo**:
  1. No modal de cliente, preencher o e-mail sem arroba: `"cliente.invalido.com"`.
  2. Clicar em "Salvar".
- **Resultado Esperado**:
  - O navegador ou o validador de formulário acusa e-mail inválido, impedindo o envio.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-CLI-009: Edição dos Dados de Contato e Endereço do Cliente
- **Tipo**: Funcional / Edição
- **Prioridade**: P1
- **Passo a Passo**:
  1. Clicar em "Editar" na linha de um cliente.
  2. Alterar o telefone para um novo número.
  3. Clicar em "Salvar Alterações".
- **Resultado Esperado**:
  - A API processa a atualização e a tabela reflete o novo número imediatamente.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-CLI-010: Exclusão de Cliente com Histórico de Compras (Aviso de Integridade)
- **Tipo**: Regra de Negócio / Integridade
- **Prioridade**: P2
- **Passo a Passo**:
  1. Tentar excluir um cliente que já possui vendas registradas.
- **Resultado Esperado**:
  - O sistema exibe um aviso de alerta ou bloqueio, informando que clientes com histórico de compras não podem ser excluídos diretamente (ou devem ser inativados) para preservar a integridade contábil e de notas fiscais.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`
