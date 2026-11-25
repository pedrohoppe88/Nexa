# Roteiro de Testes de QA: Tela de Dashboard e Métricas

- **Tela Alvo**: Painel Principal / Visão Geral
- **Rota**: `/dashboard`
- **Arquivo Fonte**: [`src/pages/Dashboard.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Dashboard.tsx)
- **Responsável QA**: Engenharia de Qualidade Nexa

---

## Casos de Teste da Tela de Dashboard

### TC-UI-DSH-001: Exibição Correta dos Cards de Indicadores (KPIs do Mês)
- **Tipo**: Funcional / Visual
- **Prioridade**: P1
- **Pré-condições**: Usuário logado; banco de dados com vendas e clientes cadastrados.
- **Passo a Passo**:
  1. Acessar `/dashboard`.
  2. Verificar os 4 cards de topo:
     - **Total de Clientes**: quantidade inteira de clientes cadastrados.
     - **Faturamento do Mês**: valor monetário formatado em BRL (`R$ XX.XXX,XX`).
     - **Vendas no Mês**: contagem de pedidos faturados no mês corrente.
     - **Ticket Médio**: valor monetário médio por venda no mês.
- **Resultado Esperado**:
  - Os valores numéricos batem com as agregações retornadas pela API `/api/dashboard/summary`.
  - A formatação em moeda BRL inclui o símbolo `R$`, pontos para milhares e vírgula para centavos.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-DSH-002: Indicadores Percentuais de Crescimento / Queda (Tendências)
- **Tipo**: Visual / Negócio
- **Prioridade**: P2
- **Passo a Passo**:
  1. Inspecionar o badge de tendência ao lado do Faturamento do Mês.
  2. Comparar com o faturamento do mês anterior.
- **Resultado Esperado**:
  - Se positivo: exibe ícone `ArrowUpRight`, cor verde (`text-emerald-700`) e porcentagem de alta (ex.: `+12.5%`).
  - Se negativo: exibe ícone `ArrowDownRight`, cor vermelha (`text-rose-700`) e porcentagem de queda.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-DSH-003: Renderização do Gráfico de Série Histórica de Receita
- **Tipo**: Visual / Dados
- **Prioridade**: P2
- **Passo a Passo**:
  1. Localizar o componente gráfico de evolução mensal de receita no centro da tela.
  2. Verificar se os rótulos dos meses (Jan, Fev, Mar, ...) e os valores de receita são exibidos.
  3. Passar o cursor (hover) sobre os pontos ou barras do gráfico.
- **Resultado Esperado**:
  - O gráfico renderiza corretamente sem cortes ou transbordamento de SVG/canvas.
  - O tooltip de hover exibe o mês e o valor correspondente formatado em reais.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-DSH-004: Tabela de "Vendas Recentes" e Formatação de Linhas
- **Tipo**: Funcional / Dados
- **Prioridade**: P2
- **Passo a Passo**:
  1. Inspecionar a seção de "Últimas Vendas" no dashboard.
  2. Verificar as colunas: ID da Venda, Nome do Cliente, Data/Hora da Transação, Valor Total e Tags de Status.
- **Resultado Esperado**:
  - A lista exibe as vendas mais recentes ordenadas por data decrescente.
  - A data está legível no formato brasileiro `DD/MM/AAAA HH:mm`.
  - Clicar sobre a linha ou nome do cliente permite visualizar detalhes da operação.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-DSH-005: Badges e Tags Coloridas de Status das Transações
- **Tipo**: Visual / Usabilidade
- **Prioridade**: P3
- **Passo a Passo**:
  1. Verificar as etiquetas de classificação na tabela de vendas recentes (`tagColors`).
- **Resultado Esperado**:
  - Tag `venda`: fundo verde claro e texto verde (`bg-emerald-100 text-emerald-700`).
  - Tag `pagamento`: fundo amarelo claro e texto âmbar (`bg-amber-100 text-amber-700`).
  - Tag `lead`: fundo verde agro (`bg-agro-100 text-agro-700`).
  - Tag `suporte`: fundo vermelho suave (`bg-rose-100 text-rose-700`).
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-DSH-006: Menu Lateral de Navegação (Sidebar) e Destaque da Rota Ativa
- **Tipo**: Navegação / Visual
- **Prioridade**: P2
- **Passo a Passo**:
  1. Observar os itens do menu lateral esquerdo:
     - Visão geral (`/dashboard`)
     - Clientes (`/clientes`)
     - Produtos (`/produtos`)
     - Vendas (`/vendas`)
     - WhatsApp (`/whatsapp`)
     - Financeiro (`/financeiro`)
     - Usuários (`/usuarios` - apenas se admin)
     - Logs (`/logs` - apenas se admin)
  2. Verificar a indicação visual da página atual.
- **Resultado Esperado**:
  - O item "Visão geral" está marcado com a cor de destaque (ativo).
  - Clicar em qualquer outro item direciona para a respectiva tela de forma instantânea.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-DSH-007: Perfil do Usuário no Cabeçalho e Ação de Logout
- **Tipo**: Funcional / Segurança
- **Prioridade**: P1
- **Passo a Passo**:
  1. Inspecionar o cabeçalho superior direito.
  2. Verificar o avatar com as iniciais do usuário logado (ex.: "PO" para Pedro Oliveira) e nome da empresa.
  3. Clicar no botão ou ícone de Logout (`LogOut`).
- **Resultado Esperado**:
  - O avatar exibe as duas primeiras iniciais em letras maiúsculas.
  - Ao clicar em Logout: o token é destruído no cliente, a chave `nexa.auth.user` é removida do `localStorage` e o usuário é redirecionado para `/login`.
  - Tentar voltar para `/dashboard` pelo botão "Voltar" do navegador deve ser bloqueado, forçando a permanência na tela de login.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-DSH-008: Responsividade Mobile e Toggle do Menu Hambúrguer
- **Tipo**: Responsividade / Mobile
- **Prioridade**: P2
- **Pré-condições**: Abrir o DevTools (F12) e alternar para visualização móvel (largura $\le 768\text{px}$).
- **Passo a Passo**:
  1. Reduzir a largura da janela para simular um smartphone (ex.: 375x667).
  2. Constatar que o menu lateral fica oculto e um botão de menu hambúrguer surge no cabeçalho.
  3. Clicar no botão hambúrguer (`Menu`).
  4. Observar a abertura do menu em gaveta (*drawer*).
  5. Clicar no botão fechar (`X`) ou fora da área do menu.
- **Resultado Esperado**:
  - O menu lateral abre suavemente sem sobrepor indevidamente o conteúdo.
  - Os cards de indicadores se adaptam para uma coluna vertical legível.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`
