# Roteiro de Testes de QA: Tela Financeiro e Fluxo de Caixa

- **Tela Alvo**: Controle Financeiro, Fluxo de Caixa e Lançamentos
- **Rota**: `/financeiro`
- **Arquivo Fonte**: [`src/pages/Finance.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Finance.tsx)
- **Responsável QA**: Engenharia de Qualidade Nexa

---

## Casos de Teste da Tela Financeira

### TC-UI-FIN-001: Validação dos Cards de Balanço Financeiro
- **Tipo**: Visual / Matemática
- **Prioridade**: P1
- **Passo a Passo**:
  1. Acessar `/financeiro`.
  2. Verificar os 3 cards superiores:
     - **Total de Receitas**: somatório de entradas financeiras no período.
     - **Total de Despesas**: somatório de saídas operacionais no período.
     - **Saldo Líquido**: apuração matemática $\text{Receitas} - \text{Despesas}$.
- **Resultado Esperado**:
  - Os valores estão devidamente formatados em BRL.
  - Se o Saldo Líquido for positivo: exibido em verde com ícone `ArrowUpRight`.
  - Se o Saldo Líquido for negativo: exibido em vermelho com ícone `ArrowDownRight`.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-FIN-002: Alternância de Abas ("Todas", "Receitas", "Despesas")
- **Tipo**: Funcional / Filtro
- **Prioridade**: P2
- **Passo a Passo**:
  1. Clicar na aba "Receitas" $\rightarrow$ A tabela exibe apenas entradas financeiras.
  2. Clicar na aba "Despesas" $\rightarrow$ A tabela exibe apenas saídas financeiras.
  3. Clicar na aba "Todas" $\rightarrow$ Ambas as movimentações são exibidas de forma consolidada.
- **Resultado Esperado**:
  - A troca de abas é instantânea, sem atrasos de requisição e mantendo o foco correto.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-FIN-003: Lançamento de Nova Receita Financeira
- **Tipo**: Funcional / Lançamento
- **Prioridade**: P1
- **Passo a Passo**:
  1. Clicar em "+ Nova Transação".
  2. Selecionar Tipo: "Receita".
  3. Informar Descrição: `"Venda direta de milho à vista"`.
  4. Informar Valor: `"2.500,00"`.
  5. Informar Data: Data de hoje.
  6. Selecionar Categoria: `"Venda Agrícola"`.
  7. Selecionar Status: `"Pago"`.
  8. Clicar em "Salvar Lançamento".
- **Resultado Esperado**:
  - Modal é fechado.
  - O card de Total de Receitas e o Saldo Líquido sofrem acréscimo de R$ 2.500,00 imediatamente.
  - A movimentação surge na tabela como entrada (valor em verde).
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-FIN-004: Lançamento de Nova Despesa Operacional
- **Tipo**: Funcional / Lançamento
- **Prioridade**: P1
- **Passo a Passo**:
  1. Clicar em "+ Nova Transação".
  2. Selecionar Tipo: "Despesa".
  3. Informar Descrição: `"Manutenção do Trator e Combustível"`.
  4. Informar Valor: `"850,00"`.
  5. Selecionar Categoria: `"Manutenção de Maquinário"`.
  6. Selecionar Status: `"Pago"`.
  7. Clicar em "Salvar Lançamento".
- **Resultado Esperado**:
  - O card de Despesas aumenta em R$ 850,00.
  - O Saldo Líquido é reduzido em R$ 850,00.
  - A linha é exibida na tabela com sinal negativo e cor vermelha.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-FIN-005: Validação de Valor Zero ou Negativo no Lançamento
- **Tipo**: Validação / Negativo
- **Prioridade**: P2
- **Passo a Passo**:
  1. No modal de transação, tentar salvar com Valor `"0,00"` ou vazio.
- **Resultado Esperado**:
  - O sistema impede o envio e exibe alerta: `"Informe um valor válido maior que zero."`.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-FIN-006: Filtro de Lançamentos por Período de Datas
- **Tipo**: Funcional / Filtro
- **Prioridade**: P2
- **Passo a Passo**:
  1. Selecionar filtro de data inicial e data final (ex.: 01/11/2026 a 30/11/2026).
- **Resultado Esperado**:
  - A tabela e os 3 cards do topo recalculam o balanço considerando estritamente o período filtrado.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-FIN-007: Exclusão de Transação Financeira com Recálculo Imediato
- **Tipo**: Funcional / Integridade
- **Prioridade**: P1
- **Passo a Passo**:
  1. Localizar uma transação de teste na tabela e clicar em "Excluir".
  2. Confirmar a exclusão.
- **Resultado Esperado**:
  - A transação é excluída do banco.
  - Os totalizadores de receitas/despesas e o saldo líquido no topo recalculam na hora.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-FIN-008: Alteração de Status da Movimentação (Pendente para Pago)
- **Tipo**: Funcional / Fluxo de Caixa
- **Prioridade**: P2
- **Passo a Passo**:
  1. Localizar uma despesa com status "Pendente".
  2. Clicar na ação "Marcar como Pago".
- **Resultado Esperado**:
  - O status transita para "Pago" e o saldo efetivamente realizado é atualizado.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`
