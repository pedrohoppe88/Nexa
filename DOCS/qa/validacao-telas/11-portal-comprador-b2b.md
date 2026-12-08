# Roteiro funcional: Portal do comprador B2B

**Rotas:** `/portal-b2b/login`, `/portal-b2b`  
**Pré-condições:** comprador de teste ativo vinculado a um cliente da fornecedora; catálogo com produto ativo e lote disponível. Use pedidos de teste identificáveis.

### TC-UI-B2B-001 — Acessar o portal com comprador vinculado
- **Prioridade:** P1
- **Passos:** Entre pela tela do Portal B2B usando as credenciais fornecidas pela empresa.
- **Esperado:** O comprador acessa a própria vitrine e histórico de pedidos; não acessa o dashboard interno da fornecedora.
- **Limpeza:** Encerre a sessão ao terminar.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-B2B-002 — Consultar e pesquisar vitrine de produtos
- **Prioridade:** P1
- **Passos:** Abra a vitrine; pesquise por parte do nome e, quando disponível, SKU/categoria; limpe a pesquisa.
- **Esperado:** São exibidos somente produtos ofertados pela fornecedora vinculada e correspondentes à busca, com preço e disponibilidade compreensíveis.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-B2B-003 — Adicionar, alterar e remover itens do carrinho
- **Prioridade:** P1
- **Passos:** Adicione um produto, aumente/reduza sua quantidade e remova-o; adicione-o novamente.
- **Esperado:** Quantidade e subtotal acompanham as alterações; quantidade zerada ou remoção retira o item; carrinho vazio não pode ser enviado.
- **Limpeza:** Limpe o carrinho sem enviar pedido.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-B2B-004 — Enviar requisição de compra
- **Prioridade:** P1
- **Pré-condições:** produto com disponibilidade suficiente.
- **Passos:** Adicione item(ns), inclua observação opcional e envie a requisição.
- **Esperado:** A interface confirma o envio, limpa o carrinho e direciona para pedidos; a nova requisição aparece aguardando aprovação da fornecedora.
- **Limpeza:** Continue o pedido pelos casos seguintes ou cancele/limpe conforme política de teste, se houver.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-B2B-005 — Consultar histórico e detalhes de pedido
- **Prioridade:** P2
- **Pré-condições:** comprador com pelo menos um pedido de teste.
- **Passos:** Abra a aba de pedidos e consulte o pedido recém-criado.
- **Esperado:** Pedido, itens, quantidades, valor e status pertencem ao comprador autenticado e correspondem ao que foi enviado; após atualizar, o registro permanece.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-B2B-006 — Restringir pagamento simulado até aprovação
- **Prioridade:** P1
- **Pré-condições:** pedido recém-enviado, ainda aguardando aprovação.
- **Passos:** Abra o pedido e verifique ações disponíveis.
- **Esperado:** O comprador não consegue confirmar pagamento antes de a fornecedora aprovar o pedido e reservar estoque.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-B2B-007 — Confirmar pagamento simulado após aprovação
- **Prioridade:** P1
- **Pré-condições:** pedido aprovado pela fornecedora, com reserva válida.
- **Passos:** Confirme o pagamento pela ação exibida no pedido; atualize e consulte o status.
- **Esperado:** A interface confirma a simulação e o pedido passa ao status de pagamento esperado; a fornecedora consegue vê-lo no próprio fluxo. Nenhuma cobrança real ocorre.
- **Limpeza:** Permita que o caso de expedição conclua o ciclo ou encerre o registro pela rotina de teste.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-B2B-008 — Isolar vitrine e pedidos entre fornecedoras
- **Prioridade:** P1
- **Pré-condições:** duas fornecedoras com produtos/pedidos identificáveis; comprador vinculado somente à primeira.
- **Passos:** Entre como comprador, pesquise produto exclusivo da segunda fornecedora e consulte o histórico.
- **Esperado:** A vitrine e os pedidos mostram somente dados da fornecedora vinculada; dados exclusivos da outra empresa não aparecem.
- **Limpeza:** Encerre a sessão; não altere dados das duas contas para realizar o teste.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

