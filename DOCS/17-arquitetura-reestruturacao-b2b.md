# Documento de Arquitetura e Reestruturação: Nexa Solutions

> **Evolução Estratégica**: Transição de um CRUD básico para uma **Plataforma B2B Completa de Gestão de Insumos, Expedição e Rastreabilidade Digital Ponta a Ponta**, aplicando princípios SOLID, Multi-Tenancy seguro e alta performance transacional.

---

## 1. Diagnóstico Arquitetural (As-Is vs. To-Be)

### Estado Atual (As-Is)
- **Lacuna Operacional**: O empresário/empresa fornecedora cadastra clientes e produtos de forma estática, mas não possui fluxo formal de requisição, despacho logístico, baixa atômica de estoque ou rastreamento de lote.
- **Passividade do Cliente**: O cliente cadastrado não possui acesso ao sistema para visualizar disponibilidade comercial ou solicitar insumos em tempo real, gerando gargalos operacionais em canais manuais (telefone/mensagens).
- **Ausência de Auditoria e Ledger**: Não existe histórico transacional imutável de movimentações (entradas, reservas e saídas por lote), dificultando auditorias contábeis e fiscais.

### Estado Alvo (To-Be)
- **Ciclo de Vida Orientado a Eventos**: Todo insumo transita por estados rastreáveis e auditáveis:
  $$\text{Entrada de Lote} \longrightarrow \text{Vitrine B2B} \longrightarrow \text{Requisição do Cliente} \longrightarrow \text{Aprovação \& Reserva} \longrightarrow \text{Conferência \& Despacho} \longrightarrow \text{Entrega \& Rastreio}$$
- **Ecossistema Multi-Perfil (Portal B2B)**: Separação clara entre o painel administrativo da Empresa Fornecedora (Tenant) e o portal de autoatendimento do Cliente Comprador.
- **Integração Omnichannel**: Notificações automáticas de status de pedido e envio de código de rastreio/QR Code via WhatsApp (aproveitando o microsserviço Baileys nativo da plataforma).

```mermaid
flowchart LR
    subgraph Portal_Cliente["Portal do Cliente (B2B)"]
        A[Visualiza Vitrine] --> B[Adiciona Itens ao Carrinho]
        B --> C[Envia Requisição de Insumos]
    end

    subgraph Backend_Nexa["Backend Nexa (Core & Ledger)"]
        C --> D{Aprovação & Reserva FEFO}
        D -->|Alocação Atômica| E[Ordem Aprovada & Lotes Reservados]
        E --> F[Conferência & Romaneio]
        F --> G[Despacho & Baixa Imutável]
    end

    subgraph Expedicao["Expedição & Rastreabilidade"]
        G --> H[Geração de Etiqueta QR Code]
        G --> I[Notificação WhatsApp / Rastreio Reverso]
    end
```

---

## 2. Novos Módulos e Fluxos Funcionais

### 2.1. Gestão de Lotes e Rastreabilidade de Insumos
- **Controle Granular por Lote**: Os produtos deixam de ser um saldo numérico genérico e passam a ser subdivididos em lotes físicos (`Lote_Insumo`), contendo código de lote único por tenant, data de fabricação/entrada, data de validade, fornecedor de origem, saldo livre (`qtd_disponivel`) e saldo em processo de faturamento (`qtd_reservada`).
- **Identificação Digital Reversa**: Geração automática de QR Code e código de barras único por lote e volume despachado. Em caso de auditoria de qualidade ou recall, é possível identificar em segundos todos os clientes que receberam determinado lote.

### 2.2. Autenticação Multi-Perfil e Onboarding de Clientes
- **Perfis de Acesso (RBAC Granular)**:
  - `ADMIN_EMPRESA`: Gestão total de catálogo, estoque, lotes, clientes, precificação, aprovação de ordens e relatórios executivos.
  - `OPERADOR_LOGISTICA`: Operações de separação (*picking*), conferência (*packing*), emissão de romaneio e registro de despacho.
  - `CLIENTE_COMPRADOR`: Acesso restrito e isolado ao catálogo liberado pelo fornecedor, criação de requisições, acompanhamento de ordens em andamento e histórico financeiro próprio.
