# Roteiro funcional: visualização de planos

**Rota:** `/planos`  
**Pré-condições:** conta empresarial autenticada. Os valores abaixo refletem os preços exibidos pela interface no momento desta revisão.

### TC-UI-PLN-001 — Alternar cobrança mensal e anual
- **Prioridade:** P2
- **Passos:** Alterne entre “Mensal” e “Anual”.
- **Esperado:** O plano base exibe R$ 260/mês ou R$ 3.120/ano, respectivamente, e a equivalência anual mensal fica visível.
- **Limpeza:** Nenhuma.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-PLN-002 — Adicionar e remover módulo no resumo de preço
- **Prioridade:** P2
- **Passos:** Adicione um módulo, confira o nome e o total; remova-o pelo botão do cartão e pelo controle do resumo.
- **Esperado:** Seleção, valor total e periodicidade são atualizados corretamente. O total corresponde à soma do plano base com módulos selecionados.
- **Limpeza:** Deixe todos os módulos desmarcados.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

### TC-UI-PLN-003 — Manter módulos selecionados ao alternar periodicidade
- **Prioridade:** P3
- **Passos:** Selecione dois módulos, alterne mensal/anual e volte ao mensal.
- **Esperado:** A seleção permanece; os valores e o total mudam para o período escolhido sem duplicar módulos.
- **Limpeza:** Remova os módulos selecionados.
- **Execução:** `[ ] Passou  [ ] Falhou  [ ] Bloqueado`

**Limite:** Os botões “Assinar agora” e “Assinar pacote” não têm fluxo de contratação/pagamento confirmado. Não valide cobrança nem assinatura como funcionalidade concluída.
