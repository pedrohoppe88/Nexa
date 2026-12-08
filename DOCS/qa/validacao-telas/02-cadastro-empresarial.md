# Roteiro funcional: cadastro empresarial

**Rota:** `/register`  
**Pré-condições:** API de teste disponível; endereço de e-mail único reservado para a rodada.

### TC-UI-REG-001 — Validar campos obrigatórios
- **Prioridade:** P2
- **Passos:** Envie o formulário sem preencher dados obrigatórios.
- **Esperado:** O cadastro não é concluído e a tela indica que os campos obrigatórios precisam ser preenchidos.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-REG-002 — Recusar senha fora dos critérios exibidos
- **Prioridade:** P1
- **Passos:** Preencha os demais campos e informe uma senha fictícia que não atenda aos critérios; tente continuar.
- **Esperado:** O cadastro é impedido e a tela informa a regra: mínimo de 12 caracteres, com minúscula, maiúscula, número e símbolo.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-REG-003 — Exigir aceite dos termos
- **Prioridade:** P2
- **Passos:** Preencha os dados com senha válida, deixe o aceite desmarcado e envie.
- **Esperado:** O cadastro não é enviado e a tela informa que é necessário aceitar os termos.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-REG-004 — Abrir e fechar textos legais
- **Prioridade:** P3
- **Passos:** Abra os modais de termos e privacidade, feche cada um pelo controle visível e, em uma abertura, teste a tecla Escape.
- **Esperado:** O texto correspondente aparece em um diálogo; o fechamento retorna ao formulário sem apagar os dados já preenchidos.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-REG-005 — Criar conta com dados válidos
- **Prioridade:** P1
- **Pré-condições:** E-mail de teste ainda não cadastrado.
- **Passos:** Informe nome, empresa, e-mail único, senha que cumpra todos os critérios e aceite os termos; envie o formulário.
- **Esperado:** A conta é criada uma única vez e a pessoa é encaminhada ao dashboard autenticado. Recarregar a página não deve transformar a conta em um cadastro pendente.
- **Limpeza:** Remova a conta somente pelo procedimento administrativo de ambiente de teste; caso contrário, registre o e-mail utilizado para limpeza posterior.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`
