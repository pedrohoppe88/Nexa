# Nexa Solution

> CodeRace 2026

Front-end moderno em React + TypeScript + Vite + TailwindCSS para a plataforma empresarial **Nexa**.

## Telas incluídas

- **Login** (`/login`) — autenticação com validação e login social (mock).
- **Cadastro** (`/register`) — registro empresarial com indicador de força de senha.
- **Dashboard** (`/dashboard`) — visão geral com KPIs, gráfico de receita, metas e atividade recente.

## Stack

- React 18 + TypeScript
- Vite 5
- TailwindCSS 3
- React Router 6
- lucide-react (ícones)

## Como rodar

```bash
npm install
npm run dev
```

A aplicação sobe em `http://localhost:5173`.

## Estrutura

```
src/
  components/   # AuthLayout, Logo, ProtectedRoute
  context/      # AuthContext (auth fake persistida em localStorage)
  pages/        # Login, Register, Dashboard
  App.tsx       # Rotas
  main.tsx      # Bootstrap
  index.css     # Tailwind + tokens
```

> A autenticação é simulada no cliente para fins de demonstração de UI. Plugue um back-end real substituindo as chamadas em `src/context/AuthContext.tsx`.
