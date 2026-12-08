# Roteiro funcional: dashboard

**Rota:** `/dashboard`  
**Pré-condições:** conta empresarial autenticada; API de teste disponível. Métricas e histórico variam conforme os dados existentes.

### TC-UI-DSH-001 — Carregar visão geral
- **Prioridade:** P1
- **Passos:** Abra o dashboard e aguarde a carga dos dados.
- **Esperado:** Indicadores, gráfico e atividades recentes carregam sem erro de tela; valores apresentados correspondem ao ambiente de teste.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-DSH-002 — Apresentar estado sem vendas recentes
- **Prioridade:** P3
- **Pré-condições:** conta/base de teste sem vendas recentes.
- **Passos:** Abra ou atualize o dashboard.
- **Esperado:** A área de atividades mostra um estado vazio compreensível; a tela não apresenta valores de outra empresa nem quebra de layout.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-DSH-003 — Refletir uma venda criada no painel de atividade
- **Prioridade:** P2
- **Pré-condições:** execute [TC-UI-VEN-001](./06-vendas.md) ou tenha uma venda de teste recente.
- **Passos:** Atualize o dashboard depois de criar a venda.
- **Esperado:** A atividade da venda aparece com cliente, valor e data coerentes com o registro criado.
- **Limpeza:** Siga a política de limpeza do ambiente; excluir uma venda não é um estorno de estoque.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-DSH-004 — Navegar para módulos pelo menu
- **Prioridade:** P2
- **Passos:** Use os atalhos/menu para abrir Clientes, Produtos e Vendas; volte ao Dashboard entre navegações.
- **Esperado:** Cada item leva à tela correta, sem recarregamento quebrado ou conteúdo de uma rota anterior.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-DSH-005 — Usar o menu em viewport móvel
- **Prioridade:** P3
- **Passos:** Reduza o viewport para largura móvel; abra o menu lateral, navegue a outro módulo e reabra o dashboard.
- **Esperado:** O menu pode ser aberto/fechado e a navegação funciona sem bloquear o conteúdo ou exigir rolagem horizontal da página.
- **Limpeza:** Restaurar o viewport.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

