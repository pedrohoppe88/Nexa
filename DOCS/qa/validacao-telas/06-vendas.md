# Roteiro funcional: vendas

**Rota:** `/vendas`  
**Pré-condições:** conta fornecedora autenticada; cliente de teste e, quando aplicável, produto/forma de pagamento preparados.

### TC-UI-VEN-001 — Registrar venda válida para cliente
- **Prioridade:** P1
- **Passos:** Abra o formulário de nova venda, selecione cliente, informe valor positivo, data e status; opcionalmente selecione forma de pagamento e itens; salve.
- **Esperado:** A venda aparece na lista com cliente, valor, data e status coerentes; atualize a página e confirme que continua presente.
- **Limpeza:** Mantenha identificador do registro para os casos de dashboard/financeiro; remova somente ao final se permitido.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-VEN-002 — Impedir envio sem cliente ou valor válido
- **Prioridade:** P1
- **Passos:** Tente salvar sem cliente; em seguida selecione cliente e deixe o valor vazio/inválido.
- **Esperado:** Nenhuma venda é criada; o formulário identifica a informação necessária.
- **Limpeza:** Feche sem salvar.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-VEN-003 — Conferir filtros e pesquisa da lista
- **Prioridade:** P2
- **Pré-condições:** ao menos duas vendas com clientes/valores distintos.
- **Passos:** Pesquise por cliente e altere os filtros de status/período disponíveis.
- **Esperado:** Os resultados exibidos correspondem aos critérios selecionados; limpar critérios restaura a lista.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-VEN-004 — Registrar venda com itens e parcelas
- **Prioridade:** P1
- **Pré-condições:** produtos e formas de pagamento cadastrados.
- **Passos:** Crie venda com um ou mais itens, quantidade positiva, forma de pagamento e quantidade de parcelas aplicável.
- **Esperado:** A venda é salva com itens e valores compatíveis com o que foi informado; se parcelas forem geradas, confira a origem no módulo Financeiro.
- **Limpeza:** Registre os IDs/dados para conferência posterior; não use exclusão como estorno.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-VEN-005 — Cancelar a confirmação de exclusão
- **Prioridade:** P2
- **Pré-condições:** venda exclusiva de teste.
- **Passos:** Acione a ação de excluir e cancele a confirmação do navegador.
- **Esperado:** A venda continua na lista e após atualizar a página.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-VEN-006 — Excluir venda somente em ambiente descartável
- **Prioridade:** P1
- **Pré-condições:** autorização explícita e venda criada apenas para teste.
- **Passos:** Confirme a exclusão e verifique a lista e o histórico do cliente.
- **Esperado:** A venda desaparece. A ação não deve ser interpretada como cancelamento financeiro ou reversão de estoque; confira e registre o comportamento do saldo separadamente.
- **Limpeza:** A exclusão é irreversível para o registro; não execute em dados compartilhados.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`
