# Planejamento de caixa preta e E2E — Nexa

Este arquivo registra a etapa futura de automação de jornadas. Os testes manuais já descritos em [validação de telas](../validacao-telas/README.md) são um conjunto separado; este planejamento não é evidência de execução.

## Jornadas prioritárias para automação

1. Cadastro empresarial e autenticação da empresa.
2. Cadastro de cliente, criação de acesso B2B e autenticação do comprador vinculado.
3. Ciclo B2B completo: catálogo → carrinho → requisição → aprovação/reserva → pagamento simulado → expedição → rastreio.
4. Cadastro de produto/cliente, registro de venda e confirmação da persistência.
5. Lançamento financeiro, consulta do período e atualização de estado de parcela.
6. Controle de acesso por papel, isolamento dos dados entre empresas e tratamento de sessão expirada.

## Ferramentas candidatas

- Playwright para jornadas no navegador.
- Testes de integração do Django para fluxos da API e persistência.
- Fixtures de dados isoladas, identificadores únicos e limpeza explícita de registros.

Escolha e configuração dessas ferramentas ainda precisam ser feitas no projeto. Não considere as jornadas automatizadas até que haja código de teste executável, comando de execução e resultado registrado.

## Limites e segurança

- Pagamento B2B é simulado; não há cobrança financeira real a testar.
- Envio de WhatsApp só deve ocorrer em ambiente de teste com número sandbox/dedicado autorizado.
- Serviços de IA, ViaCEP e WhatsApp podem ser substituídos por dublês nos testes automatizados, mas a integração real deve ter validação separada e controlada.
- Não incluir recuperação de senha, login social ou contratação de plano no critério de aceite enquanto esses fluxos não estiverem implementados.
- Validar que o comprador só consulta dados da fornecedora vinculada e que usuários de empresas diferentes não compartilham pedidos, clientes, produtos ou indicadores.