- **Fluxo de Ativação de Credenciais (Segurança e Não-Repúdio)**:
  1. Ao cadastrar um cliente e habilitar seu acesso ao portal, o usuário é gerado com status `PENDENTE_ATIVACAO`.
  2. É emitido um **Token de Convite Temporário** (expiração de 24h a 48h) enviado via E-mail ou WhatsApp para que o próprio cliente defina sua senha com requisitos fortes de segurança.
  3. **Contingência**: Caso o empresário forneça uma senha provisória manual, o sistema aplica obrigatoriamente a flag `must_change_password = True`, forçando a troca de credencial no primeiro login antes de liberar a visualização do catálogo.

### 2.3. Portal do Cliente (Vitrine B2B e Área Dedicada)
- **Catálogo Comercial em Tempo Real**:
  - Exibe exclusivamente os produtos ativos e autorizados para o cliente.
  - Apresenta o saldo livre real somado dos lotes válidos sem expor custos de aquisição ou dados sensíveis internos.
- **Carrinho de Requisição**: Permite compor pedidos com múltiplos itens, **congelando o preço unitário** praticado no exato instante do fechamento da requisição.
- **Painel "Minha Conta / Histórico"**:
  - Consulta detalhada dos pedidos com linha do tempo de status.
  - Download de comprovantes de romaneio e etiquetas com código de rastreio.
  - Visualização dos lotes exatos recebidos em cada compra (essencial para rastreabilidade de aplicação na lavoura).
  - Botão de conveniência: **"Refazer Pedido"** (clona os itens para um novo carrinho).

### 2.4. Motor de Pedidos, Reserva e Despacho (Expedição)

```mermaid
stateDiagram-v2
    [*] --> Rascunho
    Rascunho --> Aguardando_Aprovacao: Envio da Requisição
    Aguardando_Aprovacao --> Aprovado_Reservado: Aprovação Comercial (Alocação FEFO)
    Aguardando_Aprovacao --> Cancelado: Recusado pelo Fornecedor
    Aprovado_Reservado --> Em_Conferencia: Início da Separação (Picking)
    Em_Conferencia --> Despachado: Finalização da Expedição (Packing + QR Code)
    Despachado --> Entregue: Confirmação de Entrega / Assinatura
    Em_Conferencia --> Cancelado: Cancelamento com Liberação de Reserva
```

- **Alocação FEFO (First Expired, First Out)**: Na aprovação da ordem de saída, o sistema prioriza automaticamente os lotes com prazo de validade mais próximo, evitando perdas por perecibilidade de defensivos e sementes.
- **Ledger Imutável (Kardex Digital Append-Only)**: Nenhuma quantidade em estoque é alterada via comando `UPDATE` direto no saldo sem auditoria. Toda entrada, reserva, cancelamento ou expedição gera um registro imutável na tabela `Movimentacao_Estoque`.

---

## 3. Modelo Entidade-Relacionamento (ERD)

```mermaid
erDiagram
    Empresa ||--o{ Usuario : "possui"
    Empresa ||--o{ Cliente : "possui"
    Empresa ||--o{ Produto : "cadastra"
    Empresa ||--o{ Ordem_Saida : "emite"
    
    Cliente ||--o{ Usuario : "acessa como"
    Cliente ||--o{ Ordem_Saida : "solicita"

    Produto ||--o{ Lote_Insumo : "subdividido em"
    
    Ordem_Saida ||--o{ Item_Ordem_Saida : "contem"
    Lote_Insumo ||--o{ Item_Ordem_Saida : "alocado em"
    
    Ordem_Saida ||--|| Despacho : "expedido via"
    
    Lote_Insumo ||--o{ Movimentacao_Estoque : "movimentado por"
    Ordem_Saida ||--o{ Movimentacao_Estoque : "origina"
```

### Especificação das Entidades e Campos Críticos

