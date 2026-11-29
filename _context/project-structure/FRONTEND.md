# Arquitetura de front-end — variante **Python / FastAPI**

> Front-end agnóstico ao back-end: fala apenas com `/api/v1`.
> Stack: **HTML5 + CSS3 + JavaScript puro (vanilla) + jQuery**, **sem frameworks**, servido pelo próprio FastAPI (`StaticFiles`) e preparado para migrar para **Flutter**.

---

## 1. Princípios

1. **HTML estático + JavaScript**, servido pelo FastAPI: um único servidor, uma única porta, **sem CORS**.
2. **O front não gera HTML no servidor** (não há Jinja2 obrigatório): cada página é um `.html` que pede dados a `/api/v1/...`.
3. **Um ficheiro JS por página/componente** + um núcleo partilhado (`core/`) — simples de ler e de depurar.
4. **Zero regras de negócio no JS.** O JS valida formato, mostra e pede; decide é o servidor.
5. **Bibliotecas primitivas** (Bootstrap, jQuery, Sonner, DataTables, Chart.js) — **sem frameworks**; o mesmo front alimenta o web e, via `/api/v1`, o Flutter.

> 💡 **Vantagem estratégica:** como o front é 100% estático e só fala com `/api/v1/...`, ele é **agnóstico ao backend** (e ao Flutter). Se a arquitetura do back-end mudar, **o front não se toca**.

---

## 2. Árvore do front-end

```
Ordinare/frontend/                     # pasta irmã de backend/ — servida em http://localhost:8000/
├── index.html                         # landing pública
├── login.html  registo.html
├── app/                               # área autenticada (conta pessoal + grupos)
│   ├── dashboard.html  transacoes.html  orcamentos.html
│   ├── metas.html  grupos.html  grupo-detalhe.html
├── backoffice/                        # área do administrador
│   ├── dashboard.html  utilizadores.html  moderacao.html
├── componentes/                       # pedaços de HTML reutilizáveis (ver §4)
│   ├── navbar.html  sidebar.html  rodape.html
│   ├── cartaoTransacao.html  tabelaTransacoes.html  modalGrupo.html
├── assets/                            # imgs, favicon (otimizados), vídeos (se indispensáveis)
└── src/
    ├── css/
    │   ├── lib/     bootstrap.5.3.min.css (Bootswatch) · tabler-icons.min.css
    │   └── app/     ordinare-theme.css · ordinare-layout.css
    └── js/
        ├── lib/     jquery.3.7.1.min.js · sonner.min.js
        │            datatables.1.13.min.js · chart.4.4.umd.min.js
        ├── core/    api.js · ui.js (escapeHtml) · validacao.js · auth.js · layout.js
        └── pages/   index.js · login.js · registo.js · dashboard.js · transacoes.js
                     orcamentos.js · metas.js · grupos.js · backoffice.js
```

**Regra:** `componentes/` = HTML reutilizável (carregado em runtime); `core/` = infraestrutura do front; `pages/` = comportamento de cada ecrã.

---

## 3. Bibliotecas (todas locais, com versão no nome)

| Biblioteca | Versão | Para que serve no Ordinare |
|---|---|---|
| **Bootstrap** (+ tema Bootswatch) | 5.3.x | grid, componentes, `data-bs-theme` (dark mode) |
| **jQuery** | 3.7.1 | Ajax, DOM, integração com DataTables |
| **Sonner** | 1.x | avisos rápidos (toasts) e confirmações ligeiras |
| **DataTables** (+ Bootstrap 5) | 1.13+ | tabelas de transações, metas, membros |
| **Chart.js** | 4.x | gráficos do dashboard (meses, categorias, progresso) |
| **Tabler Icons** | 3.x | ícones (o protótipo atual já usa) |
| *(opcional)* **dayjs** | 1.11 | datas/horas no cliente |

Sem CDN: tudo local, funciona offline com o Laragon/`uvicorn`.

---

## 4. Componentes e layout (sem `includes` de servidor)

Como não há renderização no servidor a montar a página, há duas formas — recomendo a **A**:

### A) Componentes carregados por JS (recomendada para a app autenticada)
```html
<!-- app/transacoes.html -->
<body data-pagina="transacoes">
  <div data-componente="navbar"></div>
  <div class="container py-4">
      <h1 class="h3 mb-3">As minhas transações</h1>
      <div data-componente="tabelaTransacoes"></div>
  </div>
  <div data-componente="rodape"></div>

  <script src="../src/js/lib/jquery.3.7.1.min.js"></script>
  <script src="../src/js/core/ui.js"></script>
  <script src="../src/js/core/api.js"></script>
  <script src="../src/js/core/layout.js"></script>   <!-- carrega os data-componente -->
  <script src="../src/js/pages/transacoes.js"></script>
</body>
```
```javascript
// src/js/core/layout.js — injeta os componentes comuns
(function (APP) {
    'use strict';
    document.querySelectorAll('[data-componente]').forEach(async (alvo) => {
        const resp = await fetch(`/componentes/${alvo.dataset.componente}.html`);
        alvo.innerHTML = await resp.text();          // ficheiros nossos (não dados de utilizador)
        document.dispatchEvent(new CustomEvent('componente:carregado', { detail: alvo }));
    });
    APP.tokenCsrf = document.querySelector('meta[name="csrf-token"]')?.content || '';
})(window.APP = window.APP || {});
```

