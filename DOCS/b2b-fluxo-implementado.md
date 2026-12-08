# Atualização B2B — fluxo implementado

> **Finalidade:** registrar o que foi implementado no fluxo B2B da Nexa Solution, como as partes se conectam e quais limites devem ser considerados ao apresentar o projeto. Este documento descreve o comportamento encontrado no código; não é uma especificação de funcionalidades futuras.

## 1. Resumo da atualização

O fluxo B2B conecta a empresa fornecedora aos clientes que ela já cadastrou na Nexa. O cliente pode receber acesso de comprador, entrar em um portal separado, consultar o catálogo, solicitar produtos e acompanhar o próprio pedido. Do lado da fornecedora, a equipe consulta as ordens, aprova e reserva estoque por lote, registra o pagamento demonstrativo e despacha os produtos com dados de rastreamento.

A atualização também conectou o estoque de produtos ao controle por lotes. Com isso, o catálogo B2B calcula a disponibilidade a partir de lotes válidos e quantidades ainda não reservadas, em vez de depender somente do saldo agregado do cadastro do produto.

## 2. Perfis e acesso ao portal

### Empresa fornecedora

- Cadastra o cliente no módulo **Clientes**.
- Pode criar ou redefinir o acesso ao portal B2B para esse cliente, definindo a senha e usando o e-mail do cadastro.
- Consulta as ordens e executa as ações de aprovação, reserva e despacho na tela **Expedição**.
- Acompanha o pagamento simulado, as vendas registradas e as informações de rastreamento.

### Cliente comprador

- Acessa o portal em `/portal-b2b/login` e, após autenticar, usa `/portal-b2b`.
- Visualiza produtos ativos, preços comerciais e disponibilidade; não recebe os custos internos de aquisição apresentados nos dados administrativos do produto.
- Cria pedidos e consulta somente pedidos associados ao seu próprio cadastro.
- Pode confirmar o pagamento demonstrativo de um pedido aprovado e reservado.

### Vínculo entre conta e cliente

O usuário comprador é associado ao cadastro do cliente por `accounts.client_id`. O cadastro do cliente, por sua vez, identifica a conta fornecedora (`clients.account_id`). A API usa essa relação para descobrir a empresa cujo catálogo deve ser consultado e para limitar pedidos ao cliente autenticado.

Ao criar ou redefinir o acesso:

- a conta recebe o e-mail e o nome do cadastro do cliente;
- a senha é armazenada como hash usando `crypt`/bcrypt no PostgreSQL, não como texto puro;
- o acesso fica ativo enquanto a conta e o cadastro do cliente estiverem ativos;
- a resposta da API não devolve a senha informada.

O sistema não envia automaticamente um convite por e-mail ou WhatsApp. A empresa fornece as credenciais ao cliente por um canal apropriado.

## 3. Jornada completa do pedido

### 3.1 Catálogo e disponibilidade

O portal consulta os produtos ativos da conta fornecedora. Para cada produto, a disponibilidade considera lotes que não venceram e calcula:

```text
saldo livre do lote = quantidade física - quantidade reservada
disponibilidade do produto = soma dos saldos livres dos lotes elegíveis
```

O catálogo apresenta informações comerciais, como nome, SKU, categoria, unidade, preço e especificações. Campos internos, como custo de aquisição e margem, não fazem parte da resposta da vitrine.

### 3.2 Criação da requisição

O comprador monta o carrinho, informa quantidades e pode adicionar observações. Ao enviar:

1. O backend valida que há itens, que as quantidades são positivas e que os produtos pertencem à conta fornecedora e estão ativos.
2. O preço unitário é lido no servidor e gravado nos itens do pedido naquele momento. O total fica armazenado em centavos.
3. O pedido e seus itens são persistidos em uma transação, com status `AGUARDANDO_APROVACAO`.
4. A origem do pedido do portal é `PORTAL`.

O preço congelado preserva o valor registrado para aquela requisição mesmo se o preço atual do produto mudar depois.

### 3.3 Aprovação e reserva de estoque

