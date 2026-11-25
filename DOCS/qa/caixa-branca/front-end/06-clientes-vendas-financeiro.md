# Casos de Teste de Caixa Branca: Clientes, Vendas e Financeiro

- **Arquivos Alvo**: 
  - [`src/pages/Clients.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Clients.tsx)
  - [`src/pages/Sales.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Sales.tsx)
  - [`src/pages/Finance.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Finance.tsx)
- **Tipo de Teste**: Caixa Branca (Estrutural, Lógica de Negócios, Tabelas de Dados e Cálculos Agregados)
- **Identificadores**: `TC-WB-FE-BIZ-096` a `TC-WB-FE-BIZ-120`

---

## 1. Fluxo de Dados e Agregações Locais

```
[API Backend: /api/clients, /api/sales, /api/finance]
                 │
                 ├──► Clients.tsx  ──► Cálculo de Ticket Médio = totalSpendCents / purchasesCount
                 ├──► Sales.tsx    ──► Total da Venda = Σ(item.quantity * product.price)
                 └──► Finance.tsx  ──► Saldo Líquido (netCents) = incomeCents - expenseCents
```

---

## 2. Especificação Detalhada dos Casos de Teste

### TC-WB-FE-BIZ-096: `Clients.tsx` - Cálculo do Ticket Médio por Cliente
- **Alvo**: Agregação matemática interna `avgTicketCents`
- **Técnica**: Cobertura de Operações Aritméticas e Proteção contra Divisão por Zero.
- **Cenário 1 (`purchasesCount > 0`)**:
  - `totalSpendCents = 150000` (R$ 1.500,00) e `purchasesCount = 3`.
  - Asserção: Ticket médio calculado deve ser exatamente `50000` (R$ 500,00).
- **Cenário 2 (`purchasesCount === 0`)**:
  - `totalSpendCents = 0` e `purchasesCount = 0`.
  - Asserção: Ticket médio não realiza divisão por zero; retorna `0` ou `null`.

---

### TC-WB-FE-BIZ-097: `Clients.tsx` - Filtragem Combinada por Tipo de Cliente e Status
- **Alvo**: Predicado de filtro `filter((c) => matchType && matchStatus && matchSearch)`
- **Técnica**: Cobertura de Condições Múltiplas com 3 Variáveis Booleanas.
- **Entrada de Teste**:
  - Filtro selecionado: `Tipo = 'Restaurante'`, `Status = 'ativo'`, `Busca = 'Fazenda'`.
- **Execução Interna Esperada**:
  - Somente clientes que satisfazem as 3 condições simultaneamente permanecem no array filtrado.
- **Critério de Aceite / Asserção**:
  - Clientes inativos ou com outro tipo são rigorosamente descartados do render.

---

### TC-WB-FE-BIZ-098: `Clients.tsx` - Formatação e Validação de CPF/CNPJ
- **Alvo**: Função interna de máscara e validação de documento
- **Técnica**: Partição de Equivalência para Documentos Físicos e Jurídicos.
- **Entradas e Retornos**:
  - CPF (11 dígitos): `'12345678901'` $\rightarrow$ `'123.456.789-01'`
  - CNPJ (14 dígitos): `'12345678000199'` $\rightarrow$ `'12.345.678/0001-99'`
  - Documento inválido ($< 11$ dígitos): alerta de formato incorreto.
- **Critério de Aceite / Asserção**:
  - Aplicação exata da máscara de acordo com a quantidade de dígitos numéricos informados.

---

### TC-WB-FE-BIZ-099: `Clients.tsx` - Visualização do Histórico de Compras no Drawer Lateral
- **Alvo**: Estado `selectedClientForHistory: Client | null`
- **Técnica**: Cobertura de Renderização Condicional de Sub-componente.
- **Execução Interna**:
  - Clique na ação de "Ver Compras" de um cliente específico.
  - `setSelectedClientForHistory(client)` é executado.
  - Drawer é aberto com a listagem das compras e datas formatadas via `Intl.DateTimeFormat`.
- **Critério de Aceite / Asserção**:
  - Quando `selectedClientForHistory === null`, o drawer não existe na árvore DOM.

---

### TC-WB-FE-BIZ-100: `Sales.tsx` - Cálculo do Somatório Dinâmico de Itens de Venda
- **Alvo**: Função redutora `items.reduce((acc, item) => acc + (item.quantity * item.unitPriceCents), 0)`
- **Técnica**: Cobertura de Loop Redutor e Agregação Acumulada.
- **Entrada de Teste**:
  - Item 1: 5 sacas $\times$ R$ 80,00 (`quantity = 5`, `price = 8000`) $\rightarrow$ R$ 400,00
  - Item 2: 10 caixas $\times$ R$ 25,50 (`quantity = 10`, `price = 2550`) $\rightarrow$ R$ 255,00
- **Execução Interna Esperada**:
  - Redutor soma centavos: $40000 + 25500 = 65500$ centavos.
- **Critério de Aceite / Asserção**:
  - Valor total da venda exibido é R$ 655,00 sem erros de arredondamento.

---

### TC-WB-FE-BIZ-101: `Sales.tsx` - Cálculo de Lucro Estimado (`estimatedProfitCents`)
- **Alvo**: Lógica interna de apuração de lucro na emissão de venda
- **Técnica**: Cobertura de Regra de Margem Comercial.
- **Entrada de Teste**:
  - Venda com Preço Total: R$ 1.000,00 (`100000` centavos).
  - Custo dos produtos selecionados: R$ 650,00 (`65000` centavos).
- **Execução Interna Esperada**:
  - Lucro estimado: $100000 - 65000 = 35000$ centavos.
- **Critério de Aceite / Asserção**:
  - O valor de lucro estimado enviado no payload e exibido em tela é R$ 350,00.

---

### TC-WB-FE-BIZ-102: `Sales.tsx` - Classes de Cores por Status da Venda
- **Alvo**: Mapeamento de estilos para status (`pendente`, `pago`, `cancelado`)
- **Técnica**: Cobertura de Estrutura de Decisão / Mapeamento Estático.
- **Verificações**:
  - Status `'pago'` $\rightarrow$ Classe com badge verde (`bg-emerald-100 text-emerald-700`).
  - Status `'pendente'` $\rightarrow$ Classe com badge amarelo (`bg-amber-100 text-amber-700`).
  - Status `'cancelado'` $\rightarrow$ Classe com badge cinza/vermelho (`bg-rose-100 text-rose-700`).
- **Critério de Aceite / Asserção**:
  - Garantir consistência visual estruturada e sem quebra em status desconhecidos.

---

### TC-WB-FE-BIZ-103: `Sales.tsx` - Invalidação de Venda Sem Itens ou Sem Cliente
- **Alvo**: Validação prévia de envio em `handleCreateSale`
- **Técnica**: Cobertura de Guard Clauses.
- **Cenários Avaliados**:
  1. `clientId === null` $\rightarrow$ Bloqueia submissão com alerta "Selecione um cliente".
  2. `items.length === 0` $\rightarrow$ Bloqueia submissão com alerta "Adicione ao menos um produto".
- **Critério de Aceite / Asserção**:
  - Nenhuma requisição POST de venda é disparada com carrinho vazio ou cliente nulo.

---

### TC-WB-FE-BIZ-104: `Finance.tsx` - Cálculo do Saldo Líquido (`netCents`)
- **Alvo**: Agregação `netCents = incomeCents - expenseCents` em `FinanceSummary`
- **Técnica**: Cobertura de Cálculo com Sinais Opostos (Positivo e Negativo).
- **Cenário 1 (Superávit)**:
  - `incomeCents = 500000` (R$ 5.000), `expenseCents = 300000` (R$ 3.000).
  - Asserção: `netCents = 200000` (R$ 2.000 positivo, exibido em verde com ícone `ArrowUpRight`).
- **Cenário 2 (Déficit)**:
  - `incomeCents = 100000` (R$ 1.000), `expenseCents = 250000` (R$ 2.500).
  - Asserção: `netCents = -150000` (-R$ 1.500 negativo, exibido em vermelho com ícone `ArrowDownRight`).

---

### TC-WB-FE-BIZ-105: `Finance.tsx` - Filtro por Categoria e Tipo (`receita` vs `despesa`)
- **Alvo**: Filtro de transações financeiras
- **Técnica**: Cobertura de Desvios de Classificação Financeira.
- **Execução Interna**:
  - Usuário seleciona aba "Despesas".
  - Filtro descarta todas as transações com `type !== 'despesa'`.
  - Recalcula o subtotal de despesas exibido no topo.
- **Critério de Aceite / Asserção**:
  - A lista exibe exclusivamente saídas financeiras e o totalizador reflete a soma restrita.

---

### TC-WB-FE-BIZ-106 a TC-WB-FE-BIZ-120: Cenários Complementares de Negócio
- **Alvo**: Operações e fluxos de dados em Clientes, Vendas e Financeiro
- **Cenários Cobertos**:
  - `TC-WB-FE-BIZ-106`: Parcelamento de vendas (`installmentsCount` entre 1 e 12) e cálculo das parcelas.
  - `TC-WB-FE-BIZ-107`: Seleção de método de pagamento inativo desabilitada no dropdown.
  - `TC-WB-FE-BIZ-108`: Formatação de data e hora via `dayTime.format` para data de criação de vendas.
  - `TC-WB-FE-BIZ-109`: Cancelamento de venda com alteração de status e estorno visual de estoque.
  - `TC-WB-FE-BIZ-110`: Validação de CEP com consulta automática de endereço (Auto-fill).
  - `TC-WB-FE-BIZ-111`: Prevenção de e-mail duplicado de cliente com exibição de erro retornado pela API.
  - `TC-WB-FE-BIZ-112`: Exclusão de item individual da tabela de vendas em edição.
  - `TC-WB-FE-BIZ-113`: Campo de observações opcionais (`notes`) com corte a 500 caracteres.
  - `TC-WB-FE-BIZ-114`: Ordenação de clientes por maior valor acumulado de compras (`totalSpendCents`).
  - `TC-WB-FE-BIZ-115`: Filtro de vendas por período de datas (Data Inicial e Data Final).
  - `TC-WB-FE-BIZ-116`: Tratamento de transação financeira sem categoria vinculada (`category === null`).
  - `TC-WB-FE-BIZ-117`: Atualização de status de transação financeira (`pendente` $\rightarrow$ `pago`).
  - `TC-WB-FE-BIZ-118`: Exportação de dados da tabela de vendas para formato estruturado.
  - `TC-WB-FE-BIZ-119`: Feedback de carregamento (Skeleton ou spinner) durante busca de clientes.
  - `TC-WB-FE-BIZ-120`: Alerta visual quando o cliente não tiver compras nos últimos 90 dias (`recurrenceDays > 90`).
