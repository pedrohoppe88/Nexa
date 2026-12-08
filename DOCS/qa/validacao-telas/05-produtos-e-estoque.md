# Roteiro funcional: produtos e estoque

**Rota:** `/produtos`  
**Pré-condições:** conta fornecedora autenticada; base de teste. Estoque do catálogo e disponibilidade de lotes B2B são verificações distintas.

### TC-UI-PRD-001 — Consultar, pesquisar e filtrar catálogo
- **Prioridade:** P2
- **Passos:** Pesquise produto por nome, SKU, código de barras e categoria; teste filtros de status/categoria; limpe os filtros.
- **Esperado:** Cada busca retorna somente produtos correspondentes; filtros podem ser removidos e a lista completa volta a aparecer.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-PRD-002 — Cadastrar produto com valores válidos
- **Prioridade:** P1
- **Passos:** Crie um produto de teste com nome, unidade, preço de venda e custo, quantidade inicial, mínimo, categoria e SKU únicos.
- **Esperado:** O modal fecha após salvar; o produto aparece na lista com os valores informados e continua presente após atualizar a página.
- **Limpeza:** Exclua o produto se não for usado em outros casos.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-PRD-003 — Impedir produto sem nome válido ou com SKU inválido
- **Prioridade:** P2
- **Passos:** Tente salvar sem nome e depois com SKU contendo caracteres não permitidos.
- **Esperado:** O produto não é criado; o formulário apresenta a validação correspondente e mantém os dados para correção.
- **Limpeza:** Feche sem salvar.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-PRD-004 — Salvar preços e quantidades com formato brasileiro
- **Prioridade:** P1
- **Passos:** Cadastre ou edite produto com valor monetário decimal em formato brasileiro e quantidade fracionária compatível com a unidade; salve e reabra.
- **Esperado:** Os valores são interpretados e exibidos sem alteração inesperada de casas decimais ou separadores.
- **Limpeza:** Remova ou restaure o produto de teste.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-PRD-005 — Validar relação entre preço promocional e preço normal
- **Prioridade:** P2
- **Passos:** Informe preço promocional acima do preço normal e tente salvar.
- **Esperado:** O formulário impede o salvamento e informa que o preço promocional não pode ser maior que o normal.
- **Limpeza:** Feche sem salvar.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-PRD-006 — Detectar aceitação indevida de preço negativo
- **Prioridade:** P1
- **Passos:** Abra o cadastro, informe preço de venda `-50,00` e demais campos válidos; tente salvar.
- **Esperado:** Um preço negativo é rejeitado e o produto não é criado. Se for aceito, marque **Falhou** e registre defeito; não normalize o comportamento para Passou.
- **Limpeza:** Se o produto tiver sido criado, remova-o imediatamente no ambiente de teste.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-PRD-007 — Editar produto e confirmar persistência
- **Prioridade:** P2
- **Pré-condições:** produto de teste existente.
- **Passos:** Edite descrição/preço/quantidade, salve, atualize a página e reabra o produto.
- **Esperado:** A alteração permanece e os demais campos não são substituídos por valores vazios.
- **Limpeza:** Restaure o produto se for compartilhado com outros casos.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-PRD-008 — Cancelar e confirmar exclusão de produto
- **Prioridade:** P2
- **Pré-condições:** produto exclusivo para teste e sem dependência de outros casos.
- **Passos:** Inicie a exclusão e cancele; confirme que permanece. Repita e confirme a exclusão.
- **Esperado:** Cancelar mantém o produto. Confirmar remove o produto da lista; atualizar a página não o traz de volta.
- **Limpeza:** Não se aplica após confirmação; não exclua produtos compartilhados.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

**Nota B2B:** Produto cadastrado não é prova de lote disponível. Para validar saldo B2B, use os casos de [expedição](./12-expedicao-b2b.md).