Na tela **Expedição → Ordens de Saída**, a fornecedora pode aprovar uma requisição:

1. O backend bloqueia a linha do pedido durante a operação e confirma que o status permite aprovação.
2. Busca lotes do produto que ainda tenham saldo livre e não estejam vencidos.
3. Ordena os lotes por validade crescente, priorizando o vencimento mais próximo (FEFO — *First Expired, First Out*); lotes sem data de validade ficam depois dos lotes com validade.
4. Confere a disponibilidade, registra uma movimentação de inventário para a reserva, associa o item ao lote selecionado e atualiza o pedido para `APROVADO_RESERVADO`.
5. A aprovação e as alterações relacionadas são executadas em transação; falhas de validação ou de estoque insuficiente não devem deixar a operação parcialmente aplicada.

**Limite importante da implementação atual:** cada item de pedido é associado a um único lote selecionado pela ordenação FEFO. O código não divide a quantidade de um item entre vários lotes. Embora valide o saldo livre agregado, pedidos cuja quantidade não caiba no primeiro lote elegível precisam de uma evolução da alocação antes de se afirmar suporte seguro à separação de um item em múltiplos lotes.

### 3.4 Pagamento demonstrativo e registro da venda

Depois que a fornecedora aprova e reserva o pedido, o comprador pode usar **Pagar (simulado)** em **Minhas Requisições & Rastreio**.

O endpoint de pagamento:

- aceita a ação somente de uma conta vinculada a um cliente comprador ativo;
- confirma que o pedido pertence ao cliente autenticado e à conta fornecedora correspondente;
- permite pagar somente pedidos em `APROVADO_RESERVADO`;
- cria uma compra com status `pago` em `client_purchases`, associada ao cliente, com os itens e o total da ordem;
- atualiza no pedido `payment_status`, `paid_at` e `sale_purchase_id`;
- usa bloqueio transacional e vínculo único com a compra para evitar registrar novamente a venda em uma repetição da confirmação.

Como a compra é criada com status pago, a rotina de compras atualiza os indicadores comerciais do cliente e registra a receita no financeiro da fornecedora. A tela de Expedição exibe **Pago - venda registrada**; a compra também fica disponível nos módulos de Vendas e Financeiro.

> **Não é uma cobrança real:** não há integração com gateway, banco, cartão ou PIX. O botão confirma uma operação demonstrativa e grava dados de teste no sistema; nenhum valor é transferido.

### 3.5 Despacho e rastreamento

O despacho é separado do pagamento. Na tela de Expedição, a fornecedora informa a transportadora e o código de rastreio. O backend:

1. valida que os campos obrigatórios foram preenchidos e que o status do pedido permite o despacho;
2. baixa do lote a quantidade reservada e reduz o saldo agregado do produto;
3. registra a movimentação de saída no histórico de inventário;
4. cria o registro de despacho com transportadora, código de rastreio, data e observações;
5. grava um payload JSON de rastreamento usado para apresentar um QR Code no portal;
6. altera o status da ordem para `DESPACHADO`.

O comprador pode consultar o pedido e abrir os dados de rastreamento/QR Code no portal. O QR Code contém dados estruturados da ordem e do rastreio; não representa uma integração automática com o sistema da transportadora.

### 3.6 Rastreabilidade reversa

Na aba **Rastreabilidade**, a fornecedora pode pesquisar um lote pelo identificador do lote ou pelo ID. A consulta é limitada à conta autenticada e retorna, quando houver despachos associados:

- produto, SKU, validade, origem e saldos atuais/reservados do lote;
- pedidos despachados que usaram o lote;
- cliente destinatário e quantidade entregue;
- transportadora, código de rastreio e data de despacho.

## 4. Estoque por lote e correção da disponibilidade

O fluxo B2B usa `product_batches` como base de disponibilidade para reserva e vitrine. Isso evita tratar o saldo agregado em `products.stock_quantity` como prova suficiente de que existe um lote válido e livre para venda.

Foram contemplados estes casos:

