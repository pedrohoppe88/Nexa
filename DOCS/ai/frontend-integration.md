# 💻 Integração da Inteligência Artificial no Front-End

Este guia detalha os requisitos, regras de negócio e exemplos de implementação para que a equipe de Front-End crie e integre a interface de Chat com o serviço de Inteligência Artificial no painel do **Nexa-Agro**.

---

## 🗺️ Regra de Negócio: Seletor de Modelos de IA

A interface de chat deve permitir que o usuário selecione qual modelo de inteligência artificial ele deseja usar para responder às perguntas. 

### 🤖 Modelos Disponíveis

| Identificador do Modelo | Nome de Exibição | Custo / Tipo | Descrição |
| :--- | :--- | :--- | :--- |
| `local` *(Padrão)* | **Modelo Local (Offline)** | 🆓 Grátis | Utiliza pesquisa semântica vetorial diretamente no banco de dados local. Seguro, rápido e offline. |
| `groq` *(Padrão)* | **Groq (Llama 3.3)** | 🆓 Baixo Custo / Grátis | Utiliza a API do Groq com o modelo `llama-3.3-70b-versatile` e suporte a ferramentas de estoque e busca semântica em tempo real. |
| `claude` | **Claude (Anthropic)** | 💰 Pago *(Apresentação)* | Utiliza a API paga da Anthropic. No backend, está mapeado para o modelo **`claude-3-haiku-20240307`** (modelo extremamente rápido e de baixo custo para otimizar o orçamento de **$5.00 USD**). |

---

## ⚠️ Requisito Crítico: Modal de Confirmação do Claude

Como o orçamento da API do Claude é limitado a **$5.00 USD** e reservado exclusivamente para a **apresentação final**, é **obrigatório** que a troca para o modelo Claude passe por uma confirmação explícita do usuário.

> [!WARNING]
> O frontend **NUNCA** deve selecionar o modelo Claude como padrão e **NÃO** deve permitir a troca de modelo de forma silenciosa.

### Fluxo de Interação do Usuário:
1. O usuário abre a caixa de seleção de modelos (Dropdown ou botões de seleção).
2. O usuário clica na opção **"Claude (Anthropic)"**.
3. A troca de modelo é **bloqueada** temporariamente e uma caixa de diálogo (**Dialog / Modal**) de confirmação é exibida na tela.
4. **Mensagem do Modal**:
   > *"Você selecionou o modelo Claude (Anthropic). Este modelo utiliza créditos de API pagos e limitados ($5.00 USD) que estão reservados para a apresentação final. Deseja prosseguir?"*
5. Se o usuário clicar em **Confirmar**:
   - A seleção do modelo é alterada para `claude`.
6. Se o usuário clicar em **Cancelar / Fechar**:
   - O seletor reverte para o modelo ativo anteriormente (ex: `local` ou `groq`).

---

## 🛠️ Comunicação com a API

A chamada para o serviço de IA é efetuada enviando um payload JSON via método `POST`.

### Endpoint de Integração
* **Rota via Gateway (Recomendada)**: `http://localhost:8000/api/ai/chat` (ou `/api/ai/chat` no ambiente integrado, já que o Gateway Nginx faz o redirecionamento interno e resolve CORS na porta 8000).
* **Rota Direta de Desenvolvimento**: `http://localhost:8001/api/ai/chat` (comunicação direta com o microsserviço FastAPI).

### Corpo da Requisição (Payload JSON)

```json
{
  "message": "Qual é a quantidade de milho em estoque?",
  "phone": "5551999999999",
  "model": "claude"
}
```

* `message` (string): A pergunta digitada pelo usuário no chat.
* `phone` (string): O número de telefone do cliente (usado para contextualização do atendimento e buscas de estoque específicas).
* `model` (string): Identificador do modelo (`local`, `groq` ou `claude`). O padrão deve ser sempre `local` ou `groq`.

### Exemplo de Resposta (JSON)

```json
{
  "reply": "Atualmente, temos 150.000 sacos de milho em estoque (SKU: MILHO-001) com preço unitário de R$ 85,00. Gostaria de iniciar um pedido?"
}
```

---

## 📦 Exemplo de Implementação em React (TypeScript + Tailwind CSS)

Abaixo está um exemplo de código completo de um componente React para o seletor de modelos de IA, utilizando um Modal de confirmação estruturado com **Tailwind CSS** e ícones do **Lucide React**.

