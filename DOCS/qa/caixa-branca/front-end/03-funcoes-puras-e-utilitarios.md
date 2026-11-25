# Casos de Teste de Caixa Branca: Funções Puras, Utilitários e Validadores

- **Arquivos Alvo**: 
  - [`src/pages/Products.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Products.tsx) (Utilitários de conversão, SKU, código de barras)
  - [`src/pages/Register.tsx`](file:///c:/Users/pedro/Nexa/front-end/src/pages/Register.tsx) (Motor de validação e entropia de senhas)
- **Tipo de Teste**: Caixa Branca Unitária (Partição de Equivalência, Análise de Valores Limite e Caminhos de Algoritmos)
- **Identificadores**: `TC-WB-FE-UTIL-031` a `TC-WB-FE-UTIL-050`

---

## 1. Mapeamento dos Algoritmos Internos

As funções utilitárias do front-end da Nexa contêm regras críticas de negócio e sanitização de dados antes do envio às APIs:

```
[Entrada de Texto Bruta do Usuário]
         │
         ├──► parseMoneyBRLToCents ──────► [Centavos Inteiros | null]
         ├──► parseQuantityBR ───────────► [Float 3 Casas Decimais | null]
         ├──► normalizeSku / isValidSku ─► [SKU Sanitizado / Booleano]
         ├──► normalizeBarcode ──────────► [Dígitos Numéricos / Booleano]
         └──► passwordChecks ────────────► [Matriz Booleana de 5 Critérios]
```

---

## 2. Especificação Detalhada dos Casos de Teste

### TC-WB-FE-UTIL-031: `parseMoneyBRLToCents` - Entradas Vazias ou Nulas
- **Alvo**: `parseMoneyBRLToCents(raw: string)`
- **Técnica**: Cobertura de Desvio `if (!txt) return 0`.
- **Entradas de Teste**: `''`, `'   '`, `null as any`, `undefined as any`.
- **Critério de Aceite / Asserção**:
  - Deve retornar exatamente `0`.

---

### TC-WB-FE-UTIL-032: `parseMoneyBRLToCents` - Formatações Válidas em Reais (BRL)
- **Alvo**: `parseMoneyBRLToCents(raw: string)`
- **Técnica**: Cobertura de Caminho Positivo com Conversão de Ponto Flutuante para Centavos.
- **Entradas e Retornos Esperados**:
  - `'10,00'` $\rightarrow$ `1000` centavos
  - `'R$ 1.250,50'` $\rightarrow$ `125050` centavos
  - `'0,05'` $\rightarrow$ `5` centavos
  - `'99.999.999,99'` $\rightarrow$ `9999999999` centavos
- **Critério de Aceite / Asserção**:
  - `Math.round(value * 100)` deve evitar erros clássicos de precisão IEEE-754 (ex.: $19.99 \times 100 = 1999$).

---

### TC-WB-FE-UTIL-033: `parseMoneyBRLToCents` - Caracteres Inválidos e Negativos
- **Alvo**: `parseMoneyBRLToCents(raw: string)`
- **Técnica**: Cobertura de Ramos de Erro `!normalized` e `value < 0`.
- **Entradas de Teste**: `'abc'`, `'--12,50'`, `'undefined'`, `'-50,00'`.
- **Critério de Aceite / Asserção**:
  - Deve retornar rigorosamente `null` para entradas inválidas ou que resultem em valores negativos.

---

### TC-WB-FE-UTIL-034: `formatMoneyBRLFromCents` - Formatação e Tolerância a Valores Não Finitos
- **Alvo**: `formatMoneyBRLFromCents(cents: number)`
- **Técnica**: Cobertura de Guarda Ternária `Number.isFinite(cents) ? cents : 0`.
- **Entradas e Retornos**:
  - `1000` $\rightarrow$ `'R$\xa010,00'` (espaço sem quebra padrão BRL)
  - `0` $\rightarrow$ `'R$\xa00,00'`
  - `NaN` $\rightarrow$ `'R$\xa00,00'`
  - `Infinity` $\rightarrow$ `'R$\xa00,00'`
- **Critério de Aceite / Asserção**:
  - Garante que a UI nunca quebre exibindo `NaN` ou `Infinity`.

---

### TC-WB-FE-UTIL-035: `parseQuantityBR` - Limite Superior Máximo (Overflow Guard)
- **Alvo**: `parseQuantityBR(raw: string)`
- **Técnica**: Análise de Valor Limite no ramo `if (value > 999_999_999) return null`.
- **Entradas de Teste**:
  - `'999.999.999'` (valor limite exato) $\rightarrow$ `999999999`
  - `'1.000.000.000'` (ultrapassa limite) $\rightarrow$ `null`
  - `'999.999.999,001'` $\rightarrow$ `null`
- **Critério de Aceite / Asserção**:
  - Retorno `null` para qualquer quantidade superior a $999.999.999$.

---

### TC-WB-FE-UTIL-036: `parseQuantityBR` - Precisão de 3 Casas Decimais (Agrícola/Granel)
- **Alvo**: `parseQuantityBR(raw: string)`
- **Técnica**: Cobertura de Arredondamento `Math.round(value * 1000) / 1000`.
- **Entradas e Retornos**:
  - `'1,234'` $\rightarrow$ `1.234`
  - `'1,2344'` $\rightarrow$ `1.234` (arredonda para baixo)
  - `'1,2346'` $\rightarrow$ `1.235` (arredonda para cima)
- **Critério de Aceite / Asserção**:
  - Preserva no máximo 3 casas decimais para pesagens e medidas (kg, g, l, m).

---

### TC-WB-FE-UTIL-037: `normalizeSku` - Trim, Uppercase e Substituição de Espaços
- **Alvo**: `normalizeSku(raw: string)`
- **Técnica**: Cobertura de Mutação de String.
- **Entradas e Retornos**:
  - `'  adubo  organico premium  '` $\rightarrow$ `'ADUBO-ORGANICO-PREMIUM'`
  - `'fert-npk-101010'` $\rightarrow$ `'FERT-NPK-101010'`
  - `''` $\rightarrow$ `''`
- **Critério de Aceite / Asserção**:
  - Toda cadeia de espaços consecutivos `\s+` é convertida em um hífen simples e colocada em caixa alta.

---

### TC-WB-FE-UTIL-038: `isValidSku` - Validação Regex e Casos Limite de Comprimento
- **Alvo**: `isValidSku(raw: string)`
- **Técnica**: Cobertura de Expressão Regular `/^[A-Za-z0-9._-]{1,60}$/`.
- **Entradas de Teste**:
  - `''` $\rightarrow$ `true` (campo opcional)
  - `'PROD_01-A.B'` $\rightarrow$ `true`
  - `'SKU COM ESPAÇO'` $\rightarrow$ `false`
  - `'PROD@#$'` $\rightarrow$ `false` (caracteres especiais proibidos)
  - String com 60 caracteres alfanuméricos válidos $\rightarrow$ `true`
  - String com 61 caracteres válidos $\rightarrow$ `false` (excede limite de 60)
- **Critério de Aceite / Asserção**:
  - Respeita rigorosamente a especificação do regex e tamanho máximo.

---

### TC-WB-FE-UTIL-039: `normalizeBarcode` - Remoção Estrita de Não Dígitos
- **Alvo**: `normalizeBarcode(raw: string)`
- **Técnica**: Cobertura de Expressão Regular `replace(/\D/g, '')`.
- **Entradas e Retornos**:
  - `'789.123.456-78'` $\rightarrow$ `'78912345678'`
  - `'  789 100 200 '` $\rightarrow$ `'789100200'`
  - `'SEM-CODIGO'` $\rightarrow$ `''`
- **Critério de Aceite / Asserção**:
  - Retorna exclusivamente a sequência de caracteres numéricos `0-9`.

---

### TC-WB-FE-UTIL-040: `isValidBarcode` - Comprimento Permitido (6 a 32 Dígitos)
- **Alvo**: `isValidBarcode(raw: string)`
- **Técnica**: Análise de Valores Limite de Comprimento de Dígitos.
- **Entradas de Teste**:
  - `''` $\rightarrow$ `true` (opcional)
  - `'12345'` (5 dígitos) $\rightarrow$ `false` (abaixo do mínimo de 6)
  - `'123456'` (6 dígitos) $\rightarrow$ `true` (mínimo permitido)
  - `'7891234567890'` (EAN-13, 13 dígitos) $\rightarrow$ `true`
  - 32 dígitos numéricos $\rightarrow$ `true` (máximo permitido)
  - 33 dígitos numéricos $\rightarrow$ `false` (acima do limite)
- **Critério de Aceite / Asserção**:
  - Valida com exatidão a faixa $[6, 32]$ dígitos normalizados.

---

### TC-WB-FE-UTIL-041: `passwordChecks` - Decomposição dos 5 Critérios Booleanos
- **Alvo**: `passwordChecks(pw: string)`
- **Técnica**: Cobertura de Todas as Condições Individuais do Objeto.
- **Estrutura Avaliada**:
  ```ts
  {
    length: pw.length >= 12,
    lower: /[a-z]/.test(pw),
    upper: /[A-Z]/.test(pw),
    number: /[0-9]/.test(pw),
    symbol: /[^A-Za-z0-9\s]/.test(pw),
  }
  ```
- **Entradas e Retornos**:
  - `'senha'` $\rightarrow$ `{ length: false, lower: true, upper: false, number: false, symbol: false }`
  - `'SENHA1234567'` $\rightarrow$ `{ length: true, lower: false, upper: true, number: true, symbol: false }`
  - `'Ab1!Ab1!Ab1!'` $\rightarrow$ `{ length: true, lower: true, upper: true, number: true, symbol: true }`
- **Critério de Aceite / Asserção**:
  - Cada propriedade booleana reflete exclusivamente a sua regra de validação.

---

### TC-WB-FE-UTIL-042: `strengthOf` - Pontuação Gradual de 0 a 5
- **Alvo**: `strengthOf(pw: string)`
- **Técnica**: Análise de Valor Cumulativo de Filtro Booleano.
- **Entradas e Resultados**:
  - `''` $\rightarrow$ `0`
  - `'a'` $\rightarrow$ `1` (apenas minúscula)
  - `'aA'` $\rightarrow$ `2` (minúscula + maiúscula)
  - `'aA1'` $\rightarrow$ `3` (minúscula + maiúscula + número)
  - `'aA1!'` $\rightarrow$ `4` (minúscula + maiúscula + número + símbolo)
  - `'aA1!12345678'` $\rightarrow$ `5` (todos os 5 critérios atendidos)
- **Critério de Aceite / Asserção**:
  - A pontuação varia estritamente no intervalo $[0, 5]$.

---

### TC-WB-FE-UTIL-043: `isStrongPassword` - Verificação de Satisfação Estrita (`every`)
- **Alvo**: `isStrongPassword(pw: string)`
- **Técnica**: Avaliação de Condição Múltipla com Operador `every(Boolean)`.
- **Entrada 1**: `'SenhaSemSimbolo123'` (18 caracteres, maiúscula, minúscula, número, mas sem símbolo).
  - Retorno: `false`.
- **Entrada 2**: `'SenhaSemNum!@#'` (15 caracteres, maiúscula, minúscula, símbolo, mas sem número).
  - Retorno: `false`.
- **Entrada 3**: `'Curta1!Aa'` (9 caracteres, contém todos os caracteres mas tem $< 12$).
  - Retorno: `false`.
- **Entrada 4**: `'NexaAgro@2026'` (13 caracteres, atende todos os 5 critérios).
  - Retorno: `true`.
- **Critério de Aceite / Asserção**:
  - Apenas retorna `true` quando absolutamente todos os 5 critérios forem satisfeitos.

---

### TC-WB-FE-UTIL-044: Mapeamento de `strengthLabel` e `strengthColor` por Índice
- **Alvo**: Constantes `strengthLabel` e `strengthColor` em `Register.tsx`
- **Técnica**: Acesso Indexado a Vetores Estáticos por Pontuação.
- **Entradas de Teste**: Índices `0, 1, 2, 3, 4, 5`.
- **Critério de Aceite / Asserção**:
  - Índice 0 $\rightarrow$ `'Muito fraca'`, `'bg-slate-200'`
  - Índice 1 $\rightarrow$ `'Fraca'`, `'bg-red-400'`
  - Índice 2 $\rightarrow$ `'Razoável'`, `'bg-amber-400'`
  - Índice 3 $\rightarrow$ `'Boa'`, `'bg-amber-400'`
  - Índice 4 $\rightarrow$ `'Forte'`, `'bg-lime-500'`
  - Índice 5 $\rightarrow$ `'Muito forte'`, `'bg-emerald-500'`

---

### TC-WB-FE-UTIL-045: `initialsFromName` - Extração de Iniciais para Avatar
- **Alvo**: `initialsFromName(name: string)`
- **Técnica**: Cobertura de Pipeline Funcional (`split -> filter -> map -> slice -> join -> toUpperCase`).
- **Entradas e Retornos**:
  - `'Pedro Oliveira'` $\rightarrow$ `'PO'`
  - `'Maria Silva Santos'` $\rightarrow$ `'MS'` (pega apenas as 2 primeiras)
  - `'   joao   '` $\rightarrow$ `'J'` (lida com múltiplos espaços)
  - `''` $\rightarrow$ `''`
- **Critério de Aceite / Asserção**:
  - Gera no máximo 2 caracteres em caixa alta sem quebrar em strings vazias ou espaços múltiplos.

---

### TC-WB-FE-UTIL-046 a TC-WB-FE-UTIL-050: Validação de Parâmetros de Filtro e Busca
- **Alvo**: Filtros e ordenações locais nos módulos de Produto e Vendas
- **Técnica**: Cobertura de Predicados em Arrays (`Array.prototype.filter`).
- **Cenários Cobertos**:
  - `TC-WB-FE-UTIL-046`: Busca textual insensível a maiúsculas/minúsculas e acentos em nomes de produtos.
  - `TC-WB-FE-UTIL-047`: Filtragem por status (`ativo`, `inativo`, `todos`).
  - `TC-WB-FE-UTIL-048`: Cálculo de margem de contribuição bruta: $\text{Preço} - \text{Custo}$.
  - `TC-WB-FE-UTIL-049`: Cálculo de margem percentual com proteção contra divisão por zero: quando custo ou preço for zero.
  - `TC-WB-FE-UTIL-050`: Ordenação de datas de movimentação nulas ou malformadas.