- **Novo produto com saldo inicial:** é criado um lote inicial e uma movimentação de entrada para que o saldo já possa ser usado no catálogo B2B.
- **Estoque legado sem lote:** o script `90_b2b_supply_chain.sql` cria lotes `ESTOQUE-LEGADO-*` para o saldo não coberto por lotes e registra a entrada correspondente. A reconciliação verifica os lotes existentes para não repetir o backfill em inicializações posteriores.
- **Edição de estoque do produto:** a diferença entre o saldo informado e a soma dos lotes é reconciliada dentro de uma transação. Aumentos criam um lote de ajuste e uma movimentação; reduções consomem quantidades livres dos lotes.
- **Proteção de reservas:** a redução é recusada se o novo saldo tentar consumir unidades já reservadas em pedidos B2B.

Essa integração foi feita para resolver a situação em que um produto aparecia sem estoque no portal mesmo tendo saldo cadastrado, porque a vitrine consulta lotes e não somente o campo agregado do produto.

## 5. Endpoints envolvidos

| Método | Endpoint | Finalidade | Acesso funcional |
|---|---|---|---|
| `POST` | `/api/clients/{clientId}/portal-access` | Criar ou redefinir acesso do cliente comprador | Fornecedora |
| `GET` | `/api/b2b/vitrine` | Consultar catálogo e disponibilidade | Fornecedora ou comprador vinculado |
| `GET`, `POST` | `/api/b2b/ordens` | Listar ordens ou criar requisição | Fornecedora ou comprador vinculado, com escopos diferentes |
| `GET` | `/api/b2b/ordens/{orderId}` | Consultar uma ordem | Fornecedora; comprador somente se for sua |
| `POST` | `/api/b2b/ordens/{orderId}/aprovar` | Aprovar e reservar por FEFO | Fornecedora |
| `POST` | `/api/b2b/ordens/{orderId}/pagar` | Confirmar pagamento demonstrativo e registrar venda | Comprador vinculado à ordem |
| `POST` | `/api/b2b/ordens/{orderId}/despachar` | Baixar estoque e registrar despacho | Fornecedora |
| `GET`, `POST` | `/api/b2b/lotes` | Consultar ou cadastrar lotes | Fornecedora |
| `GET` | `/api/b2b/rastreabilidade/{identificador}` | Consultar rastreabilidade reversa por lote | Fornecedora |

As rotas recebem autenticação Bearer. As operações de escrita de ordem, aprovação, pagamento e despacho verificam no backend o perfil/contexto da conta; a interface não é tratada como mecanismo de autorização.

## 6. Persistência e arquivos principais

O fluxo reutiliza entidades existentes e adiciona as tabelas/campos necessários:

- `accounts.client_id`: liga uma conta de comprador ao cadastro do cliente;
- `product_batches`: lote físico, validade, origem, quantidade e quantidade reservada;
- `inventory_movements`: entradas, reservas, ajustes e saídas relacionadas ao estoque;
- `b2b_orders`: cliente, conta fornecedora, status, total, pagamento e vínculo com a venda;
- `b2b_order_items`: produto, quantidade, preço congelado e lote associado;
- `b2b_dispatches`: transportadora, rastreio, payload do QR Code e dados do despacho;
- `client_purchases`: compra paga reutilizada para aparecer nas vendas e alimentar o registro financeiro.

O script de evolução é [90_b2b_supply_chain.sql](../backend/sql/90_b2b_supply_chain.sql). A implementação de consultas e regras transacionais está principalmente em [db_b2b.py](../backend/nexa_backend/db_b2b.py), com as rotas em [views_b2b.py](../backend/nexa_backend/views_b2b.py) e [urls.py](../backend/nexa_backend/urls.py).

Na interface:

- [PortalB2B.tsx](../front-end/src/pages/PortalB2B.tsx) implementa vitrine, carrinho, requisições, pagamento demonstrativo e consulta do rastreio pelo comprador;
- [Expedicao.tsx](../front-end/src/pages/Expedicao.tsx) implementa ordens, aprovação/reserva FEFO, cadastro de lote, despacho e rastreabilidade reversa;
- [b2b.ts](../front-end/src/api/b2b.ts) centraliza tipos e chamadas HTTP do módulo.

