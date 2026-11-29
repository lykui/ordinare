# Prompts para o Claude — pesquisa de mercado e modelo de dados

Prompts prontos a copiar/colar. Objetivo: (1) construir depressa o **mapa mental** do
mercado de finanças pessoais/partilhadas e (2) desenhar bem o **modelo relacional**.

## Como usar

- Copia o prompt tal como está (substitui os `[ ]`).
- Pede sempre a resposta **em português de Portugal**, curta e em **tabelas**.
- Guarda o resultado em `_context/especificacao/` (não em sítios dispersos).
- Confirma preços/condições na fonte oficial e regista a **data** das consultas.

---

## A) Mapa mental do mercado

### A1 — Panorama geral

> Age como analista de produto. Faz um **panorama do mercado de apps de finanças
> pessoais e de divisão de despesas** (2026), com foco no que é relevante para uma app
> que junta **orçamento pessoal + despesas partilhadas**.
> Organiza por segmentos (orçamento puro, divisão de despesas, híbridos, negócios).
> Para cada app: público, preço, ponto forte, limitação principal.
> Termina com um parágrafo sobre **tendências** e onde há espaço para um produto português.
> Resposta em PT-PT, em tabelas, máximo 1 página.

### A2 — Ficha de uma app

> Preenche uma **ficha** da app **`[YNAB / Splitwise / Spendee / Goodbudget / Money Manager
> (Realbyte) / Toshl / outra]`**: público-alvo; modelo de preço (grátis/pago, valores);
> orçamento; divisão de despesas; metas/objetivos; partilha (como funciona, limites);
> funcionar offline; multi-moeda; plataformas; integração bancária; principais elogios e críticas.
> Indica a **data** e a **fonte** de cada dado de preço. PT-PT, em tabela.

### A3 — Matriz comparativa

> Constrói uma **matriz comparativa** com uma linha por app e colunas:
> `Orçamento | Metas | Divisão de despesas | Partilha grátis? | Grupos com responsável |
> Offline | Multi-moeda | PT/EUR | Preço ano`. Marca ✅/🟡/❌ e acrescenta uma nota curta.
> Termina com "**Lacunas que o Ordinare pode preencher**" (3-5 pontos).
> PT-PT, só a tabela e as lacunas.

### A4 — Posicionamento

> Com base nestes dados, escreve um **posicionamento** para o Ordinare numa frase, seguido
> de 3 argumentos de diferenciação, cada um com a app a que se opõe. PT-PT, máximo 200 palavras.
> (Cola a seguir a matriz do A3.)

---

## B) Mapa mental do produto (conceitos)

### B1 — Glossário e relações

> A partir do texto que colo abaixo, identifica os **conceitos** do produto, define cada um
> numa linha e lista as **relações** entre eles (ex.: "Utilizador *tem muitos* Transações").
> Sinaliza ambiguidades e termos que precisam de decisão. PT-PT, em duas listas.
> [colar `_context/especificacao/01-visao-e-objetivos.md`]

### B2 — Casos de uso / user stories

> A partir das regras de negócio que colo abaixo, escreve **user stories** no formato
> "Como [ator], quero [ação], para [benefício]", agrupadas por módulo, e para cada uma um
> **critério de aceitação** curto. Marca as que são essenciais para a versão simulada. PT-PT.
> [colar `_context/especificacao/05-regras-de-negocio.md`]

---

## C) Modelo relacional

> Convenções do projeto: tabelas/colunas em português `snake_case`, PK `id`,
> FK `<tabela>_id`, dinheiro `DECIMAL(12,2)`, dados fictícios (versão simulada).

### C1 — Entidades e chaves

> A partir da especificação que colo abaixo, lista as **entidades** necessárias para a
> versão simulada. Para cada uma: nome (em português), uma descrição numa linha, a **chave
> primária** e as **chaves estrangeiras**. Marca o que é opcional/derivável.
> Termina com os pontos que precisam de decisão. PT-PT, em tabela.
> [colar `_context/especificacao/06-modelo-de-dados.md` + `02-ambito-e-funcionalidades.md`]

### C2 — Colunas e tipos

> Para cada entidade abaixo, propõe as **colunas** com tipo MySQL (INT, VARCHAR(n), DECIMAL(12,2),
> DATE, DATETIME, BOOLEAN, ENUM…), nulidade e uma descrição curta. Usa as convenções dadas.
> Não repitas o que já existe; assinala o que falta. PT-PT, uma tabela por entidade.
> [colar as entidades do C1]

### C3 — Relações e cardinalidade

> Escreve as **relações** entre as entidades abaixo no formato
> `A 1—N B (regra)`, incluindo M:N e as respetivas tabelas intermédias, chaves candidatas
> (UNIQUE) e regras de integridade (ex.: "meta tem exatamente um de utilizador_id ou grupo_id").
> PT-PT, em lista.
> [colar as entidades do C1]

### C4 — Revisão crítica

> Revê o modelo abaixo como um **DBA crítico**. Aponta: dependências que violam 3ª forma
> normal, risco de dados duplicados/inconsistentes, campos derivados (cache) e alternativas,
> índices que faltam, e nomes pouco claros. Para cada apontamento dá a **correção sugerida**.
> PT-PT, em tabela `Problema | Impacto | Correção`.
> [colar `_context/especificacao/06-modelo-de-dados.md`]

### C5 — SQL (DDL)

> Gera o **SQL `CREATE TABLE`** (MySQL 8) para as tabelas abaixo, com PK, FK, UNIQUE,
> `ON DELETE` adequado e índices nas FKs. Usa `ENGINE=InnoDB` e `utf8mb4`.
> Comenta cada tabela numa linha. Só SQL, sem explicações longas.
> [colar o modelo final, após C4]

### C6 — Consultas essenciais

> Escreve as **queries** (MySQL, com `:parametros` nomeados) para: (1) despesas do mês por
> categoria de um utilizador; (2) saldo de cada membro de um grupo e "quem paga a quem";
> (3) progresso de uma meta partilhada e contributo por membro; (4) membros de um grupo.
> Parâmetros ligados, nunca valores interpolados. PT-PT nos comentários, só SQL.

### C7 — Dados de demonstração (seed)

> Gera um `INSERT` de **dados fictícios** para demonstração: 2 utilizadores, 1 grupo
> "Casa" (dividir) com 3 membros, 1 meta partilhada com contribuições, ~15 transações
> variadas num mês e categorias predefinidas. Valores em euros, PT-PT. Só SQL.

### C8 — Campos derivados

> Indica que valores do modelo abaixo devem ser **calculados** (e não guardados) e quais
> vale a pena guardar como **cache** por desempenho. Para cada cache, diz quando recalcular.
> PT-PT, em tabela `Valor | Guardar? | Como manter`.
> [colar o modelo final]