| Entidade | Responsabilidade | Relacionamentos e Campos Críticos |
|---|---|---|
| **Empresa (Tenant)** | Isolamento de dados da empresa fornecedora. | `id`, `razao_social`, `cnpj`, `ativo`, `created_at` |
| **Usuario** | Autenticação unificada e controle de perfil RBAC. | `id`, `empresa_id` (FK), `cliente_id` (FK nullable), `email`, `password_hash`, `perfil` (`ADMIN_EMPRESA`, `OPERADOR_LOGISTICA`, `CLIENTE_COMPRADOR`), `status_acesso`, `must_change_password` |
| **Cliente** | Destinatário dos insumos e comprador B2B. | `id`, `empresa_id` (FK), `razao_social`, `nome_fantasia`, `documento` (CPF/CNPJ), `dados_contato` (JSONB), `ativo` |
| **Produto** | Definição comercial e técnica do insumo. | `id`, `empresa_id` (FK), `sku`, `nome`, `preco_venda_cents`, `custo_cents`, `unidade`, `visivel_catalogo`, `ativo` |
| **Lote_Insumo** | Unidade física e rastreável de estoque. | `id`, `produto_id` (FK), `codigo_lote`, `data_fabricacao`, `data_validade`, `origem_fornecedor`, `qtd_disponivel`, `qtd_reservada` |
| **Ordem_Saida** | Requisição de compra ou ordem interna de despacho. | `id`, `empresa_id` (FK), `cliente_id` (FK), `origem` (`PORTAL` \| `INTERNO`), `status` (`RASCUNHO`, `AGUARDANDO_APROVACAO`, `APROVADO_RESERVADO`, `EM_CONFERENCIA`, `DESPACHADO`, `ENTREGUE`, `CANCELADO`), `valor_total_cents` |
| **Item_Ordem_Saida** | Itens e lotes específicos alocados no pedido. | `id`, `ordem_saida_id` (FK), `lote_insumo_id` (FK), `quantidade`, `preco_unitario_congelado_cents` |
| **Despacho** | Dados logísticos da expedição física. | `id`, `ordem_saida_id` (FK 1:1), `transportadora`, `codigo_rastreio`, `etiqueta_qr_code_url`, `data_saida`, `operador_id` (FK) |
| **Movimentacao_Estoque** | Ledger imutável (*Kardex*) append-only. | `id`, `lote_insumo_id` (FK), `ordem_saida_id` (FK nullable), `usuario_id` (FK), `tipo_operacao` (`ENTRADA`, `RESERVA`, `CANCELAMENTO_RESERVA`, `DESPACHO`, `AJUSTE_INVENTARIO`), `quantidade`, `timestamp` |

---

## 4. Padrões de Arquitetura (SOLID)

A arquitetura do backend segue a segregação estrita em camadas:
$$\text{Views / Endpoints} \longrightarrow \text{Services (Escrita)} \longrightarrow \text{Selectors (Leitura)} \longrightarrow \text{Models / DDL}$$

### [S] Single Responsibility Principle (Responsabilidade Única)
- **Models**: Contêm exclusivamente schemas, tipos e restrições de integridade (*constraints*).
- **Services**: Centralizam regras de negócio transacionais e orquestrações de escrita (`LoteEntradaService`, `AprovacaoRequisicaoService`, `DespachoOrdemService`, `ConviteClienteService`).
- **Selectors**: Centralizam consultas de leitura puras e relatórios otimizados (`CatalogoClienteSelector`, `RastreabilidadeLoteSelector`).

### [O] Open/Closed Principle (Aberto/Fechado)
- Padrão **Strategy** para emissão de identificadores físicos:
  - `EtiquetaStrategy` com implementações `QRCodeInternoStrategy`, `CodigoBarrasEANStrategy` e conectores futuros para etiquetas de transportadoras (ZPL/Correios).
  - Máquina de estados desacoplada: novos estados logísticos podem ser plugados sem reescrever o motor de transição de ordens.

### [L] Liskov Substitution Principle (Substituição de Liskov)
- Abstração `NotificadorAcessoInterface` e `NotificadorDespachoInterface`:
  - `NotificadorEmail`
  - `NotificadorWhatsApp` (utilizando o microserviço Baileys em execução)
  - `NotificadorLinkDireto` (retorna o link para cópia manual em tela)
  Qualquer implementação pode ser alternada sem alterar o serviço de domínio que emite a notificação.

### [I] Interface Segregation Principle (Segregação de Interfaces)
- DTOs / Serializers estritamente dedicados por perfil de acesso:
  - `ProdutoAdminDTO`: Expõe custo de aquisição, margens brutas, fornecedor de lote e histórico de compras.
  - `ProdutoVitrineClienteDTO`: Expõe unicamente nome, especificações agronômicas, preço de venda e indicador de disponibilidade em estoque.

### [D] Dependency Inversion Principle (Inversão de Dependência)
- Os serviços de domínio dependem de interfaces abstratas para tarefas secundárias (geração de PDF de romaneio, geração de imagem QR Code, disparo de mensagens), permitindo execução de testes unitários rápidos sem necessidade de I/O de rede ou arquivos pesados em disco.

