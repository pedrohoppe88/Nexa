# Roteiro funcional: expedição B2B

**Rota:** `/expedicao`  
**Pré-condições:** conta da fornecedora autenticada; cliente comprador vinculado; produto e lotes de teste disponíveis. Execute o ciclo pedido → aprovação → pagamento simulado → expedição com o mesmo pedido.

### TC-UI-EXP-001 — Consultar pedidos, lotes e produtos
- **Prioridade:** P1
- **Passos:** Abra a expedição e aguarde o carregamento das listas.
- **Esperado:** Pedidos, lotes e produtos carregam; falha de API é apresentada sem exibir dados incorretos como se fossem atuais.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-EXP-002 — Registrar lote válido
- **Prioridade:** P1
- **Passos:** Cadastre lote de um produto com número único, quantidade positiva e, se aplicável, validade, origem e localização.
- **Esperado:** A interface confirma o registro e o lote aparece na lista após atualizar.
- **Limpeza:** Use lote dedicado de teste; remova-o apenas se houver ação segura e não estiver reservado/usado.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-EXP-003 — Aprovar pedido e reservar estoque FEFO
- **Prioridade:** P1
- **Pré-condições:** pedido aguardando aprovação; lotes válidos e suficientes com datas de validade distintas.
- **Passos:** Aprove o pedido na expedição e confira o resultado no pedido/lote.
- **Esperado:** Pedido muda para aprovado/reservado; a reserva utiliza o lote elegível com vencimento mais próximo (FEFO) e a disponibilidade não pode ser reservada novamente como saldo livre.
- **Limpeza:** Prossiga com pagamento e despacho do mesmo pedido.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-EXP-004 — Impedir aprovação sem estoque elegível suficiente
- **Prioridade:** P1
- **Pré-condições:** pedido de teste cuja quantidade exceda o estoque válido disponível; nenhum lote vencido deve ser considerado.
- **Passos:** Tente aprovar o pedido.
- **Esperado:** A aprovação é recusada com mensagem visível e o pedido permanece sem reserva parcial/falsa. Confirme que lotes vencidos não aumentam o saldo disponível.
- **Limpeza:** Use pedido descartável; não altere estoque compartilhado para fabricar o cenário.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-EXP-005 — Impedir despacho antes do pagamento simulado
- **Prioridade:** P1
- **Pré-condições:** pedido aprovado/reservado, mas ainda não pago.
- **Passos:** Verifique as ações do pedido e tente iniciar o despacho se a interface oferecer a ação.
- **Esperado:** Pedido não é despachado enquanto o pagamento simulado não estiver confirmado.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-EXP-006 — Despachar pedido pago
- **Prioridade:** P1
- **Pré-condições:** pedido pago e reservado; transportadora e código de rastreio fictícios.
- **Passos:** Informe transportadora, código e observação opcional; confirme o despacho.
- **Esperado:** A tela confirma despacho, pedido passa a despachado e o saldo do lote reservado é baixado uma única vez; após atualizar, o status permanece.
- **Limpeza:** Não tente repetir o despacho; registre dados do caso para rastreio.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-EXP-007 — Consultar detalhes e QR de rastreio
- **Prioridade:** P2
- **Pré-condições:** pedido despachado com informação de rastreio.
- **Passos:** Abra os detalhes do pedido e mostre o QR de rastreamento.
- **Esperado:** Detalhes e QR correspondem ao pedido selecionado; ausência de código é apresentada sem travar a tela.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-EXP-008 — Pesquisar rastreabilidade reversa
- **Prioridade:** P2
- **Pré-condições:** lote/pedido com rastreio de teste conhecido.
- **Passos:** Pesquise o identificador na área de rastreabilidade reversa; repita com valor inexistente.
- **Esperado:** O primeiro resultado identifica apenas a cadeia relacionada; o valor inexistente produz feedback claro sem reaproveitar dados de outra pesquisa.
- **Limpeza:** Limpe o campo/resultado de pesquisa.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`
