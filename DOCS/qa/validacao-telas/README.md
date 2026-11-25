# Guia de Validação de Telas e Planos de Teste de QA - Nexa Solution

Este diretório contém os **Planos de Teste Funcionais e de Interface (UI/UX)** estruturados especificamente para o trabalho diário de **Quality Assurance (QA)** na plataforma Nexa Solution.

---

## 1. Padrão Oficial do Caso de Teste de QA (Template)

Todos os casos de teste deste plano seguem o formato padrão da indústria para execução manual e automação:

| Campo | Descrição |
|---|---|
| **ID do Caso** | Identificador único no formato `TC-UI-[TELA]-[NUM]` |
| **Título do Teste** | Descrição clara da funcionalidade ou validação visual testada |
| **Tipo de Teste** | Funcional, Validação de Campo, Visual/Layout, Usabilidade, Segurança |
| **Prioridade / Severidade** | P1 (Crítica/Blocker), P2 (Alta/Major), P3 (Média), P4 (Baixa/Trivial) |
| **Pré-condições** | Estado do sistema e pré-requisitos antes de iniciar |
| **Passo a Passo** | Sequência numerada e exata de ações que o QA deve realizar |
| **Dados de Teste** | Valores específicos digitados ou selecionados |
| **Resultado Esperado** | Comportamento visual e funcional exato que a tela deve apresentar |
| **Status de Execução** | `[ ] Aprovado (Pass)` / `[ ] Reprovado (Fail)` / `[ ] Bloqueado (Blocked)` |

---

## 2. Matriz de Severidade e Prioridade

- 🔴 **P1 - Crítica (Blocker)**: Impede o uso de uma função essencial do negócio (ex.: impossibilidade de logar, salvar produto ou faturar venda).
- 🟠 **P2 - Alta (Major)**: Falha grave de regra de negócio ou cálculo financeiro, mas com fluxo alternativo (ex.: cálculo incorreto de margem de lucro, falha em validação de senha fraca).
- 🟡 **P3 - Média (Normal)**: Comportamento incorreto de UI, filtro com inconsistência, mensagem de erro pouco intuitiva ou desalinhamento visual perceptível.
- 🟢 **P4 - Baixa (Minor / Trivial)**: Problemas cosméticos leves, pequenas inconsistências de espaçamento ou typos em textos secundários.

---

## 3. Índice dos Roteiros de Teste de Tela

| Roteiro | Tela / Módulo Avaliado | Rota da Aplicação | Total de Cenários |
|---|---|---|:---:|
| [**01 — Tela de Login**](./01-tela-login.md) | Autenticação, recuperação e bloqueios | `/login` | 10 |
| [**02 — Tela de Registro**](./02-tela-registro.md) | Onboarding, medidor de senha e termos LGPD | `/register` | 10 |
| [**03 — Tela de Dashboard**](./03-tela-dashboard.md) | Métricas, KPIs, gráfico e vendas recentes | `/dashboard` | 08 |
| [**04 — Tela de Produtos**](./04-tela-produtos.md) | Catálogo, estoque, filtros, modal e margem | `/produtos` | 14 |
| [**05 — Tela de Clientes**](./05-tela-clientes.md) | Listagem, filtros por perfil e histórico | `/clientes` | 10 |
| [**06 — Tela de Vendas**](./06-tela-vendas.md) | Emissão de vendas, carrinho e lucro | `/vendas` | 10 |
| [**07 — Tela Financeiro**](./07-tela-financeiro.md) | Receitas, despesas, balanço e categorias | `/financeiro` | 08 |
| [**08 — Tela de WhatsApp**](./08-tela-whatsapp.md) | Conexão Baileys, QR Code e mensagens | `/whatsapp` | 08 |
| [**09 — Telas Administrativas e Status**](./09-telas-administrativas-e-status.md) | Usuários, Logs, RBAC e Erros 404/503 | `/usuarios`, `/logs`, `/status/*` | 10 |
