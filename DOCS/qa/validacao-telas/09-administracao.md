# Roteiro funcional: administração

**Rotas:** `/usuarios`, `/logs`  
**Pré-condições:** conta `super_admin` de teste. Para alteração de papel, use outro usuário administrador de teste; nunca altere permissões de contas reais.

### TC-UI-ADM-001 — Carregar a lista de usuários administrativos
- **Prioridade:** P1
- **Passos:** Acesse `/usuarios` como `super_admin`.
- **Esperado:** A tabela apresenta usuários com nome, e-mail, empresa e papel; o carregamento termina ou informa erro de forma visível.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-ADM-002 — Pesquisar usuário
- **Prioridade:** P3
- **Pré-condições:** ao menos dois usuários de teste com nomes/e-mails distintos.
- **Passos:** Pesquise por parte do nome, e-mail e empresa; limpe o campo.
- **Esperado:** A lista reduz aos registros correspondentes e retorna ao estado original quando a busca é limpa.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-ADM-003 — Impedir autoexclusão
- **Prioridade:** P1
- **Passos:** Localize a própria conta na lista.
- **Esperado:** A ação de excluir a própria conta está desabilitada.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-ADM-004 — Alternar papel de usuário de teste e restaurá-lo
- **Prioridade:** P1
- **Pré-condições:** duas contas descartáveis/de teste; autorização para alteração de papel.
- **Passos:** Alterne o papel de uma conta que não seja a atual; atualize a página e confira; alterne novamente para restaurar o papel original.
- **Esperado:** O papel mostrado corresponde ao estado persistido após atualizar; não ocorre mudança na conta errada.
- **Limpeza:** Restaure o papel original antes de encerrar.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-ADM-005 — Consultar e pesquisar logs de auditoria
- **Prioridade:** P2
- **Pré-condições:** logs de teste gerados e conta autorizada.
- **Passos:** Abra `/logs`, aguarde a tabela e pesquise por trecho de mensagem, tipo de evento ou IP presente nos registros.
- **Esperado:** A tela lista eventos disponíveis e o filtro reduz os resultados aos textos correspondentes; ao limpar a busca, os registros voltam.
- **Limpeza:** Nenhuma; os logs de auditoria podem ser retidos pelo sistema.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

**Limite:** Esta página não documenta filtros por severidade nem um modal de metadados; não trate esses comportamentos como requisito desta rodada.