## 7. Segurança e qualidade cobertas

Os testes do portal B2B verificam, entre outros pontos:

- o catálogo de comprador consulta a conta fornecedora ligada ao cliente;
- a lista e a criação de pedidos usam o cliente da sessão, ignorando um `clientId` adulterado enviado pelo navegador;
- um comprador não consulta pedidos pertencentes a outro cliente;
- comprador não aprova ordens;
- fornecedora não confirma pagamento pelo endpoint exclusivo do comprador;
- comprador só confirma pagamento usando o próprio vínculo com cliente e fornecedora;
- a senha não é devolvida na resposta ao criar o acesso do cliente.

As operações de aprovação, pagamento e despacho usam transações no banco; aprovação e pagamento também bloqueiam a ordem durante a alteração para reduzir risco de processamento concorrente. Índices e restrições no schema dão suporte às consultas por conta, cliente, status, ordem, lote e vínculo único da compra.

Na validação realizada durante a implementação, foram executados:

```powershell
docker compose exec -T backend python manage.py check
docker compose exec -T backend python manage.py test nexa_backend.tests
docker compose exec -T front-end npm run build
```

O registro anterior da implementação reportou o `manage.py check` aprovado, oito testes backend aprovados e build de produção do front-end concluído. Avisos de Browserslist desatualizado e bundle acima do limite recomendado pelo Vite foram reportados como avisos, não como falhas do build.

## 8. Escopo e limites a comunicar

- O pagamento é uma simulação de fluxo e de registro comercial, não uma integração financeira real.
- O cadastro de acesso não dispara convite automático por e-mail ou WhatsApp.
- O fluxo operacional visível cobre requisição, aprovação/reserva, pagamento demonstrativo e despacho; estados adicionais definidos no schema não significam que todas as ações de entrega, cancelamento ou conferência tenham uma tela/endpoint dedicado.
- A alocação FEFO atual associa cada item a um lote, sem repartir a quantidade entre vários lotes; consulte o limite descrito na seção 3.3 antes de apresentar o recurso como alocação multi-lote completa.
- [17-arquitetura-reestruturacao-b2b.md](./17-arquitetura-reestruturacao-b2b.md) registra uma visão arquitetural e ideias de evolução. Itens como convites com token, notificações automáticas, perfis operacionais separados e integrações logísticas não devem ser anunciados como entregues apenas por aparecerem naquele documento.

## 9. Resumo técnico para uma futura publicação

### O que pode ser destacado

- Desenvolvimento de um portal B2B com acesso de comprador vinculado ao cadastro de cliente da empresa fornecedora.
- Implementação de catálogo com disponibilidade calculada por lotes e quantidades reservadas.
- Criação do ciclo de requisição, aprovação, reserva FEFO e despacho com dados de rastreamento.
- Integração do pagamento demonstrativo com o registro da compra, das vendas e da receita da fornecedora.
- Reforço de isolamento entre compradores e empresas no backend, com verificações cobertas por testes.
- Evolução full-stack usando Django/Python, PostgreSQL, React/TypeScript e Docker Compose.

### Texto-base factual

> Desenvolvi uma atualização do fluxo B2B da Nexa Solution para conectar empresas fornecedoras aos seus clientes compradores. O portal permite consultar produtos, solicitar pedidos e acompanhar o status; a equipe da fornecedora pode aprovar as requisições, reservar estoque por lote usando a priorização FEFO e registrar o despacho com código de rastreio e QR Code. Também implementei um pagamento demonstrativo que registra a venda e a receita dentro da aplicação, sem processar cobranças reais. O trabalho integrou Django/Python e PostgreSQL no backend com React/TypeScript no front-end, incluindo validações de autorização e testes para o isolamento de pedidos entre clientes.

Antes de publicar, ajuste o texto para refletir o estado mais recente do projeto e mantenha explícito que o pagamento é demonstrativo.