### B) Duplicar header/footer nas páginas **públicas** (index, login, registo)
Nas 3–4 páginas públicas (SEO e acessibilidade com JavaScript desativado), copiar `navbar`/`rodape` diretamente no HTML é mais seguro. É a única duplicação aceite — e fica documentada no `README.md`.

> **Alternativa:** o FastAPI suporta **Jinja2 Templates** (renderização no servidor). Usar só se a equipa preferir; o resto deste documento mantém-se.

---

## 5. JavaScript: `core/` + `pages/`

```javascript
// src/js/core/api.js — o único sítio que fala com o servidor
(function (APP) {
    'use strict';
    const BASE = '/api/v1';

    async function pedir(metodo, caminho, corpo) {
        const resposta = await fetch(BASE + caminho, {
            method: metodo,
            headers: { 'Content-Type': 'application/json',
                       'X-CSRF-Token': APP.tokenCsrf || '' },
            credentials: 'same-origin',
            body: corpo ? JSON.stringify(corpo) : undefined,
        });
        const dados = await resposta.json().catch(() => ({}));
        if (!resposta.ok || dados.success === false) {
            throw Object.assign(new Error('pedido'), { status: resposta.status, dados });
        }
        return dados.data;
    }

    APP.api = {
        get:  (c, q) => pedir('GET', c + (q ? '?' + new URLSearchParams(q) : '')),
        post: (c, b) => pedir('POST', c, b),
        put:  (c, b) => pedir('PUT', c, b),
        del:  (c)    => pedir('DELETE', c),
    };
})(window.APP = window.APP || {});
```

```javascript
// src/js/pages/transacoes.js — a página
(function (APP) {
    'use strict';
    const lista = document.getElementById('listaTransacoes');
    if (!lista) return;                                  // ← guarda de existência

    APP.api.get('/transacoes', { mes: new Date().toISOString().slice(0, 7) })
        .then(transacoes => {
            lista.innerHTML = transacoes.map(t => `
                <li class="list-group-item d-flex justify-content-between align-items-center">
                    <span>${APP.escapeHtml(t.descricao)} — ${APP.escapeHtml(APP.moeda(t.valor))}</span>
                    <button class="btn btn-danger" data-apagar="${t.id}">
                        Apagar
                    </button>
                </li>`).join('');
        })
        .catch(e => APP.erro(e.dados?.error?.message || 'Falha ao carregar as transações.'));

    lista.addEventListener('click', async (ev) => {
        const btn = ev.target.closest('[data-apagar]');
        if (!btn) return;
        if (!await APP.confirmar('Apagar esta transação?', 'Esta ação não pode ser anulada.')) return;
        await APP.api.del(`/transacoes/${btn.dataset.apagar}`);
        APP.ok('Transação apagada');
    });
})(window.APP = window.APP || {});
```

> O `core/ui.js` (`escapeHtml`, `ok`, `erro`, `confirmar`) é partilhado por todas as páginas; usar **Sonner** para os avisos.

---

## 6. Acessibilidade, tema e validação

**Acessibilidade:** letra base confortável · contraste AA · alvos ≥ 44 px · `:focus-visible` visível · `label` associado + `aria-describedby` no erro · estados com texto (não só cor) · tudo em português · `prefers-reduced-motion` respeitado · `alt` e `width`/`height` nas imagens.

**Tema:** `bootstrap.5.3.min.css` do **Bootswatch** + `src/css/app/ordinare-theme.css` com as variáveis da marca (roxo `#7C3AED`, azul de interação `#3B82F6`, texto `#1E1B2E`). O protótipo usa o atributo `data-theme` (`light`/`dark`) + `localStorage` (chave `ordinare-tema`), equivalente ao `data-bs-theme` do Bootstrap.

**Validação em 3 níveis:** HTML5 (`required`, `type`, `minlength`) → JS (`core/validacao.js`, mensagens junto ao campo) → **servidor** (Pydantic + regras no service; devolve `400` com `error.campos`, e o JS marca os campos) — só a última conta para a segurança.

---

## 7. Migração para Flutter e checklist

| Aqui (web) | No Flutter |
|---|---|
| `core/api.js` | `ApiService` com `dio` |
| `componentes/*.html` | *Widgets* (`Scaffold`, `Card`, `ListView`) |
| `ordinare-theme.css` | `ThemeData` (mesmas cores/tipografia) |
| DataTables | `ListView.builder` (paginação na API) |
| Chart.js | `fl_chart` |
| Sonner | `showDialog` / `fluttertoast` |

Como o front **só fala com `/api/v1`**, o Flutter reutiliza exatamente os mesmos endpoints.

**Checklist de qualidade:**
- [ ] Sem `style="..."` e sem `onclick="..."` no HTML
- [ ] Um ficheiro JS por página, com guarda de existência (`if (!elemento) return;`)
- [ ] Todo o dado vindo da API passa por `APP.escapeHtml()`
- [ ] `X-CSRF-Token` em todos os POST
- [ ] Erros com Sonner / Bootstrap (nunca `alert()`)
- [ ] Só o JS necessário por página (não carregar tudo em todas)
- [ ] Acessibilidade verificada (fonte, contraste, foco, `label`, PT)
- [ ] Nenhuma regra de negócio no JavaScript
