# 16 — Gerenciamento Administrativo

> Implementação em `backend/nexa_backend/db_accounts.py`, `backend/nexa_backend/views.py` e `front-end/src/pages/Users.tsx`.

Este módulo permite que usuários com o papel de `super_admin` gerenciem as contas e permissões do sistema diretamente pela interface.

## Papéis de Usuário

O sistema opera com dois níveis de acesso:

1.  **USER**: Papel padrão ao se registrar. Tem acesso às operações de negócio (Clientes, Produtos, Estoque, Financeiro).
2.  **SUPER_ADMIN**: Papel administrativo. Possui todas as permissões de `USER` e acesso exclusivo aos módulos de:
    *   Gerenciamento de Usuários.
    *   Visualização de Logs de Auditoria.

## Gerenciamento de Usuários

A interface de usuários (`/usuarios`) permite:

### Listagem de Contas
Visualização de todos os usuários cadastrados no sistema, incluindo nome, e-mail, empresa vinculada e papel atual.

### Promoção e Rebaixamento
Um `super_admin` pode alterar o papel de qualquer outro usuário. 
- **Promover**: Conceder acesso administrativo a um `user`.
- **Rebaixar**: Remover acesso administrativo de um `super_admin`.

> **Nota**: O sistema impede que um `super_admin` rebaixe a si mesmo para garantir que sempre haja ao menos um administrador ativo.

### Exclusão de Contas
Remoção permanente de usuários do banco de dados.
- Ao excluir uma conta, todos os dados vinculados (tokens, logs de acesso específicos) também são removidos.
- Um administrador não pode excluir sua própria conta.

## Logs de Auditoria

A tela de Logs (`/logs`) oferece transparência total sobre as atividades do sistema:

- **Filtros**: Busca por tipo de evento, mensagem ou endereço IP.
- **Níveis de Log**:
    - `INFO`: Acessos normais à API.
    - `WARNING`: Erros de validação ou acessos negados (401/403).
    - `ERROR`: Falhas críticas, bloqueios de conta (Lockout) ou erros de servidor.
- **Detalhes Técnicos**: Exibe o método HTTP, caminho da rota, IP de origem e o navegador (User-Agent) utilizado.

## Promoção via Linha de Comando (CLI)

Caso não haja nenhum `super_admin` para gerenciar o sistema inicialmente, um administrador de infraestrutura pode promover um usuário diretamente no banco de dados:

```bash
docker exec nexa-postgres psql -U nexa -d nexa -c "UPDATE public.accounts SET role = 'super_admin' WHERE email = 'admin@exemplo.com';"
```

## Endpoints de API (Exclusivos Admin)

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/api/admin/users` | Lista todos os usuários. |
| `POST` | `/api/admin/users` | Cria um novo usuário com papel específico. |
| `PATCH` | `/api/admin/users/<id>` | Atualiza o papel (`role`) de um usuário. |
| `DELETE` | `/api/admin/users/<id>` | Exclui uma conta permanentemente. |
| `GET` | `/api/audit-logs` | Retorna os logs de auditoria persistidos. |
