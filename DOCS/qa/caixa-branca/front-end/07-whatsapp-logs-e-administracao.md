# Casos de Teste de Caixa Branca: WhatsApp, Logs e Administração (RBAC)

- **Arquivos Alvo**: 
  - [`src/pages/WhatsApp.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/WhatsApp.tsx)
  - [`src/pages/Users.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Users.tsx)
  - [`src/pages/Logs.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Logs.tsx)
- **Tipo de Teste**: Caixa Branca (Estrutural, Controle de Acesso Baseado em Papel/RBAC, Polling e Integração de Libs Externas)
- **Identificadores**: `TC-WB-FE-ADM-121` a `TC-WB-FE-ADM-140`

---

## 1. Diagrama de Controle de Acesso (RBAC Guard)

```mermaid
flowchart TD
    A[Acesso à Rota /usuarios ou /logs] --> B{Possui token e user?}
    B -->|Não| C[ProtectedRoute redireciona para /login]
    B -->|Sim| D{user.role === 'super_admin'?}
    D -->|Sim| E[Permite Acesso e Dispara Fetch de Admin]
    D -->|Não| F[navigate /dashboard com replace]
```

---

## 2. Especificação Detalhada dos Casos de Teste

### TC-WB-FE-ADM-121: `Users.tsx` - Redirecionamento de Usuário Comum (`user.role !== 'super_admin'`)
- **Alvo**: Guarda de RBAC em `Users.tsx`
  ```ts
  if (!token || user?.role !== 'super_admin') {
    if (user && user.role !== 'super_admin') navigate('/dashboard')
    return
  }
  ```
- **Técnica**: Cobertura de Desvio Condicional de Segurança e Autorização.
- **Entrada de Teste**:
  - `user = { id: 10, name: 'Operador', role: 'user' }`, `token = 'valid.token'`.
- **Execução Interna Esperada**:
  - `user?.role !== 'super_admin'` avalia para `true`.
  - `user && user.role !== 'super_admin'` avalia para `true`.
  - `navigate('/dashboard')` é invocado imediatamente.
  - A requisição `/api/admin/users` **nunca** é executada.
- **Critério de Aceite / Asserção**:
  - Bloqueio imediato com redirecionamento para o dashboard.

---

### TC-WB-FE-ADM-122: `Users.tsx` - Acesso Permitido para `super_admin` e Disparo de Busca
- **Alvo**: Ramo de Sucesso de Autorização em `Users.tsx`
- **Técnica**: Cobertura de Caminho Positivo de Permissão.
- **Entrada de Teste**:
  - `user = { id: 1, name: 'Super Admin', role: 'super_admin' }`, `token = 'admin.token'`.
  - Mock de `/api/admin/users` retorna `{ users: [{ id: 1, email: 'admin@nexa.com' }] }`.
- **Execução Interna Esperada**:
  - Guarda de segurança não bloqueia.
  - Executa fetch em `${apiBaseUrl()}/api/admin/users` com header `Authorization: Bearer admin.token`.
  - Estado `users` é atualizado com a lista retornada.
- **Critério de Aceite / Asserção**:
  - A tabela administrativa de usuários é renderizada na tela.

---

### TC-WB-FE-ADM-123: `Users.tsx` - Tratamento de Erro ao Falhar Busca de Usuários
- **Alvo**: Bloco `catch (err: any)` em `fetchUsers()`
- **Técnica**: Cobertura de Desvio de Falha HTTP da API Administrativa.
- **Entrada de Teste**:
  - Mock de `/api/admin/users` retorna status 500 com `res.ok = false`.
- **Execução Interna Esperada**:
  - Lança `new Error('Falha ao carregar usuários')`.
  - Bloco `catch` captura e executa `setError('Falha ao carregar usuários')`.
  - Bloco `finally` garante `setLoading(false)`.
- **Critério de Aceite / Asserção**:
  - Mensagem de erro é exibida na interface e o spinner de carregamento é removido.

---

### TC-WB-FE-ADM-124: `WhatsApp.tsx` - Geração e Renderização de QR Code via Biblioteca `qrcode`
- **Alvo**: Integração com módulo `QRCode` em `WhatsApp.tsx`
- **Técnica**: Cobertura de Invocação de Dependência e Manipulação de Canvas.
- **Entrada de Teste**:
  - API de WhatsApp retorna payload `{ qrCodeData: '2@vj8934hf...==,nexa-session' }`.
- **Execução Interna Esperada**:
  - Componente invoca método da biblioteca externa `QRCode.toDataURL(...)` ou `QRCode.toCanvas(...)`.
  - A imagem gerada em Base64 ou o elemento Canvas é injetado no DOM.
- **Critério de Aceite / Asserção**:
  - O QR Code visual é gerado sem erros de rendering.

---

### TC-WB-FE-ADM-125: `WhatsApp.tsx` - Polling de Status da Conexão e Limpeza de Intervalo
- **Alvo**: Efeito de polling contínuo de status em `WhatsApp.tsx`
- **Técnica**: Cobertura de Ciclo de Vida de Temporizador e Função de Limpeza.
- **Execução Interna Esperada**:
  - Na montagem, cria intervalo `setInterval` para consultar `/api/whatsapp/status` a cada 5 segundos.
  - Enquanto o status for `'aguardando_leitura'`, o polling permanece ativo.
  - Quando o status transita para `'conectado'`, o QR Code é ocultado e o badge muda para verde.
  - Ao desmontar o componente, `clearInterval` é chamado.
- **Critério de Aceite / Asserção**:
  - Nenhum polling continua em segundo plano após sair da tela do WhatsApp.

---

### TC-WB-FE-ADM-126: `Logs.tsx` - Guarda RBAC para Visualização de Logs de Auditoria
- **Alvo**: Guarda de acesso em `Logs.tsx`
- **Técnica**: Cobertura de Desvio de Autorização Super Admin.
- **Entrada de Teste**:
  - Usuário com `role === 'user'`.
- **Execução Interna Esperada**:
  - Intercepta e redireciona para `/dashboard`.
- **Critério de Aceite / Asserção**:
  - Nenhuma requisição de logs confidenciais de auditoria é realizada por usuários não autorizados.

---

### TC-WB-FE-ADM-127: `Logs.tsx` - Filtro por Nível de Log (`info`, `warning`, `error`, `all`)
- **Alvo**: Pipeline de filtragem de logs `logs.filter((log) => matchLevel)`
- **Técnica**: Cobertura de Desvio Categórico.
- **Entradas e Resultados**:
  - Seleção `'error'`: apenas registros com `log.level === 'error'` são exibidos.
  - Seleção `'all'`: todos os registros são mantidos.
- **Critério de Aceite / Asserção**:
  - Apenas as entradas de severidade selecionada permanecem na visualização.

---

### TC-WB-FE-ADM-128: `Logs.tsx` - Deserialização e Exibição de Metadados JSON Opcionais
- **Alvo**: Renderização segura de `log.metadata`
- **Técnica**: Cobertura de Tratamento de Objetos Nulos e Parsing.
- **Cenário 1 (`log.metadata` preenchido com objeto)**:
  - Exibe botão para expandir detalhes; formata com `JSON.stringify(log.metadata, null, 2)`.
- **Cenário 2 (`log.metadata === null || undefined`)**:
  - Oculta botão de expansão; exibe traço `"-"` indicando ausência de dados.
- **Critério de Aceite / Asserção**:
  - Previne quebras de renderização ao lidar com logs que não possuem metadados.

---

### TC-WB-FE-ADM-129 a TC-WB-FE-ADM-140: Casos Complementares de Administração
- **Alvo**: Funcionalidades avançadas dos módulos administrativos e WhatsApp
- **Cenários Cobertos**:
  - `TC-WB-FE-ADM-129`: Desconexão manual da sessão do WhatsApp e restauração da tela de leitura de QR Code.
  - `TC-WB-FE-ADM-130`: Envio de mensagem de teste do WhatsApp e desativação do botão durante envio.
  - `TC-WB-FE-ADM-131`: Alerta visual quando o serviço do WhatsApp estiver offline (503).
  - `TC-WB-FE-ADM-132`: Filtro textual em Logs por endereço IP (`ip_address`).
  - `TC-WB-FE-ADM-133`: Exibição de latência da requisição (`latency_ms`) com cores baseadas em tempo ($> 1000\text{ms}$ em vermelho).
  - `TC-WB-FE-ADM-134`: Confirmação em modal antes de excluir um usuário na tela administrativa.
  - `TC-WB-FE-ADM-135`: Prevenção contra auto-exclusão: desabilitar botão de excluir para o usuário atualmente logado.
  - `TC-WB-FE-ADM-136`: Paginação de logs de auditoria com navegação de páginas.
  - `TC-WB-FE-ADM-137`: Toggle do menu lateral (*Sidebar*) em dispositivos móveis (`isSidebarOpen`).
  - `TC-WB-FE-ADM-138`: Ocultação de itens administrativos no menu lateral (`adminOnly: true`) para usuários com papel comum.
  - `TC-WB-FE-ADM-139`: Disparo do botão de logout no cabeçalho com encerramento de sessão.
  - `TC-WB-FE-ADM-140`: Fallback de status code HTTP em logs para valores nulos.
