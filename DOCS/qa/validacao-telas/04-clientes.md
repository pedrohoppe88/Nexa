# Roteiro funcional: clientes e acesso comprador

**Rota:** `/clientes`  
**Pré-condições:** conta fornecedora autenticada; use dados fictícios e válidos. Para cliente pessoa física, use CPF de teste aceito pelo ambiente, nunca dados pessoais reais.

### TC-UI-CLI-001 — Consultar, pesquisar e filtrar clientes
- **Prioridade:** P2
- **Passos:** Abra a lista; pesquise por parte do nome ou e-mail; limpe a busca; use os cartões/filtros de total, ativos e inativos.
- **Esperado:** A busca e os filtros atualizam os registros visíveis e os totais correspondem ao estado da lista.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-CLI-002 — Impedir cadastro com dados obrigatórios inválidos
- **Prioridade:** P1
- **Passos:** Abra “Novo cliente”, envie em branco e depois tente com e-mail ou telefone inválido.
- **Esperado:** O cliente não é salvo; a tela indica o campo que precisa ser corrigido.
- **Limpeza:** Feche o formulário sem salvar.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-CLI-003 — Cadastrar cliente pessoa física
- **Prioridade:** P1
- **Passos:** Cadastre um cliente fictício com tipo Pessoa física, CPF válido para teste, data de nascimento, e-mail, telefone, rede social e endereço completo.
- **Esperado:** O registro aparece na lista após salvar e continua presente após atualizar a página.
- **Limpeza:** Exclua o cliente de teste se não for necessário nos casos seguintes.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-CLI-004 — Cadastrar cliente pessoa jurídica
- **Prioridade:** P1
- **Passos:** Cadastre cliente do tipo pessoa jurídica com CNPJ válido para teste, e-mail, telefone e endereço completo.
- **Esperado:** A tela permite concluir o cadastro sem exigir data de nascimento; os dados principais aparecem na lista e no detalhe.
- **Limpeza:** Exclua o cliente de teste se não for necessário nos casos seguintes.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-CLI-005 — Preencher endereço por CEP
- **Prioridade:** P3
- **Pré-condições:** acesso ao serviço ViaCEP disponível.
- **Passos:** No formulário de cliente, informe um CEP de teste conhecido e acione a busca.
- **Esperado:** Logradouro, bairro, cidade e UF são preenchidos com os dados retornados; os campos permanecem editáveis.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-CLI-006 — Atualizar dados do cliente e confirmar persistência
- **Prioridade:** P2
- **Pré-condições:** cliente de teste existente.
- **Passos:** Abra a edição, altere um dado permitido, salve, atualize a lista e reabra o cadastro.
- **Esperado:** O valor alterado permanece atualizado e os demais dados não são apagados.
- **Limpeza:** Restaure o valor anterior se o cliente for compartilhado com outros casos.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-CLI-007 — Registrar e consultar uma compra no histórico do cliente
- **Prioridade:** P2
- **Pré-condições:** cliente de teste aberto para edição.
- **Passos:** Abra a aba de vendas/histórico, registre compra com data e valor válidos; feche e reabra o cliente.
- **Esperado:** A compra fica visível no histórico e o resumo do cliente é atualizado de acordo com o registro.
- **Limpeza:** Remova somente o registro de teste usando a ação correspondente e confirme a atualização do resumo.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-CLI-008 — Criar acesso ao Portal B2B junto com cliente ativo
- **Prioridade:** P1
- **Passos:** Cadastre um cliente ativo, habilite a opção de acesso ao Portal B2B, informe senha forte (12+ caracteres com maiúscula, minúscula, número e símbolo) e confirmação igual.
- **Esperado:** Cliente e acesso são criados; a interface confirma a criação e permite usar o e-mail do cliente e a senha definida em `/portal-b2b/login`.
- **Limpeza:** Remova ou desative o cliente e a conta compradora pelo procedimento de teste aprovado.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-CLI-009 — Recusar senha de portal divergente ou fraca
- **Prioridade:** P2
- **Passos:** No cadastro de um cliente fictício, habilite o acesso e tente enviar senhas diferentes; repita com senha abaixo dos critérios.
- **Esperado:** O acesso não é criado e a tela informa divergência ou requisitos da senha. Se o cadastro do cliente for concluído antes de falhar a criação do acesso, a interface deve deixar isso explícito.
- **Limpeza:** Exclua o cliente criado apenas para o teste ou complete seu acesso com credencial de teste, depois faça a limpeza aprovada.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-CLI-010 — Cancelar e confirmar exclusão de cliente de teste
- **Prioridade:** P2
- **Pré-condições:** cliente descartável sem pedidos ou vínculos que precisem ser preservados.
- **Passos:** Inicie a exclusão e cancele; confirme que o cliente permanece. Repita e confirme a exclusão.
- **Esperado:** Cancelar mantém o cliente; confirmar remove-o da lista e a remoção persiste após atualizar. Não execute em cadastro real/compartilhado.
- **Limpeza:** Não se aplica após confirmação.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

**Observação:** Os campos de CPF/CNPJ e endereço exigem valores coerentes. Não use dados reais para contornar as validações.
