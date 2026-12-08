# QA funcional manual da interface — Nexa

Este conjunto contém roteiros manuais para verificar, pelo navegador, os comportamentos que a interface oferece hoje. Cada cenário deve ser executado contra uma instância de teste com o front-end e a API ativos; uma tela renderizada sem persistência no backend não é suficiente para aprovar operações de cadastro, alteração ou pedido.

## Regras de execução

1. Use somente dados de teste e contas autorizadas. Não execute exclusões, alterações de papel ou operações financeiras em produção.
2. Para cada execução, registre data, ambiente/URL, navegador, responsável, resultado (`Passou`, `Falhou` ou `Bloqueado`) e evidência (captura de tela ou gravação sem credenciais).
3. Use identificadores únicos como `QA-AAAAMMDD-<iniciais>` em nomes e descrições para localizar e limpar os dados criados.
4. Antes de aprovar um fluxo que altera dados, atualize a tela ou entre novamente para confirmar que a informação persistiu. Limpe os registros de teste quando houver ação de remoção segura.
5. Se o pré-requisito externo não estiver disponível (API, serviço de IA, ViaCEP ou gateway WhatsApp), marque o caso como `Bloqueado` e registre a dependência; não marque como aprovado por ter visto somente o estado visual.
6. Os casos descrevem resultados de negócio visíveis. Não exija detalhes internos como nomes de funções, armazenamento local, endpoints ou códigos de status, salvo quando o cenário especificar uma falha controlada.

## Severidade

- **P1 — Crítica:** impede autenticação, acesso autorizado, pedido, registro essencial ou compromete estoque/valor.
- **P2 — Alta:** quebra uma operação importante, regra de negócio, persistência ou isolamento de contas.
- **P3 — Média:** filtro, feedback, navegação ou estado visual incorreto, com alternativa de uso.
- **P4 — Baixa:** detalhe cosmético sem impacto funcional.

## Preparação comum

- Inicie o front-end e o backend conforme [README.md](../../../README.md), confirme que ambos estão acessíveis e use uma base de dados de teste.
- Prepare duas empresas fornecedoras independentes; uma conta compradora vinculada à primeira; uma conta comum e uma conta `super_admin`.
- Para os fluxos B2B, prepare um cliente ativo com acesso ao portal, um produto ativo com preço e ao menos um lote válido, não vencido e com quantidade suficiente.
- Para vendas e financeiro, prepare clientes, produtos, forma de pagamento e lançamentos de teste identificáveis. Os casos indicam quando o cenário requer registros prévios.
- Não use números de telefone reais em testes de WhatsApp. O envio só pode ser testado contra número de sandbox/dedicado, autorizado e controlado.

## Roteiros

| Arquivo | Módulo e rota | Casos |
|---|---|---:|
| [01 — Acesso e autenticação](./01-acesso-e-autenticacao.md) | Página pública, `/login`, `/portal-b2b/login` | 9 |
| [02 — Cadastro empresarial](./02-cadastro-empresarial.md) | `/register` | 5 |
| [03 — Dashboard](./03-dashboard.md) | `/dashboard` | 5 |
| [04 — Clientes](./04-clientes.md) | `/clientes` | 10 |
| [05 — Produtos e estoque](./05-produtos-e-estoque.md) | `/produtos` | 8 |
| [06 — Vendas](./06-vendas.md) | `/vendas` | 6 |
| [07 — Financeiro](./07-financeiro.md) | `/financeiro` | 6 |
| [08 — WhatsApp](./08-whatsapp.md) | `/whatsapp` | 4 |
| [09 — Administração](./09-administracao.md) | `/usuarios`, `/logs` | 5 |
| [10 — Erros e indisponibilidade](./10-erros-e-indisponibilidade.md) | `/status/:code`, rota inexistente | 4 |
| [11 — Portal do comprador B2B](./11-portal-comprador-b2b.md) | `/portal-b2b` | 8 |
| [12 — Expedição B2B](./12-expedicao-b2b.md) | `/expedicao` | 8 |
| [13 — Planos](./13-planos.md) | `/planos` | 3 |
| **Total** | **13 roteiros** | **81** |

## Automação relacionada

Os mesmos 81 IDs estão automatizados em [Cypress](../cypress/README.md). A suíte cobre a interação com a interface usando respostas de API simuladas; ela não comprova integração nem persistência real. Use os roteiros manuais para validar um ambiente integrado e registrar evidências dessa execução separadamente.

## Limites conhecidos do escopo atual

- Este conjunto continua sendo um plano de execução manual; a existência dos casos não significa que tenham sido executados ou aprovados.
- A opção “Manter-me conectado” é verificada somente como controle visual/interativo; não há expectativa de persistência derivada dessa opção.
- A recuperação de senha, os botões de login social e a contratação/assinatura de planos não têm fluxo funcional confirmado na interface atual. Não os aprove como funcionalidades concluídas.
- O pagamento B2B é uma confirmação simulada dentro do sistema, não uma cobrança real.
- Apagar uma venda não é cancelamento com reversão de estoque. Evite tratar a exclusão como fluxo de estorno.
- Recomendações climáticas/IA, consulta de CEP e WhatsApp dependem de serviços externos e são bloqueáveis por indisponibilidade/configuração.

## Registro de execução

Copie este bloco para cada rodada e complete-o sem incluir senhas, tokens, dados pessoais reais ou conteúdo de clientes:

```text
Execução:
Data/hora:
Ambiente/URL:
Versão/commit:
Navegador e versão:
Responsável:
IDs dos casos executados:
Resultado geral: Passou | Falhou | Bloqueado
Evidências (arquivos/links):
Defeitos abertos:
Dependências indisponíveis:
Limpeza dos dados de teste:
```
