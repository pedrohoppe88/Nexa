# Roteiro funcional: erros e indisponibilidade

**Rotas:** rota inexistente, `/status/:code`  
**Pré-condições:** use ambiente de teste. Para validar recuperação, controle a resposta de `/api/health` no próprio ambiente; não interrompa serviços compartilhados.

### TC-UI-ERR-001 — Exibir página não encontrada
- **Prioridade:** P2
- **Passos:** Abra uma rota que não exista.
- **Esperado:** A aplicação apresenta a página de erro 404 e oferece ação para voltar ao início.
- **Limpeza:** Volte à página inicial.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-ERR-002 — Apresentar informação de acesso negado
- **Prioridade:** P2
- **Passos:** Acesse `/status/403`.
- **Esperado:** A página informa “Acesso negado” e não mostra conteúdo protegido.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-ERR-003 — Tentar novamente após indisponibilidade
- **Prioridade:** P1
- **Pré-condições:** tela `/status/503` aberta com caminho de origem interno armazenado; health check configurado para voltar a responder.
- **Passos:** Acione “Tentar novamente”.
- **Esperado:** Enquanto verifica, o controle indica processamento e evita envio repetido; ao restabelecer o serviço, a navegação retorna ao caminho interno original. Se ainda estiver indisponível, a tela continua informando manutenção.
- **Limpeza:** Restaure o health check do ambiente.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-ERR-004 — Exibir texto coerente para erro de servidor
- **Prioridade:** P2
- **Passos:** Acesse `/status/500` e depois `/status/503`.
- **Esperado:** Os títulos e instruções correspondem ao erro exibido; 503 inclui dicas de conexão/manutenção. Os controles não afirmam que o sistema foi recuperado sem uma verificação bem-sucedida.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`
