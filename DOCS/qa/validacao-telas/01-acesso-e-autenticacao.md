# Roteiro funcional: acesso e autenticação

**Rotas:** `/`, `/login`, `/portal-b2b/login`  
**Pré-condições:** front-end e API de teste disponíveis; contas de teste preparadas. Não reutilize senhas reais.

### TC-UI-PUB-001 — Navegar da página pública para entrar e começar cadastro
- **Prioridade:** P2
- **Passos:** Na tela `/`, use “Entrar” e confirme a rota `/login`; volte à página pública e use “Começar grátis”.
- **Esperado:** Cada ação abre sua tela correspondente sem erro de navegação. O fluxo de cadastro é validado em [02 — Cadastro empresarial](./02-cadastro-empresarial.md).
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-AUT-001 — Impedir envio do login com campos vazios
- **Prioridade:** P2
- **Passos:** Em `/login`, deixe e-mail e senha vazios e acione “Entrar”.
- **Esperado:** A página permanece no login e exibe “Preencha e-mail e senha para continuar.”; não entra em carregamento indefinido.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-AUT-002 — Exibir feedback para credenciais inválidas
- **Prioridade:** P1
- **Pré-condições:** API disponível; use endereço de e-mail reservado para teste e senha incorreta.
- **Passos:** Envie o formulário e aguarde a resposta.
- **Esperado:** O botão indica carregamento durante o envio, volta a ficar disponível e a tela mostra “Não foi possível entrar. Tente novamente.” sem autenticar a conta.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-AUT-003 — Entrar com conta de empresa
- **Prioridade:** P1
- **Pré-condições:** Conta empresarial de teste ativa.
- **Passos:** Entre em `/login` com as credenciais válidas da empresa.
- **Esperado:** A autenticação é concluída e o usuário chega ao dashboard da empresa.
- **Limpeza:** Sair da conta após a verificação.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-AUT-004 — Abrir o login comprador a partir do login empresarial
- **Prioridade:** P2
- **Passos:** Em `/login`, acione o link “Cliente comprador? Acesse o Portal B2B”.
- **Esperado:** A tela passa a identificar o Portal B2B e informa que as credenciais são fornecidas pela empresa.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-AUT-005 — Entrar no portal com conta compradora vinculada
- **Prioridade:** P1
- **Pré-condições:** Comprador ativo, vinculado a um cliente de teste e com senha criada pela empresa.
- **Passos:** Em `/portal-b2b/login`, entre com as credenciais do comprador.
- **Esperado:** O usuário é autenticado e chega ao portal comprador, não ao dashboard de fornecedor.
- **Limpeza:** Sair da conta.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-AUT-006 — Recusar conta empresarial no login exclusivo de comprador
- **Prioridade:** P1
- **Pré-condições:** Conta empresarial de teste válida e ainda não autenticada.
- **Passos:** Tente autenticar essa conta em `/portal-b2b/login`.
- **Esperado:** A tela informa “Esta conta não está vinculada a um cliente comprador.” e não mantém uma sessão autenticada de comprador.
- **Limpeza:** Se a conta permanecer conectada, encerre a sessão.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-AUT-007 — Alternar o controle “Manter-me conectado”
- **Prioridade:** P3
- **Passos:** Na tela de login, marque e desmarque o controle “Manter-me conectado”.
- **Esperado:** O estado visual alterna a cada interação. Este caso não afirma que a opção altera a duração ou persistência da sessão.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-AUT-008 — Alternar visibilidade da senha
- **Prioridade:** P3
- **Passos:** Digite uma senha fictícia, acione o controle de mostrar senha e depois acione-o novamente.
- **Esperado:** A senha alterna entre texto legível e mascarado; o conteúdo digitado não se altera.
- **Limpeza:** Apague o campo.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-AUT-009 — Retomar acesso ao Portal B2B após redefinir senha
- **Prioridade:** P1
- **Pré-condições:** Conta compradora de teste ativa e bloqueada após tentativas inválidas; acesso ao login da empresa que gerencia essa conta.
- **Passos:** Redefina a senha do Portal B2B pela área de clientes da empresa e entre em `/portal-b2b/login` com o e-mail cadastrado e a nova senha.
- **Esperado:** O login não retorna `429 too_many_attempts` por causa do lockout anterior e direciona o comprador ao Portal B2B.
- **Limpeza:** Sair da conta e restaurar a senha de teste, se necessário.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

**Fora do escopo funcional confirmado:** recuperação de senha e autenticação social não possuem fluxo concluído para aprovar nesta rodada.
