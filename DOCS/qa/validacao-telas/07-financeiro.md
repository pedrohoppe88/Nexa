# Roteiro funcional: financeiro

**Rota:** `/financeiro`  
**Pré-condições:** conta empresarial autenticada; use mês e registros de teste conhecidos.

### TC-UI-FIN-001 — Consultar fluxo de caixa por mês
- **Prioridade:** P1
- **Passos:** Abra “Fluxo de caixa”, selecione um mês com dados e outro sem dados.
- **Esperado:** Receitas, despesas, resultado e lista correspondem ao período selecionado; o período vazio exibe estado informativo sem erro.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-FIN-002 — Criar lançamento de receita ou despesa
- **Prioridade:** P1
- **Passos:** Crie um lançamento de teste com tipo, valor positivo, data, categoria e descrição; salve.
- **Esperado:** O lançamento aparece no fluxo do mês correspondente; os totais refletem o tipo e o valor registrados após atualizar a tela.
- **Limpeza:** Use a função de remoção disponível, se houver; caso não exista, identifique o registro para limpeza administrativa posterior.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-FIN-003 — Impedir lançamento com valor inválido
- **Prioridade:** P2
- **Passos:** Abra “Novo lançamento”, informe valor vazio ou inválido e tente salvar.
- **Esperado:** O lançamento não é criado e a tela pede um valor válido.
- **Limpeza:** Feche sem salvar.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-FIN-004 — Navegar entre fluxo, receber, pagar e formas de pagamento
- **Prioridade:** P2
- **Passos:** Abra cada aba e retorne ao fluxo de caixa.
- **Esperado:** Cada aba apresenta sua lista própria, com estado vazio ou dados correspondentes; a navegação não mistura registros entre abas.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-FIN-005 — Marcar parcela aberta como paga
- **Prioridade:** P1
- **Pré-condições:** parcela aberta de teste visível em “Contas a receber” ou “Contas a pagar”.
- **Passos:** Acione “Marcar pago” para uma única parcela e aguarde a atualização.
- **Esperado:** A parcela passa a mostrar status pago e a ação não permanece disponível para a mesma parcela. Confirme após atualizar.
- **Limpeza:** Não há reversão presumida; use somente parcela descartável.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-FIN-006 — Criar forma de pagamento e tratar duplicidade
- **Prioridade:** P2
- **Passos:** Na aba “Formas de pagamento”, cadastre um nome de teste e tipo; repita o mesmo nome.
- **Esperado:** A primeira forma aparece na lista; a repetição é recusada com mensagem de duplicidade, sem criar uma segunda cópia.
- **Limpeza:** Limpe o registro pelo procedimento administrativo de teste, se permitido.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`
