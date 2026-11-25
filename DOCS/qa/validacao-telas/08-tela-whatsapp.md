# Roteiro de Testes de QA: Tela de WhatsApp e QR Code

- **Tela Alvo**: Conexão Baileys, Leitura de QR Code e Mensagens Transacionais
- **Rota**: `/whatsapp`
- **Arquivo Fonte**: [`src/pages/WhatsApp.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/WhatsApp.tsx)
- **Responsável QA**: Engenharia de Qualidade Nexa

---

## Casos de Teste da Tela de WhatsApp

### TC-UI-WPP-001: Exibição do Card de Conexão e Renderização do QR Code
- **Tipo**: Visual / Funcional
- **Prioridade**: P1
- **Pré-condições**: Instância do WhatsApp no backend em estado desconectado (`aguardando_leitura`).
- **Passo a Passo**:
  1. Acessar `/whatsapp`.
  2. Verificar o card "Conectar WhatsApp".
  3. Observar a renderização do QR Code gerado dinamicamente pela lib `qrcode`.
- **Resultado Esperado**:
  - O QR Code surge nítido no centro do card.
  - O status indica: `"Aguardando leitura do QR Code"`.
  - Instruções de conexão passo a passo são exibidas (abrir WhatsApp no celular > Aparelhos conectados > Conectar um aparelho).
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-WPP-002: Atualização / Refresh Manual do QR Code
- **Tipo**: Funcional / Usabilidade
- **Prioridade**: P2
- **Passo a Passo**:
  1. Aguardar expiração natural do QR Code ou clicar no botão "Atualizar QR Code" (`RefreshCw`).
- **Resultado Esperado**:
  - Um novo código QR é gerado e renderizado sem necessidade de recarregar a página inteira.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-WPP-003: Transição Automática de Status após Leitura no Celular
- **Tipo**: Funcional / Polling Reativo
- **Prioridade**: P1
- **Passo a Passo**:
  1. Realizar a leitura do QR Code com o aplicativo WhatsApp no celular.
  2. Observar a tela sem tocar no computador.
- **Resultado Esperado**:
  - O polling de 5 segundos detecta a autenticação com sucesso.
  - O QR Code desaparece da tela.
  - O card passa a exibir o status `"Conectado"` com badge verde pulsante.
  - O número de telefone e nome do perfil conectado são exibidos.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-WPP-004: Envio de Mensagem de Teste para Destinatário Real
- **Tipo**: Funcional / Integração
- **Prioridade**: P1
- **Pré-condições**: WhatsApp conectado.
- **Passo a Passo**:
  1. Localizar o card "Testar Envio de Mensagem".
  2. Informar número no formato DDI + DDD + Telefone: `"5511999998888"`.
  3. Informar Mensagem: `"Olá! Teste de homologação de qualidade Nexa Solution."`.
  4. Clicar no botão "Enviar Mensagem de Teste".
- **Resultado Esperado**:
  - O botão exibe spinner de envio.
  - A mensagem é entregue no aparelho de destino.
  - Alerta verde de sucesso surge na tela: `"Mensagem enviada com sucesso!"`.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-WPP-005: Validação de Número de Telefone Incompleto ou Inválido
- **Tipo**: Validação / Negativo
- **Prioridade**: P2
- **Passo a Passo**:
  1. No campo de destinatário, digitar um número com apenas 4 dígitos: `"1234"`.
  2. Clicar em "Enviar".
- **Resultado Esperado**:
  - O envio é bloqueado com mensagem de validação: `"Informe um número de telefone válido com DDD."`.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-WPP-006: Desconexão Manual da Sessão (Desconectar Aparelho)
- **Tipo**: Funcional / Ciclo de Conexão
- **Prioridade**: P1
- **Passo a Passo**:
  1. Com o WhatsApp conectado, clicar no botão "Desconectar".
  2. Confirmar a desconexão no modal.
- **Resultado Esperado**:
  - A sessão é encerrada no backend.
  - A tela volta automaticamente para o estado inicial, gerando um novo QR Code para uma futura conexão.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-WPP-007: Alerta Visual Quando o Microsserviço de WhatsApp Está Fora do Ar (503)
- **Tipo**: Resiliência / Tratamento de Falha
- **Prioridade**: P1
- **Passo a Passo**:
  1. Simular a parada do container/serviço do WhatsApp.
  2. Acessar ou permanecer na tela de `/whatsapp`.
- **Resultado Esperado**:
  - A interface não congela nem quebra.
  - Um card de aviso em amarelo/vermelho alerta: `"Serviço de WhatsApp temporariamente indisponível. Verifique o servidor."`.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`

---

### TC-UI-WPP-008: Interrupção do Polling ao Navegar para Outra Rota (Memory Leak Guard)
- **Tipo**: Desempenho / Caixa Branca de Interface
- **Prioridade**: P2
- **Passo a Passo**:
  1. Estar na tela de WhatsApp com o DevTools aberto na aba Network.
  2. Observar as chamadas periódicas para `/api/whatsapp/status` a cada 5 segundos.
  3. Clicar no menu lateral e navegar para `/dashboard`.
- **Resultado Esperado**:
  - As requisições de polling de WhatsApp cessam imediatamente na aba Network. O temporizador é destruído no cleanup do componente.
- **Status**: `[ ] Aprovado  [ ] Reprovado  [ ] Bloqueado`