```tsx
import React, { useState } from 'react';
import { Bot, AlertTriangle, Cpu, Sparkles, Check } from 'lucide-react';

type AIModel = 'local' | 'groq' | 'claude';

export default function ModelSelector() {
  const [activeModel, setActiveModel] = useState<AIModel>('local');
  const [tempModel, setTempModel] = useState<AIModel | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const handleModelChange = (newModel: AIModel) => {
    if (newModel === 'claude') {
      // Abre o modal de confirmação antes de alterar o estado ativo
      setTempModel(newModel);
      setShowConfirmModal(true);
    } else {
      setActiveModel(newModel);
    }
  };

  const confirmClaudeSelection = () => {
    if (tempModel) {
      setActiveModel(tempModel);
      setTempModel(null);
    }
    setShowConfirmModal(false);
  };

  const cancelClaudeSelection = () => {
    setTempModel(null);
    setShowConfirmModal(false);
  };

  return (
    <div className="flex flex-col gap-4 p-4 bg-white rounded-2xl border border-slate-200 shadow-sm max-w-md">
      <div>
        <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
          <Cpu className="h-4 w-4 text-agro-600" />
          Modelo de IA Assistente
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">Selecione o cérebro que responderá ao chat</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {/* Opção Local */}
        <button
          type="button"
          onClick={() => handleModelChange('local')}
          className={`flex flex-col items-center gap-1.5 p-3.5 rounded-xl border text-xs font-medium transition ${
            activeModel === 'local'
              ? 'border-agro-600 bg-agro-50/50 text-agro-700'
              : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600'
          }`}
        >
          <Bot className="h-4 w-4" />
          <span>Local</span>
        </button>

        {/* Opção Groq */}
        <button
          type="button"
          onClick={() => handleModelChange('groq')}
          className={`flex flex-col items-center gap-1.5 p-3.5 rounded-xl border text-xs font-medium transition ${
            activeModel === 'groq'
              ? 'border-agro-600 bg-agro-50/50 text-agro-700'
              : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600'
          }`}
        >
          <Cpu className="h-4 w-4" />
          <span>Groq IA</span>
        </button>

        {/* Opção Claude */}
        <button
          type="button"
          onClick={() => handleModelChange('claude')}
          className={`flex flex-col items-center gap-1.5 p-3.5 rounded-xl border text-xs font-medium relative transition ${
            activeModel === 'claude'
              ? 'border-amber-600 bg-amber-50/40 text-amber-800'
              : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600'
          }`}
        >
          <Sparkles className="h-4 w-4" />
          <span>Claude</span>
          <span className="absolute -top-2 -right-1 px-1.5 py-0.5 text-[8px] font-bold bg-amber-500 text-white rounded-full">
            Pago
          </span>
        </button>
      </div>

      <p className="text-[11px] text-slate-400 italic">
        {activeModel === 'local' && "ℹ️ Usando busca semântica offline local de produtos."}
        {activeModel === 'groq' && "ℹ️ Usando Llama 3.3 via Groq (rápido e grátis)."}
        {activeModel === 'claude' && "⚠️ Usando Claude 3 Haiku (Consumindo créditos da API)."}
      </p>

      {/* MODAL DE CONFIRMAÇÃO DO CLAUDE */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 max-w-sm w-full flex flex-col gap-4">
            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-amber-100 text-amber-600 mx-auto">
              <AlertTriangle className="h-6 w-6" />
            </div>
            
            <div className="text-center">
              <h4 className="text-base font-bold text-slate-900">Uso de API Paga</h4>
              <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                Você selecionou o modelo <strong>Claude (Anthropic)</strong>. Este modelo consome créditos pagos e limitados da API ($5.00 USD) que estão reservados para a **apresentação final**.
              </p>
              <p className="text-xs text-amber-700 bg-amber-50 rounded-xl p-2.5 mt-3 border border-amber-100">
                Para testes de rotina, utilize preferencialmente o modelo <strong>Groq</strong> ou <strong>Local</strong>.
              </p>
            </div>

            <div className="flex gap-2.5 mt-2">
              <button
                type="button"
                onClick={cancelClaudeSelection}
                className="flex-1 px-4 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmClaudeSelection}
                className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition shadow-sm"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```
