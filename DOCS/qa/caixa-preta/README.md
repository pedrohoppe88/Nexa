# Planejamento de Testes de Caixa Preta (Black-Box Testing) - Nexa Solution

Este diretório está reservado para o planejamento, especificação de cenários de teste funcionais e automação ponta a ponta (E2E) da plataforma Nexa.

---

## 1. Visão Geral da Abordagem de Caixa Preta

Nos testes de caixa preta, o sistema é testado estritamente a partir da perspectiva do usuário final e dos contratos de integração da API, desconsiderando a implementação interna de código, hooks e funções auxiliares.

```
+-------------------------------------------------------------+
|                     USUÁRIO / CLIENTE                       |
|                             │                               |
|                             ▼                               |
|               [Interface Gráfica Web / UI]                  |
|             (Formulários, Botões, Tabelas, QR Code)         |
|                             │                               |
|                             ▼                               |
|                   [API Externa / Rotas]                     |
|           (/api/auth, /api/products, /api/whatsapp)         |
+-------------------------------------------------------------+
```

---

## 2. Escopo Planejado para a Suíte de Caixa Preta

1. **Jornada de Onboarding & Autenticação (E2E)**:
   - Cadastro de nova empresa agrícola, aceitação de termos LGPD e criação de conta.
   - Login com credenciais válidas e persistência de sessão.
   - Tentativas de login inválidas e mensagens de segurança.
   - Recuperação de senha e bloqueios temporários.

2. **Jornada Comercial e Operacional**:
   - Cadastro de produto no catálogo, controle de estoque mínimo e regras de precificação.
   - Cadastro e segmentação de clientes (B2B, restaurantes, feirantes).
   - Emissão de pedidos de venda com múltiplos itens, forma de pagamento e cálculo de lucratividade.
   - Baixa automática de estoque após faturamento de venda.

3. **Jornada Financeira**:
   - Lançamento de receitas e despesas operacionais da lavoura/operação.
   - Conciliação e visualização do balanço financeiro em tempo real.

4. **Jornada de Rastreabilidade e WhatsApp**:
   - Conexão de instância de WhatsApp via leitura de QR Code em ambiente real/emulado.
   - Disparo e recebimento de mensagens transacionais.

---

## 3. Ferramental Previsto

- **Playwright (TypeScript)**: Para testes E2E cross-browser (Chromium, Firefox, WebKit).
- **Cucumber / BDD (Gherkin)**: Para especificação de cenários orientados a negócio (*Given/When/Then*).
- **Postman / Newman / Pytest**: Para testes de integração de caixa preta sobre as rotas REST do backend.
