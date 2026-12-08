# 15 — Inventário

## Visão geral

Gestão de estoque com:

- lotes e estratégia FEFO
- movimentações (entrada/saída/ajuste/perda/devolução)
- motivos de perda customizados

## Endpoints

Movimentações:

- `POST /api/inventory/movements`
- `GET /api/inventory/movements?type=&productId=`

Saldo:

- `GET /api/inventory/stock?includeInactive=`

Perdas:

- `GET /api/inventory/loss-reasons?onlyActive=`
- `POST /api/inventory/loss-reasons`
- `DELETE /api/inventory/loss-reasons/<reasonId>`

Batches por produto:

- `GET /api/inventory/products/<productId>/batches`

Alertas ativos:

- `GET /api/inventory/alerts`

O endpoint retorna alertas calculados a partir dos dados atuais da conta autenticada; ele não cria pedidos nem mantém um histórico de alertas:

- **Crítico:** produto ativo com saldo zero ou negativo.
- **Baixo:** saldo acima de zero e igual ou abaixo do estoque mínimo.
- **Atenção:** saldo acima do mínimo e até duas vezes o mínimo.
- **Vencido:** lote com saldo maior que zero e validade anterior à data atual.
- **Vencendo:** lote com saldo maior que zero e validade entre hoje e os próximos 30 dias, inclusive.

Para alertas de estoque, `suggestedRestockQuantity` indica quanto falta para atingir duas vezes o estoque mínimo. Se o mínimo estiver configurado como zero, não há faixa baixa/média nem sugestão calculável; saldo zero continua sendo crítico. Os alertas são isolados pelo `account_id` e não dependem da tabela histórica `inventory_alerts`.

