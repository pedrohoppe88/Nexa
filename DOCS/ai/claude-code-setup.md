# 💻 Guia de Configuração e Uso do Claude Code (CLI)

O **Claude Code** é um assistente de inteligência artificial oficial da Anthropic voltado para codificação diretamente através do terminal. Ele permite analisar repositórios, sugerir melhorias, escrever testes e rodar comandos no seu ambiente, utilizando a sua assinatura pessoal do **Claude Pro**.

---

## 🚀 Como Instalar

Certifique-se de ter o **Node.js** instalado na sua máquina host (recomendado v18+) e execute o comando abaixo no terminal para realizar a instalação global:

```powershell
npm install -g @anthropic-ai/claude-code
```

---

## 🔑 Autenticação com a Assinatura Claude Pro

O Claude Code permite conectar a sua assinatura paga mensal de **$20.00 USD** (Claude Pro/Max) em vez de cobrar por uso do Anthropic Console.

### Passo a Passo para Logar:
1. Abra o seu terminal de preferência (ex: PowerShell ou VSCode Terminal).
2. Execute o comando de inicialização:
   ```powershell
   claude
   ```
3. O CLI exibirá uma URL e um código temporário na tela, solicitando a abertura do navegador.
4. Acesse o link, faça login com os seus dados de conta do **Claude Pro** e clique em **Aprovar**.
5. O terminal será autenticado automaticamente e exibirá o prompt de chat interativo do Claude.

### ⚠️ Atenção com Variáveis de Ambiente (Evitar cobrança na API)
Se você tiver a variável de ambiente `ANTHROPIC_API_KEY` configurada no sistema (a chave de API paga do projeto), o Claude Code poderá priorizar essa chave e consumir créditos de uso.

Para garantir que ele use apenas a sua assinatura Claude Pro grátis/ilimitada no terminal, limpe a variável temporariamente da sua sessão do PowerShell antes de abrir o Claude:

```powershell
# Limpa a variável da API na sessão atual do PowerShell
Remove-Item Env:\ANTHROPIC_API_KEY
```

---

## 🛠️ Comandos de Controle no Terminal

Você pode executar comandos especiais ou interagir com o Claude de duas formas:

### 1. Perguntas rápidas diretamente no Terminal (One-liner):
Ideal para dúvidas simples sem precisar entrar no painel interativo:
```powershell
claude "como posso gerar um novo migration no Django?"
```

### 2. Comandos Especiais (Dentro do prompt do Claude):
Quando você roda `claude` sem argumentos, entra na interface de chat do agente. Digite os seguintes comandos iniciados por barra (`/`) para controlar a sessão:

* `/help` - Exibe a lista de comandos e atalhos disponíveis.
* `/logout` - Efetua o logout do usuário atual (útil para trocar de conta ou sair da API e ir para a assinatura Pro).
* `/clear` - Limpa o histórico de chat da sessão atual para economizar tokens de contexto.
* `/config` - Abre a página de configuração interativa de preferências do CLI.
* `/exit` ou `/quit` - Fecha o assistente e retorna ao prompt do sistema.

---

## 💡 Melhores Práticas para o Nexa-Agro

* **Uso de Contexto Focado**: Quando pedir ajuda para o Claude em arquivos específicos do projeto, use caminhos explícitos no prompt para ajudá-lo a encontrar a pasta correta (ex: `claude "revisa a lógica de estoque em services/core/nexa_backend/views.py"`).
* **Ignorar Pastas Grandes**: O Claude CLI lê e indexa a estrutura do projeto. Certifique-se de que arquivos pesados e dependências locais (como `node_modules/`, `.git/`, e ambientes virtuais `.venv/`) estejam listados no seu arquivo `.gitignore` do repositório para evitar lentidão e desperdício de tokens de indexação.
* **Mantenha o CLI atualizado**: Como a ferramenta é atualizada frequentemente pela Anthropic, execute o comando de atualização a cada algumas semanas:
  ```powershell
  npm install -g @anthropic-ai/claude-code@latest
  ```
