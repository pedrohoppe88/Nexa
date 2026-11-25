# Caixa Branca Front-End: Visão Geral, Metodologia e Matriz de Cobertura

Este documento estabelece o framework técnico, os critérios de cobertura estrutural e a matriz de rastreabilidade de código para a suíte de testes de **Caixa Branca** do Front-End da plataforma Nexa.

---

## 1. O que é Caixa Branca no Front-End?

Diferente do teste de caixa preta (que interage com a UI como um usuário final sem conhecer o código), o **Teste de Caixa Branca** (*White-Box Testing* ou Teste Estrutural) no ecossistema React + TypeScript avalia os elementos internos do código:

1. **Statement Coverage (Cobertura de Linhas / Declarações)**: Garante que cada instrução do componente, hook ou função auxiliar seja executada ao menos uma vez.
2. **Branch Coverage (Cobertura de Desvios)**: Testa todos os ramos lógicos (`if/else`, operadores ternários `? :`, operador de coalescência nula `??`, curto-circuitos `&&`, e cláusulas `switch/case`).
3. **Multiple Condition Coverage (Condições Compostas)**: Avalia todas as combinações booleanas de expressões condicionais (ex.: `!name || !email || !password || !company`).
4. **State Transition & Lifecycle (Ciclo de Vida e Estados)**: Valida as transições de estados locais (`useState`), efeitos colaterais (`useEffect` montagem, desmontagem, dependências), abort controllers e listeners globais de teclado/janela.
5. **Path Coverage & Exception Handling (Tratamento de Exceções)**: Valida caminhos de sucesso e blocos `try/catch/finally`, interceptando status HTTP específicos (ex.: 401, 429, 500, 503) e rejeições assíncronas.
6. **Pure Functions & Algoritmos**: Teste unitário exaustivo de funções de formatação, regex, cálculo de força de senha, conversão de moeda e normalização de códigos.

---

## 2. Metas de Cobertura de Código

| Métrica | Meta Mínima Geral | Meta para Módulos Críticos (Auth, Pagamentos, RBAC) |
|---|---|---|
| **Statement Coverage** | $\ge 80\%$ | $\ge 90\%$ |
| **Branch Coverage** | $\ge 75\%$ | $\ge 85\%$ |
| **Function Coverage** | $\ge 85\%$ | $\ge 95\%$ |
| **Line Coverage** | $\ge 80\%$ | $\ge 90\%$ |

---

## 3. Matriz de Cobertura por Arquivo e Componente

Abaixo está o mapeamento dos componentes e arquivos do front-end da Nexa, detalhando a complexidade de ramos e seus pontos críticos:

| Arquivo Fonte | Responsabilidade | Complexidade Estrutural | Ramos Críticos / Pontos de Inspeção |
|---|---|---|---|
| `src/context/AuthContext.tsx` | Sessão, JWT, Refresh Token, Storage e Retry | **Alta** | `shouldRetry` (500, 503, TypeError), exponencial backoff em `postJson`, flag `cancelled`, sincronização de `localStorage`. |
| `src/App.tsx` | Roteamento raiz, Health Check poller e Error Screen | **Alta** | Health check com `AbortController` (4.5s), polling periódico (15s quando down), render condicional da tela 503 vs rotas normais. |
| `src/components/ProtectedRoute.tsx` | Proteção de rotas privadas | **Baixa** | Presença/ausência de `user`, redirecionamento com `replace`. |
| `src/components/ErrorBoundary.tsx` | Captura de exceções de renderização | **Média** | `getDerivedStateFromError`, `componentDidCatch`, reload e redirect home. |
| `src/pages/Status.tsx` | Telas de erro HTTP dinâmicas | **Média** | `configFor(code)`, conjunto `RETRYABLE`, lógica de retry e restauração da rota anterior via `location.state.from`. |
| `src/pages/Login.tsx` | Autenticação de usuários | **Alta** | Validação de campos obrigatórios, branches de erro (429 rate limit, 503 redirect, erro genérico), toggle de visibilidade de senha. |
| `src/pages/Register.tsx` | Cadastro de empresa e cálculo de senha | **Alta** | Regex e regras de senha forte (12+ caracteres, maiúsculas, minúsculas, números, símbolos), aceite obrigatório de termos LGPD, modal dinâmico com listener `Escape`. |
| `src/api/products.ts` | Cliente HTTP de Produtos | **Média** | `requestJson`, injeção do Bearer token, deserialização segura e lançamento de `ApiRequestError`. |
| `src/pages/Products.tsx` | Catálogo de produtos e estoque | **Muito Alta** | Utilitários de conversão monetária (`parseMoneyBRLToCents`), parsing de quantidade (`parseQuantityBR`), normalização/regex de SKU e código de barras, cálculo de margem de lucro e CRUD. |
| `src/pages/Clients.tsx` | Gestão de clientes e histórico | **Alta** | Filtros compostos (busca textual, status ativo/inativo, tipo de cliente), paginação, validações de contato e histórico de compras. |
| `src/pages/Sales.tsx` | Registro e listagem de vendas | **Alta** | Itens dinâmicos, métodos de pagamento, cálculo de lucro estimado, status de faturamento (pendente, pago, cancelado). |
| `src/pages/WhatsApp.tsx` | Integração e status do WhatsApp | **Média** | Geração e renderização de QR Code canvas/imagem via biblioteca `qrcode`, polling de estado da conexão, tratamento de desconexão. |
| `src/pages/Users.tsx` | Gestão administrativa de usuários | **Média** | Guarda de autorização por papel (`user.role !== 'super_admin'`), navegação de retorno forçada, listagem e exclusão. |
| `src/pages/Logs.tsx` | Visualização de logs de auditoria | **Média** | Filtros de logs de sistema, paginação, parsing de metadata JSON. |

---

## 4. Stack Tecnológica de Execução de Testes Recomendada

Para materializar estes casos de teste em código executável, a infraestrutura ideal para este projeto Vite + React é:

```bash
# Dependências de desenvolvimento para testes
npm install -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom msw
```

- **Vitest**: Executor nativo para Vite, suporta TypeScript sem transpilação lenta e possui compatibilidade quase total com APIs do Jest.
- **React Testing Library (@testing-library/react)**: Renderização de componentes e simulação de árvore DOM em memória.
- **MSW (Mock Service Worker)**: Interceptação determinística de requisições de rede a nível de protocolo HTTP.
- **jsdom**: Ambiente DOM emulador para execução no Node.js.
