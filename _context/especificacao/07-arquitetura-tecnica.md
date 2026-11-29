# 07 — Arquitetura técnica

Stack escolhida e como o projeto se organiza. Detalhe da árvore e das camadas:
`../project-structure/ESTRUTURA.md` e `../project-structure/FRONTEND.md`.

## Stack

| Camada | Tecnologia | Notas |
|---|---|---|
| Front-end web | HTML5 + CSS3 + **JavaScript vanilla** + **jQuery** | Sem frameworks (nada de React/Vue/Angular). |
| UI | **Bootstrap 5.3**, **Tabler Icons**, tema próprio (variáveis CSS) | Modais complexos com Bootstrap. |
| Notificações UI | **Sonner** (toasts) | Substitui o SweetAlert2 para avisos rápidos. SweetAlert2 e `<dialog>` como alternativas. |
| Tabelas | **DataTables** | Listagens com pesquisa/paginação. |
| Gráficos | **Chart.js 4** | KPIs e séries do dashboard. |
| Back-end | **Python + FastAPI + Uvicorn** | `.bat` para arrancar/parar sem linha de comando. |
| Acesso a dados | **SQLAlchemy Core (execute-only, `text()`)** | SQL escrito à mão nos *repositories*. |
| Base de dados | **MySQL / MariaDB** (via Laragon ou serviço) | Desenho no HeidiSQL e/ou SQLAlchemy. |
| Mobile (futuro) | **Flutter** | Consome os mesmos endpoints `/api/v1`. |

> **Só bibliotecas primitivas.** Sem frameworks de UI/JS.

## Porque é que o Uvicorn dispensa o Laragon

O FastAPI + Uvicorn servem o front estático **e** a API na mesma porta
(`http://localhost:8000/`), logo **não há CORS** em desenvolvimento. O Laragon fica
útil apenas para o **MySQL**. Alternativa: o Laragon (Apache) pode servir o front e o
FastAPI só a API — nesse caso há CORS a configurar.

## Camadas do back-end

```
api (HTTP)  →  services (regras de negócio + transações)  →  repositories (SQL)  →  config/database
```

- **SQL só nos repositories**, com `text()` e parâmetros ligados. Proibido `f-string`/`%`/`+` em SQL.
- Um domínio = 4 ficheiros: `router`, `service`, `repository`, `schema`.
- Respostas padronizadas: `{"success": true, "data": ...}` / `{"success": false, "error": {...}}`.
- Erros: domínio → handler único; `IntegrityError` → `409`.

## Front-end

- HTML estático + JS, servido pelo FastAPI (`StaticFiles`, montado **no fim**).
- `core/` (infra: `api.js`, `ui.js`) + `pages/` (um ficheiro JS por página).
- **Zero regras de negócio no JS** — o JS valida formato, mostra e pede; decide o servidor.
- Componentes HTML reutilizáveis carregados por JS (`data-componente`).
- Cores e tema em variáveis CSS (`--primary`, `--ink`, `--surface`, `--chart`…), modo
  claro/escuro por `data-theme` + `localStorage`.

## Convenções

| Tema | Regra |
|---|---|
| Nomes | `snake_case` em Python e na BD; tabelas em português. |
| Rotas | `/api/v1/<recurso>`; ações como sub-recurso (`/grupos/{id}/membros`). |
| Identificadores dinâmicos | `ORDER BY`/coluna só por **lista branca**. |
| Códigos HTTP | 200 · 201 · 400 regra · 401 · 403 · 404 · 409 duplicado · 500. |

## Desenvolvimento (scripts `.bat`)

Objetivo: correr/parar o servidor com um duplo-clique, sem linha de comandos.

- `arrancar.bat` → ativa o ambiente virtual e corre `uvicorn app.main:app --reload`.
- `parar.bat` → termina o processo do Uvicorn.
- `bd.bat` (opcional) → arranca o MySQL do Laragon.

> De momento o protótipo não tem back-end: os dados vivem em `localStorage` (`src/js/app/dados.js`).
> Quando o back-end existir, só esse ficheiro (e o `core/api.js`) mudam.

## Notificações push (técnico)

- **Push API + Service Workers** (nativas do browser, sem frameworks).
- Back-end guarda `notificacao` e as `preferencia_notificacao` e decide quando enviar.
- No Flutter, o equivalente são as notificações nativas (FCM, a avaliar).

## Segurança (princípios)

- Passwords com **bcrypt**; sessão/token em `core/security.py` + middleware.
- **Prepared statements** em 100% das queries.
- **Anti-IDOR**: condições de pertença dentro das queries.
- Transações compostas nos `services`; auditoria chamada pelos services.
