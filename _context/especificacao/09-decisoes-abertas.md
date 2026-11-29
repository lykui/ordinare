# 09 — Decisões abertas

Registo do que já está decidido e do que falta decidir. Formato simples (tipo ADR
lightweight). Estado: ✅ decidido · 🟡 em revisão · ❓ por decidir.

## Decidido ✅

| # | Decisão | Nota |
|---|---|---|
| D01 | Front-end em **JS vanilla + jQuery**, sem frameworks. | Só bibliotecas primitivas. |
| D02 | UI com **Bootstrap 5**, **Tabler Icons**, tema em variáveis CSS. | Modais complexos com Bootstrap. |
| D03 | **Sonner** para toasts; SweetAlert2/`<dialog>` como alternativas. | Substitui o SweetAlert2 para avisos. |
| D04 | **DataTables** para tabelas e **Chart.js** para gráficos. | |
| D05 | Back-end em **Python + FastAPI + Uvicorn**. | `.bat` para arrancar/parar. |
| D06 | **SQLAlchemy Core (execute-only)** — SQL à mão nos repositories. | Ver `ESTRUTURA.md`. |
| D07 | Base de dados **MySQL/MariaDB**. | HeidiSQL e/ou SQLAlchemy. |
| D08 | **Duas versões do modelo** de dados: simulada e completa. | Foco na simulada. |
| D09 | Foco inicial: **Conta Individual** + **Em conjunto**. | Empresa fica depois. |
| D10 | Plano mobile em **Flutter**, a consumir `/api/v1`. | Mais tarde. |
| D11 | O `@` do username é apresentação; na BD guarda-se só o texto. | |
| D12 | "Percentagens" no grupo passou a **"Valores fixos"** (€ ou %). | Pedido do Gustavo. |

## Por decidir ❓

| # | Questão | Impacto |
|---|---|---|
| Q01 | **Nome final** dos grupos ("Projeto Financeiro"? "Grupo"?). | UI + glossário + código. |
| Q02 | **Finalidade da Conta Empresarial** e se há vertente B2B. | Modelo de dados + modelo de negócio. |
| Q03 | **Registo** pede sempre o tipo de conta ou cria sempre conta individual? | Fluxo de registo + modelo. |
| Q04 | **Gamificação**: apostar? de que forma? | Âmbito + esforço. |
| Q05 | Papel e âmbito do **Administrador / backoffice**. | Tabelas + permissões + telas. |
| Q06 | Regra exata do **e-mail empresarial** (domínios aceites). | Validação no registo. |
| Q07 | **Periodicidade** dos gastos fixos (mensal/semanal/anual…). | Modelo + cálculos. |
| Q08 | **Convites** a membros: por link, e-mail ou @username? | Tabela `convite` + fluxo. |
| Q09 | **Multi-moeda** entra na versão simulada? | Modelo + UI. |
| Q10 | **Autenticação social** (Google/Facebook)? | Segurança + modelo. |

## Para investigar depois

- **Open Banking** — APIs de terceiros para ler movimentos e pedir transferências.
- **Zero-Based Budgeting** — encaixa no produto? como modelar?
- **Vista em calendário** (inspirada no Money Manager).
- **Integrações bancárias portuguesas** (futuro).

## Decisões técnicas menores (a confirmar no código)

- Estrutura de pastas final (`backend/` + `frontend/` irmãos, como em `ESTRUTURA.md`).
- Nome real dos ficheiros de tema (`ordinare-theme.css`, `ordinare-layout.css`).
- Se o Laragon serve o front ou só o MySQL.
