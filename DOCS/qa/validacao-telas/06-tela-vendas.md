# Roteiro de Testes de QA: Tela de Emissão e Gestão de Vendas

- **Tela Alvo**: Emissão de Pedidos, Carrinho e Faturamento de Vendas
- **Rota**: `/vendas`
- **Arquivo Fonte**: [`src/pages/Sales.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Sales.tsx)
- **Responsável QA**: Engenharia de Qualidade Nexa

---

## Casos de Teste da Tela de Vendas

### TC-UI-VEN-001: Listagem de Vendas e Status das Transações
- **Tipo**: Visual / Layout
- **Prioridade**: P2
- **Passo a Passo**:
  1. Acessar `/vendas`.
  2. Verificar as colunas da tabela: ID do Pedido, Cliente, Data da Venda, Valor Total, Lucro Estimado, Forma de Pagamento, Status e Ações.
- **Resultado Esperado**:
  - As vendas aparecem ordenadas por data decrescente.
  - As tags de status apresentam as cores corretas:
    - "Pago" $\rightarrow$ Verde (`bg-emerald-100 text-emerald-700`).
    - "Pendente" $\rightarrow$ Amarelo/Âmbar (`bg-amber-100 text-amber-700`).
    - "Cancelado" $\rightarrow$ Vermelho suave (`bg-rose-100 text-rose-700`).
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-VEN-002: Filtro por Status da Venda ("Pago", "Pendente", "Cancelado")
- **Tipo**: Funcional / Filtro
- **Prioridade**: P2
- **Passo a Passo**:
  1. Clicar no filtro de status e selecionar "Pendente".
     - Constatar que apenas pedidos com pagamento em aberto aparecem.
  2. Alternar para "Cancelado".
     - Constatar que apenas pedidos cancelados aparecem.
- **Resultado Esperado**:
  - O filtro isola estritamente os pedidos correspondentes ao status escolhido.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-VEN-003: Abertura do Modal de "Nova Venda" e Seleção de Cliente
- **Tipo**: Funcional / Fluxo de Venda
- **Prioridade**: P1
- **Passo a Passo**:
  1. Clicar no botão "+ Nova Venda".
  2. No modal, localizar o campo de seleção de cliente.
  3. Clicar no dropdown e buscar por um cliente cadastrado (ex.: "Restaurante Silva").
- **Resultado Esperado**:
  - O modal é exibido com o título "Registrar Nova Venda".
  - O cliente selecionado é vinculado à venda.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-VEN-004: Adição Dinâmica de Múltiplos Produtos ao Carrinho da Venda
- **Tipo**: Funcional / Carrinho
- **Prioridade**: P1
- **Passo a Passo**:
  1. No modal de venda, clicar em "+ Adicionar Item".
  2. Selecionar o Produto A (ex.: "Milho Verde").
  3. Informar Quantidade: `10` unidades a R$ 5,00 cada.
  4. Clicar novamente em "+ Adicionar Item".
  5. Selecionar o Produto B (ex.: "Tomate Italiano").
  6. Informar Quantidade: `20` kg a R$ 8,00 cada.
- **Resultado Esperado**:
  - Duas linhas de produtos são renderizadas no carrinho.
  - Subtotal do Item 1: R$ 50,00 ($10 \times 5$).
  - Subtotal do Item 2: R$ 160,00 ($20 \times 8$).
  - Somatório total da venda atualizado no rodapé: R$ 210,00 ($50 + 160$).
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-VEN-005: Remoção de Item do Carrinho e Recálculo Automático
- **Tipo**: Funcional / Usabilidade
- **Prioridade**: P2
- **Passo a Passo**:
  1. Com os dois produtos adicionados no carrinho (Total: R$ 210,00), clicar no ícone de lixeira do Item 1 (Milho Verde - R$ 50,00).
- **Resultado Esperado**:
  - O item é removido imediatamente da lista.
  - O total geral da venda é recalculado automaticamente para R$ 160,00.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-VEN-006: Cálculo Automático do Lucro Estimado da Venda
- **Tipo**: Funcional / Regra de Negócio
- **Prioridade**: P1
- **Passo a Passo**:
  1. Adicionar um produto com Preço de Venda = R$ 100,00 e Preço de Custo cadastrado = R$ 60,00.
  2. Informar Quantidade = 5.
  3. Observar o campo "Lucro Estimado" no resumo da venda.
- **Dados de Teste**:
  - Faturamento Total = R$ 500,00 ($5 \times 100$).
  - Custo Total = R$ 300,00 ($5 \times 60$).
- **Resultado Esperado**:
  - O lucro estimado exibido deve ser exatamente R$ 200,00 ($500 - 300$), em destaque positivo verde.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-VEN-007: Seleção de Forma de Pagamento e Quantidade de Parcelas
- **Tipo**: Funcional / Pagamento
- **Prioridade**: P2
- **Passo a Passo**:
  1. No campo "Forma de Pagamento", selecionar "Cartão de Crédito".
  2. No campo "Parcelas", selecionar "3x".
- **Resultado Esperado**:
  - Para uma venda de R$ 300,00, a interface indica a previsão das parcelas (ex.: "3 parcelas de R$ 100,00").
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-VEN-008: Validação Pré-Envio: Bloqueio com Carrinho Vazio ou Sem Cliente
- **Tipo**: Validação / Negativo
- **Prioridade**: P1
- **Passo a Passo**:
  1. Abrir o modal de nova venda.
  2. Sem selecionar cliente e sem adicionar nenhum item, clicar no botão "Concluir Venda".
- **Resultado Esperado**:
  - A submissão é bloqueada.
  - Mensagem de erro em destaque: `"Selecione um cliente e adicione ao menos um produto."`.
  - Nenhuma requisição POST é disparada.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-VEN-009: Conclusão de Venda com Sucesso e Atualização da Tabela
- **Tipo**: Funcional / Happy Path
- **Prioridade**: P1
- **Passo a Passo**:
  1. Preencher Cliente, 1 Produto, Quantidade, Forma de Pagamento (PIX) e Status = "Pago".
  2. Clicar em "Concluir Venda".
- **Resultado Esperado**:
  - Botão entra em estado de processamento.
  - Modal é fechado.
  - Notificação de venda concluída com sucesso.
  - A venda surge no topo da tabela com o status "Pago".
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-VEN-010: Cancelamento de Venda e Mudança de Status
- **Tipo**: Funcional / Cancelamento
- **Prioridade**: P1
- **Passo a Passo**:
  1. Localizar uma venda no status "Pendente".
  2. Clicar no menu de ações e selecionar "Cancelar Venda".
  3. Confirmar o cancelamento no diálogo modal.
- **Resultado Esperado**:
  - O status da venda muda imediatamente para "Cancelado" (tag vermelha suave).
  - O estoque dos produtos que compunham a venda é estornado pelo backend.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`
