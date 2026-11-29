# 02 — Âmbito e funcionalidades

## Âmbito da versão simulada (MVP)

A versão simulada serve para mostrar o produto a funcionar, **sem ligações bancárias nem
pagamentos reais**. Os dados são introduzidos à mão (ou por um seed). O foco são as duas
primeiras peças: **Conta Individual** e **Em conjunto**.

**Dentro do âmbito:**
- Registo e login (conta pessoal).
- Conta individual: transações, categorias, orçamentos, objetivos.
- Grupos: criar, membros, dividir despesas / caixa comum, acertos.
- Metas individuais e partilhadas, com contribuições.
- Dashboard com KPIs e gráficos.
- Notificações (modelo de dados e preferências; push mais tarde).

**Fora do âmbito (por agora):**
- Conta Empresarial (modelo e finalidade por definir).
- Open Banking / ligação a bancos reais.
- Multi-moeda.
- Backoffice de administração (ideia em aberto).
- Pagamentos/transferências reais.

## Legenda de estado

- ✅ **feito** (existe no protótipo atual)
- 🟡 **em curso / parcial**
- ❓ **planeado**

---

## Módulos

### 1. Autenticação e conta ✅
- Registo com escolha de tipo de conta: **Pessoal** ou **Empresarial**.
  - Empresarial exige e-mail empresarial (não aceita Gmail/Hotmail, etc.). ❓ a validar a sério.
- Login por **@username** ou e-mail + palavra-passe.
- Ligar/desligar tema claro/escuro; preferência guardada.
- ❓ Autenticação social (Google/Facebook) — investigar.
- ❓ Recuperação de palavra-passe.

### 2. Conta pessoal (Single) ✅
- Nome da conta, saldo de abertura.
- **Transações** (rendimento/despesa), com valor, data, descrição e categoria.
- Distinção **gasto fixo vs variável** (e periodicidade nos fixos). ❓ a formalizar.
- **Categorias** predefinidas + personalizáveis a partir de "Outros". ✅ (por fazer: criar categoria a partir de "Outros" na página Transações)
- **Orçamentos** por categoria. 🟡
- **Objetivos** (metas) pessoais com valor-alvo e valor acumulado. ✅

### 3. Em conjunto (Grupo) ✅
- Dois tipos:
  - **Dividir despesas** — cada um paga e o Ordinare calcula quem deve a quem
    (colegas de casa, viagens).
  - **Caixa comum** — cada um mete uma quota e as despesas saem da caixa (casais, famílias).
- **Membros** com papéis; **responsável** que cria e gere.
- **Regra de divisão**: partes iguais ou **valores fixos** (cada membro em € ou %).
  > ✅ A antiga opção "Percentagens" foi substituída por "Valores fixos" com escolha € / %.
- **Acertos**: saldo por membro e "quem paga a quem".
- Quotas da caixa comum (iguais ou proporcionais). 🟡
- Sair do grupo com regras de bloqueio (ver `05-regras-de-negocio.md`).
- ❓ Convites formais por link/pendente (hoje os membros são adicionados por nome).

### 4. Metas / Objetivos ✅
- Pessoais ou partilhadas (de um grupo).
- Valor-alvo, prazo e valor acumulado.
- **Contribuições**: quem contribuiu, quanto e quando (nas partilhadas).
- Mostra "quanto ainda posso gastar" face às metas.

### 5. Empresa (Empresarial) 🟡
- Uma conta de empresa pode ter **várias empresas**.
- Movimentos com entrada/saída, base sem IVA e taxa de IVA, sequência de faturas.
- ❓ Finalidade e regras por definir; fora do modelo da versão simulada.

### 6. Notificações ❓
- Modelo de dados (notificação + preferências) e tipos (ver `06-modelo-de-dados.md` e
  `07-arquitetura-tecnica.md`).
- Push via APIs nativas do browser (Push API + Service Workers) — sem frameworks.

### 7. Backoffice / Administração ❓
- Dashboard de admin (ideia por desenvolver). Escopo mínimo a definir.

---

## Roadmap proposto

| Fase | Foco |
|---|---|
| **0. Fundação** | Refinar especificação, modelo de dados, decidir back-end e BD. |
| **1. Núcleo pessoal** | Autenticação real, transações, categorias, orçamentos, objetivos, dashboard. |
| **2. Em conjunto** | Grupos, membros, divisão, acertos, metas partilhadas, contribuições. |
| **3. Notificações** | Modelo e preferências; depois push. |
| **4. Polimento** | Acessibilidade, tema, gamificação (❓), testes, dados de demonstração. |
| **5. Mobile** | App Flutter a consumir os mesmos endpoints `/api/v1`. |

## Backlog de ideias (não comprometidas)

- Gamificação: sequências de dias, conquistas, celebrações de metas.
- Vista em calendário (inspirada no Money Manager).
- Zero-Based Budgeting (dar função a cada euro antes do mês começar).
- Autenticação social.
- Open Banking (leitura de movimentos + pedidos de transferência).
- Multi-moeda.
