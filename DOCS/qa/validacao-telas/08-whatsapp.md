# Roteiro funcional: WhatsApp

**Rota:** `/whatsapp`  
**Pré-condições:** conta empresarial autenticada. Os testes de envio exigem serviço conectado e um número de sandbox/dedicado autorizado.

### TC-UI-WPP-001 — Exibir estado do serviço e atualizar conexão
- **Prioridade:** P2
- **Passos:** Abra a tela em ambiente com gateway indisponível e use a ação de atualizar/recarregar status.
- **Esperado:** A tela informa que o serviço está offline ou desconectado; não fica presa em carregamento sem fim nem afirma estar conectada.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-WPP-002 — Exibir QR quando serviço disponibilizar pareamento
- **Prioridade:** P2
- **Pré-condições:** gateway de teste ativo e fornecendo QR de pareamento.
- **Passos:** Abra ou atualize a área de conexão.
- **Esperado:** QR é exibido para leitura e o status reflete a conexão. Não vincule conta pessoal ou número de produção.
- **Limpeza:** Encerre a sessão de teste pelo procedimento do gateway.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-WPP-003 — Impedir tentativa de envio sem destinatário/mensagem
- **Prioridade:** P2
- **Passos:** Deixe número ou mensagem vazios e observe a ação de envio.
- **Esperado:** O envio não é habilitado ou não pode ser concluído com os campos ausentes.
- **Limpeza:** Limpe os campos.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-WPP-004 — Enviar mensagem somente para destinatário de teste
- **Prioridade:** P1
- **Pré-condições:** serviço conectado; número dedicado e autorizado sob controle do QA.
- **Passos:** Envie mensagem neutra identificada como teste, confirme o resultado de envio na interface e confira o recebimento no dispositivo de teste.
- **Esperado:** A interface informa envio concluído ou enfileirado e o destinatário de teste recebe no máximo a mensagem prevista.
- **Limpeza:** Registre resultado e encerre a sessão de teste. Nunca substitua o número por contato real de cliente.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`
