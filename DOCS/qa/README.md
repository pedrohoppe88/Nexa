# Qualidade de software — Nexa

Este diretório organiza os artefatos de QA por tipo de validação. A etapa atual começa pelos roteiros funcionais manuais da interface, baseados nas rotas e comportamentos disponíveis no front-end.

## Camadas de QA

| Camada | O que verifica | Estado/documentação |
|---|---|---|
| Funcional manual da interface | Fluxos visíveis no navegador: formulários, navegação, feedback e regras | [Roteiros por tela](./validacao-telas/README.md) — 81 casos em 13 roteiros |
| Automação funcional da interface | Fluxos do navegador automatizados com Cypress e APIs isoladas por stubs | [Suíte Cypress](./cypress/README.md) — 81 casos automatizados; não valida integração ou persistência no backend |
| Caixa branca | Unidades e caminhos internos do front-end/backend | [Front-end](./caixa-branca/front-end/00-visao-geral-e-matriz.md); inventários existentes devem ser tratados como especificações, não como prova de execução |
| Caixa preta / E2E integrado | Contratos reais entre interface, API e serviços | [Planejamento](./caixa-preta/README.md); camada integrada permanece separada da suíte Cypress isolada |
| Performance / carga | Capacidade, latência e erros sob concorrência | [Teste de carga k6](../../performance/k6/README.md) |

## Estrutura

```text
DOCS/qa/
├── README.md
├── validacao-telas/       # Roteiros manuais funcionais organizados por rota/módulo
├── cypress/               # Automação funcional da interface com APIs interceptadas
├── caixa-branca/
│   ├── front-end/         # Inventário e especificações de teste estrutural
│   └── backend/           # Testes do backend Django
└── caixa-preta/           # Estratégia e backlog de automação/API E2E
```

## Ordem recomendada

1. Prepare ambiente isolado de teste e registre a versão executada.
2. Execute os [casos automatizados Cypress](./cypress/README.md) e registre falhas com seus IDs `TC-UI-*`.
3. Execute os casos de [validação funcional manual](./validacao-telas/README.md), incluindo os fluxos de comprador e fornecedor B2B.
4. Abra defeitos para resultados divergentes; registre `Bloqueado` quando uma dependência externa impedir a validação.
5. Planeje testes integrados de API e persistência em ambiente descartável; os stubs Cypress não substituem essa camada.

## Contexto técnico

- Interface: React + TypeScript, com navegação no cliente.
- Backend principal: Django. Há também um microserviço de IA separado; use as instruções específicas desse serviço quando validar essa integração.
- A existência de um caso documentado não significa que ele já foi executado ou aprovado.
- A aplicação usa integrações externas em alguns fluxos (por exemplo, ViaCEP, serviço de IA e gateway de WhatsApp); verifique a disponibilidade antes da rodada e registre os bloqueios.