---

## 5. Diretrizes de Desempenho e Concorrência

1. **Prevenção de Condição de Corrida (*Race Condition*)**:
   - Uso de bloqueio pessimista cirúrgico (`SELECT ... FOR UPDATE`) estritamente sobre as linhas dos lotes envolvidos durante a aprovação do pedido e o despacho, encapsulado em transações ACID (`transaction.atomic()`).
2. **Leitura $O(1)$ de Saldo com Auditoria Plena**:
   - Saldos (`qtd_disponivel` e `qtd_reservada`) permanecem materializados na tabela `Lote_Insumo` e são atualizados atomicamente na mesma transação que registra o evento no `Movimentacao_Estoque`.
3. **Indexação Estratégica no PostgreSQL**:
   - Índice composto `(empresa_id, visivel_catalogo, ativo)` em `Produto`.
   - Índice composto `(produto_id, data_validade, qtd_disponivel)` em `Lote_Insumo` para alocação FEFO instantânea sem *full table scan*.
   - Índices em `(codigo_lote)` e `(ordem_saida_id, timestamp)` em `Movimentacao_Estoque`.
4. **Eliminação de Queries N+1 e Paginação por Cursor**:
   - Consultas de ordens e movimentações utilizam junções pré-carregadas (`select_related` e `prefetch_related`).
   - Paginação baseada em cursor para listas extensas de movimentações de estoque e logs.
5. **Cache em Memória e Filas Assíncronas**:
   - Cache da vitrine de produtos por tenant, com invalidação automática orientada a eventos (ex.: alteração de preço ou ruptura de estoque).
   - Renderização pesada de PDFs de romaneio e imagens de QR Code executada de forma assíncrona.

---

## 6. Critérios de Aceite e Invariantes de QA

Estas regras constituem **invariantes de segurança e integridade**, devendo ser cobertas obrigatoriamente pelas suítes de testes automatizados (Unitários, API e Cypress E2E):

1. **Bloqueio de Estoque Negativo**: Qualquer tentativa de reservar ou despachar quantidade superior ao saldo livre disponível deve falhar com status `HTTP 422 Unprocessable Entity` e sofrer *rollback* completo da transação.
2. **Isolamento Multi-Tenant e Anti-IDOR**: Um cliente logado jamais pode visualizar, consultar ou requisitar ordens de outro cliente ou de outro tenant (validação obrigatória de `empresa_id` e `cliente_id` validados via claims do JWT).
3. **Imutabilidade Pós-Despacho**: Ordens no status `DESPACHADO` ou `ENTREGUE` são estritamente bloqueadas para edição ou exclusão. Correções exigem fluxo formal de estorno registrado no Ledger.
4. **Congelamento de Preço Histórico**: Reajustes futuros no preço de cadastro de um produto não afetam o `valor_total` nem o `preco_unitario_congelado` de ordens previamente submetidas.
5. **Rastreabilidade Reversa em Tempo Constante**: A partir de um `codigo_lote`, o sistema deve retornar em uma única query todos os clientes que receberam aquele insumo, ordens de saída, datas e responsáveis pelo despacho.

---

## 7. Roadmap de Implementação

| Fase | Escopo Principal | Entregáveis Técnicos |
|---|---|---|
| **Fase 1: Core de Estoque & Ledger** | Criação das tabelas `Lote_Insumo` e `Movimentacao_Estoque`. | Scripts DDL idempotentes, alocação atômica e testes unitários de concorrência. |
| **Fase 2: RBAC & Onboarding B2B** | Perfis de acesso (`ADMIN`, `OPERADOR`, `CLIENTE`). | Fluxo de convite com token temporário e flag `must_change_password`. |
| **Fase 3: Vitrine & Requisições** | Portal do Cliente com vitrine em tempo real e carrinho. | Congelamento de preços na requisição e motor de aprovação com reserva FEFO. |
| **Fase 4: Expedição & Rastreabilidade** | Fluxo de despacho físico e identificação digital. | Máquina de estados completa, etiquetas QR Code e timeline de rastreabilidade reversa. |
| **Fase 5: Automação E2E & Qualidade** | Suíte de testes automatizados em Cypress. | Cobertura ponta a ponta: requisição do cliente $\rightarrow$ despacho $\rightarrow$ validação de estoque e rastreio. |
