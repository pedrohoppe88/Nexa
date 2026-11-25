# Roteiro de Testes de QA: Tela de Catálogo de Produtos e Estoque

- **Tela Alvo**: Gestão de Catálogo de Produtos e Inventário Agrícola
- **Rota**: `/produtos`
- **Arquivo Fonte**: [`src/pages/Products.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Products.tsx)
- **Responsável QA**: Engenharia de Qualidade Nexa

---

## Casos de Teste da Tela de Produtos

### TC-UI-PRD-001: Validação dos Elementos de Interface e Listagem Inicial
- **Tipo**: Visual / Layout
- **Prioridade**: P2
- **Passo a Passo**:
  1. Acessar `/produtos`.
  2. Verificar a barra de ações:
     - Campo de busca textual com ícone de lupa.
     - Filtro seletor de status ("Todos", "Ativos", "Inativos").
     - Filtro seletor de categorias.
     - Botão verde em destaque "+ Novo Produto".
  3. Verificar os cabeçalhos da tabela: Produto/SKU, Categoria, Unidade, Preço de Venda, Custo, Margem, Estoque, Status e Ações.
- **Resultado Esperado**:
  - A tabela carrega com os produtos vindos da API.
  - Se a lista estiver vazia, exibe mensagem amigável de estado vazio (*empty state*) incentivando o primeiro cadastro.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-PRD-002: Busca Textual em Tempo Real por Nome de Produto
- **Tipo**: Funcional / Filtro
- **Prioridade**: P2
- **Passo a Passo**:
  1. Digitar o nome `"Semente"` no campo de busca.
- **Resultado Esperado**:
  - A tabela filtra instantaneamente, exibindo apenas os itens cujo nome contenha o termo digitado.
  - O filtro é insensível a maiúsculas/minúsculas.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-PRD-003: Busca por Código SKU e Código de Barras (EAN)
- **Tipo**: Funcional / Filtro
- **Prioridade**: P2
- **Passo a Passo**:
  1. Limpar a busca e digitar um código SKU específico: `"FERT-NPK-10"`.
  2. Limpar a busca e digitar um código de barras numérico: `"7891234567890"`.
- **Resultado Esperado**:
  - Em ambos os testes, a tabela isola com exatidão o produto associado ao identificador pesquisado.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-PRD-004: Filtragem Combinada por Status ("Ativo" vs "Inativo")
- **Tipo**: Funcional / Filtro
- **Prioridade**: P3
- **Passo a Passo**:
  1. Selecionar a opção "Ativos" no dropdown de status.
     - Verificar se apenas produtos com tag verde "Ativo" permanecem visíveis.
  2. Selecionar a opção "Inativos".
     - Verificar se apenas produtos desativados aparecem na tabela.
- **Resultado Esperado**:
  - Nenhuma discrepância de status entre a opção selecionada e as linhas exibidas.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-PRD-005: Alerta Visual de Estoque Baixo ou Esgotado
- **Tipo**: Visual / Regra de Negócio
- **Prioridade**: P2
- **Pré-condições**: Produto cadastrado com `stockQuantity <= stockMin`.
- **Passo a Passo**:
  1. Localizar na tabela um produto cuja quantidade em estoque esteja no limite mínimo ou zerada (ex.: Estoque = 3 e Mínimo = 5).
  2. Observar a coluna de estoque.
- **Resultado Esperado**:
  - O indicador de estoque exibe um ícone de advertência (`AlertTriangle`) e texto em cor de alerta (âmbar/vermelho), alertando o operador da necessidade de reposição.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-PRD-006: Paginação da Tabela de Produtos
- **Tipo**: Funcional / Navegação de Dados
- **Prioridade**: P3
- **Pré-condições**: Mais de 10 produtos cadastrados no sistema.
- **Passo a Passo**:
  1. Rolar até a barra de paginação no rodapé da tabela.
  2. Verificar se o botão "Anterior" está desabilitado na primeira página.
  3. Clicar no botão "Próximo" (ou no número 2).
  4. Observar a troca dos 10 itens da tabela.
  5. Clicar em "Anterior" para retornar à página 1.
- **Resultado Esperado**:
  - A navegação ocorre de forma fluida sem recarregar a tela.
  - O contador indica a fatia correta (ex.: "Mostrando 1 a 10 de 25 produtos").
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-PRD-007: Abertura do Modal "+ Novo Produto" e Limpeza Prévia de Campos
- **Tipo**: Funcional / Modal
- **Prioridade**: P2
- **Passo a Passo**:
  1. Clicar no botão verde "+ Novo Produto".
  2. Inspecionar a janela modal aberta.
- **Resultado Esperado**:
  - O modal abre com o título "Novo Produto".
  - Todos os campos de texto iniciam vazios.
  - A unidade padrão selecionada é "un" (unidade).
  - O status padrão é "ativo".
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-PRD-008: Cálculo em Tempo Real de Margem Bruta e Margem Percentual no Modal
- **Tipo**: Funcional / Cálculo Matemático
- **Prioridade**: P1
- **Passo a Passo**:
  1. No modal de produto, digitar no campo "Custo (R$)": `"100,00"`.
  2. Digitar no campo "Preço de Venda (R$)": `"160,00"`.
  3. Observar os campos calculados de visualização de margem.
- **Dados de Teste**:
  - Custo = R$ 100,00
  - Preço de Venda = R$ 160,00
- **Resultado Esperado**:
  - A margem bruta é calculada instantaneamente: $\text{Margem} = R\$\ 160,00 - R\$\ 100,00 = R\$\ 60,00$.
  - A margem percentual é calculada: $(60 / 160) \times 100 = 37,50\%$.
  - Nenhum botão de "Calcular" é necessário; a reação ao teclado é instantânea.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-PRD-009: Validação de Margem Negativa (Preço Menor que o Custo)
- **Tipo**: Validação de Campo / Regra Comercial
- **Prioridade**: P2
- **Passo a Passo**:
  1. Digitar Custo: `"150,00"`.
  2. Digitar Preço de Venda: `"100,00"`.
  3. Observar a indicação visual de margem.
- **Resultado Esperado**:
  - A margem exibe valor negativo (-R$ 50,00 e -50%) em cor vermelha de advertência, alertando o operador de que o produto está sendo precificado com prejuízo.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-PRD-010: Validação de Campos Obrigatórios na Criação de Produto
- **Tipo**: Validação / Negativo
- **Prioridade**: P1
- **Passo a Passo**:
  1. No modal de novo produto, deixar o campo "Nome do Produto" em branco.
  2. Clicar em "Salvar Produto".
- **Resultado Esperado**:
  - A submissão é bloqueada.
  - Alerta no modal: `"O nome do produto é obrigatório."`.
  - A requisição POST não é enviada ao backend.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-PRD-011: Cadastro de Produto com Sucesso e Inclusão na Tabela
- **Tipo**: Funcional / Happy Path
- **Prioridade**: P1
- **Passo a Passo**:
  1. Preencher Nome: `"Adubo Fosfatado Extra 50kg"`.
  2. Preencher SKU: `"ADU-FOS-50"`.
  3. Preencher Código de Barras: `"7899876543210"`.
  4. Selecionar Unidade: `"sc"` ou `"kg"`.
  5. Preencher Preço de Venda: `"180,00"`.
  6. Preencher Custo: `"120,00"`.
  7. Preencher Estoque Atual: `"150"`.
  8. Preencher Estoque Mínimo: `"20"`.
  9. Clicar em "Salvar Produto".
- **Resultado Esperado**:
  - Botão entra em estado de salvamento desabilitado.
  - A API responde 200 OK.
  - O modal é fechado automaticamente.
  - Uma notificação de sucesso surge.
  - O novo produto aparece no topo da lista na tabela sem necessidade de recarregar a página (F5).
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-PRD-012: Edição de Produto Existente
- **Tipo**: Funcional / Edição
- **Prioridade**: P1
- **Passo a Passo**:
  1. Localizar um produto na tabela e clicar no botão de lápis ("Editar").
  2. Verificar se o modal abre com o título "Editar Produto" e com todos os dados preenchidos previamente.
  3. Alterar o preço de venda para `"200,00"`.
  4. Clicar em "Salvar Alterações".
- **Resultado Esperado**:
  - A API executa a chamada PUT `/api/products/:id`.
  - O modal fecha e a linha correspondente na tabela reflete o novo preço de R$ 200,00 imediatamente.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-PRD-013: Exclusão de Produto com Confirmação em Modal
- **Tipo**: Funcional / Segurança
- **Prioridade**: P1
- **Passo a Passo**:
  1. Clicar no ícone de lixeira ("Excluir") em um produto de teste.
  2. Verificar a exibição do diálogo de confirmação: `"Tem certeza que deseja excluir o produto?"`.
  3. Clicar em "Cancelar" $\rightarrow$ O diálogo fecha e o produto permanece na lista.
  4. Clicar novamente em "Excluir" e em seguida confirmar em "Sim, Excluir".
- **Resultado Esperado**:
  - Chamada DELETE enviada à API.
  - O produto é removido visualmente da tabela.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-PRD-014: Fechamento do Modal sem Salvar Dados (Ação de Cancelar)
- **Tipo**: Usabilidade
- **Prioridade**: P3
- **Passo a Passo**:
  1. Abrir o modal de novo produto.
  2. Digitar dados temporários em alguns campos.
  3. Clicar no botão "Cancelar" ou no ícone "X" de fechamento.
- **Resultado Esperado**:
  - O modal é fechado. Nenhuma alteração é gravada. Ao abrir novamente o modal, os campos iniciam limpos.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`
