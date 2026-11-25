// ====================================
// DASHBOARD PESSOAL (dashboard.html)
// Tabs Single / Em conjunto, menu, cabeçalho, render e a vista "Dashboard" com os gráficos.
// As outras vistas estão em transacoes.js, orcamentos.js, objetivos.js,
// grupos-lista.js e grupos-membros.js.
// Precisa de: chart.js, utils.js, dados.js, grupos.js
// ====================================

'use strict';

var dashApp = document.getElementById('dash-app');

// Últimos 6 meses, a acabar no mês atual (ex.: Jun ... Nov)
var MESES = [];
for (var mi = 5; mi >= 0; mi--) {
    var md = new Date(hojeData().getFullYear(), hojeData().getMonth() - mi, 1);
    MESES.push(MESES_CURTOS[md.getMonth()].charAt(0).toUpperCase() + MESES_CURTOS[md.getMonth()].slice(1));
}
var MES_ATUAL = MESES_LONGOS[hojeData().getMonth()] + ' de ' + hojeData().getFullYear();
var PALETA = ['#7c3aed', '#3b82f6', '#a78bfa', '#60a5fa', '#c4b5fd', '#93c5fd'];

// Lido em iniciarDashboard(), depois de gravar um registo novo que venha no endereço
var dados = null;
var url = new URLSearchParams(window.location.search);

var estado = {
    // 'single' | 'conjunto'
    modo: url.get('tab') === 'conjunto' ? 'conjunto' : 'single',
    grupoId: +url.get('grupo') || null,
    vista: 'dash',
    aEditar: null,
    aCriarGrupo: false,
    filtro: { q: '', tipo: 'all' },
    chips: null,            // "Dividir entre" no formulário de despesa do grupo
    msgMembros: '', msgMembrosOk: false,
    confirmarApagar: false,  // segundo clique para apagar o grupo
    msgGrupo: '',            // mensagem do cartão "Grupo"
    avisoLista: '',          // mensagem na lista de grupos (ex.: depois de sair)
    msgCaixa: '', msgCaixaOk: false
};

var graficos = [];
var viewBox = document.getElementById('dash-view');


// ---------- Arranque ----------

function iniciarDashboard() {

    aplicarRegistoDoEndereco();          // dados.js
    dados = lerDados();

    // Vindo do registo com um grupo para criar (ver REGISTO: PASSO "QUERES CRIAR UM GRUPO?")
    if (url.get('novoGrupo')) {
        var novo = criarGrupo(dados, url.get('novoGrupo'), url.get('membros'), url.get('tipo'));
        if (novo.grupo) estado.grupoId = novo.grupo.id;
    }

    dashApp.addEventListener('click', function (e) {

        var T = e.target;

        // Cada ficheiro trata os seus botões (devolve true se o clique era dele)
        if (cliqueTabs(T)) return;
        if (cliqueListaGrupos(T)) return;     // grupos-lista.js
        if (cliqueMembros(T)) return;         // grupos-membros.js
        if (cliqueMenu(T)) return;
        if (cliqueTransacoes(T)) return;      // transacoes.js
        if (cliqueObjetivos(T)) return;       // objetivos.js

        // O tema.js já troca o tema (secção MODO CLARO / ESCURO);
        // aqui só redesenhamos os gráficos com as novas cores.
        if (T.closest('#theme-toggle')) {
            if (estado.vista === 'dash' && conta()) render();
            return;
        }
    });

    dashApp.addEventListener('change', function (e) {
        var T = e.target;
        mudancaTransacoes(T);                 // transacoes.js
        if (mudancaMembros(T)) return;        // grupos-membros.js
        mudancaOrcamentos(T);                 // orcamentos.js
    });

    dashApp.addEventListener('input', escreverTransacoes);     // transacoes.js
    dashApp.addEventListener('submit', submeterMembros);       // grupos-membros.js
    dashApp.addEventListener('keydown', teclaListaGrupos);     // grupos-lista.js

    document.addEventListener('pointerdown', function () { ponteiroEmBaixo = true; }, true);
    document.addEventListener('pointerup', function () {
        ponteiroEmBaixo = false;
        if (renderAdiado) {
            renderAdiado = false;
            window.setTimeout(renderMantendoFoco, 0);   // depois do clique
        }
    }, true);

    render();
}

if (dashApp && dashApp.getAttribute('data-dash') === 'pessoal') {
    document.addEventListener('DOMContentLoaded', iniciarDashboard);
}


// ---------- Conta aberta e totais ----------

function grupoAtual() {
    return dados.grupos.filter(function (g) { return g.id === estado.grupoId; })[0] || null;
}

// A "conta" que está a ser vista: pessoal, grupo aberto ou empresa
function conta() {
    if (estado.modo === 'conjunto') return grupoAtual();
    return dados.single;
}

function nomeConta() {
    var u = lerUtilizador();
    return conta().name;
}

// soMes: só as transações do mês atual (sem isso: desde sempre, para o saldo)
function totais(d, soMes) {
    var i = 0, e = 0;
    (d || conta()).tx.forEach(function (t) {
        if (soMes && !eDesteMes(t.data)) return;
        if (t.type === 'income') i += t.amount; else e += t.amount;
    });
    return { i: i, e: e };
}

function porCategoria() {
    var o = {};
    conta().tx.forEach(function (t) {
        if (t.type === 'expense' && eDesteMes(t.data)) o[t.cat] = (o[t.cat] || 0) + t.amount;
    });
    return o;
}

// Rendimentos e despesas de cada um dos últimos 6 meses (o último é o mês atual)
function ultimos6Meses(d) {
    var h = hojeData(), inc = [0, 0, 0, 0, 0, 0], exp = [0, 0, 0, 0, 0, 0];
    d.tx.forEach(function (t) {
        var td = textoParaData(t.data);
        var k = 5 - ((h.getFullYear() - td.getFullYear()) * 12 + h.getMonth() - td.getMonth());
        if (k < 0 || k > 5) return;
        if (t.type === 'income') inc[k] += t.amount; else exp[k] += t.amount;
    });
    return { inc: inc, exp: exp };
}

function maisRecente(a, b) {
    return a.data < b.data ? 1 : a.data > b.data ? -1 : b.id - a.id;
}

function barra(p, cor) {
    return '<div class="dash-track"><div class="dash-bar" style="width:' + Math.min(p, 100) +
        '%;background:' + cor + '"></div></div>';
}


// ---------- Gráficos (Chart.js) ----------

function destruirGraficos() {
    graficos.forEach(function (c) { c.destroy(); });
    graficos = [];
}

function criarGraficos(inc, exp, cats) {

    destruirGraficos();

    if (!window.Chart) return;

    var cs = getComputedStyle(document.documentElement);
    var cor = function (n) { return cs.getPropertyValue(n).trim(); };

    Chart.defaults.color = cor('--ink-muted');
    Chart.defaults.font.size = 11;
    Chart.defaults.animation =
        matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 600 };

    graficos.push(new Chart(document.getElementById('dash-chart-meses'), {
        type: 'bar',
        data: {
            labels: MESES,
            datasets: [
                { label: 'Rendimentos', data: inc, backgroundColor: cor('--chart'), borderRadius: 4, maxBarThickness: 20 },
                { label: 'Despesas', data: exp, backgroundColor: cor('--chart-2'), borderRadius: 4, maxBarThickness: 20 }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + fmt(c.parsed.y); } } }
            },
            scales: {
                x: { grid: { display: false }, border: { color: cor('--border') } },
                y: {
                    grid: { color: cor('--border') },
                    border: { display: false },
                    beginAtZero: true,
                    suggestedMax: 100,
                    ticks: { precision: 0, callback: function (v) { return v >= 1000 ? (v / 1000) + 'k' : v; } }
                }
            }
        }
    }));

    var nomes = Object.keys(cats);
    if (!nomes.length) return;

    graficos.push(new Chart(document.getElementById('dash-chart-cats'), {
        type: 'doughnut',
        data: {
            labels: nomes,
            datasets: [{
                data: nomes.map(function (k) { return cats[k]; }),
                backgroundColor: PALETA,
                borderColor: cor('--surface'),
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '66%',
            plugins: {
                legend: { display: false },
                tooltip: { callbacks: { label: function (c) { return c.label + ': ' + fmt(c.parsed); } } }
            }
        }
    }));
}


// ---------- Vista: Dashboard ----------

function vistaDashboard() {

    var d = conta(), s = totais(d, true), bc = porCategoria();
    var tudo = totais(d);
    var saldo = d.open + tudo.i - tudo.e;
    var taxa = s.i > 0 ? Math.round((s.i - s.e) / s.i * 100) : 0;

    var top = Object.keys(bc)
        .sort(function (a, b) { return bc[b] - bc[a]; })
        .slice(0, 6);

    var legenda = top.map(function (k, i) {
        return '<div class="dash-legend-row"><span class="dash-dot" style="background:' + PALETA[i] + '"></span>' +
            '<span>' + esc(k) + '</span><span class="dash-muted">' + pct(bc[k], s.e) + '%</span></div>';
    }).join('');

    var objetivos = d.goals.slice(0, 2).map(function (g) {
        var p = pct(g.saved, g.target);
        return '<div class="dash-progress"><div class="dash-progress-head"><span>' + esc(g.name) + '</span>' +
            '<span class="dash-muted">' + p + '%</span></div>' + barra(p, 'var(--chart)') + '</div>';
    }).join('');

    var recentes = d.tx.slice()
        .sort(maisRecente)
        .slice(0, 4)
        .map(function (t) { return linhaTransacao(t, false); })
        .join('');

    viewBox.innerHTML =
        '<div class="dash-view">' +
        '<div class="dash-grid dash-grid-4">' +
            '<div class="dash-card dash-kpi-primary"><p class="dash-muted">Saldo atual</p><p class="dash-kpi-value">' + fmt(saldo) + '</p></div>' +
            '<div class="dash-card"><p class="dash-muted dash-kpi-label"><i class="ti ti-arrow-down-left is-income" aria-hidden="true"></i> Rendimentos</p><p class="dash-kpi-value">' + fmt(s.i) + '</p></div>' +
            '<div class="dash-card"><p class="dash-muted dash-kpi-label"><i class="ti ti-arrow-up-right is-expense" aria-hidden="true"></i> Despesas</p><p class="dash-kpi-value">' + fmt(s.e) + '</p></div>' +
            '<div class="dash-card"><p class="dash-muted dash-kpi-label"><i class="ti ti-percentage is-accent" aria-hidden="true"></i> ' + 'Taxa de poupança' + '</p><p class="dash-kpi-value">' + taxa + '%</p></div>' +
        '</div>' +

        '<div class="dash-grid dash-grid-charts">' +
            '<div class="dash-card">' +
                '<div class="dash-card-head"><p class="dash-card-title">Últimos 6 meses</p>' +
                    '<div class="dash-legend dash-legend-inline">' +
                        '<span class="dash-legend-row"><span class="dash-dot" style="background:var(--chart)"></span>Rendimentos</span>' +
                        '<span class="dash-legend-row"><span class="dash-dot" style="background:var(--chart-2)"></span>Despesas</span>' +
                    '</div>' +
                '</div>' +
                '<div class="dash-chart"><canvas id="dash-chart-meses" role="img" aria-label="Gráfico de barras de rendimentos e despesas dos últimos seis meses"></canvas></div>' +
            '</div>' +
            '<div class="dash-card"><p class="dash-card-title">Despesas por categoria</p>' +
                (top.length
                    ? '<div class="dash-chart dash-chart-donut"><canvas id="dash-chart-cats" role="img" aria-label="Gráfico circular das despesas por categoria"></canvas></div><div class="dash-legend">' + legenda + '</div>'
                    : '<p class="dash-muted">Sem despesas neste mês.</p>') +
            '</div>' +
        '</div>' +

        '<div class="dash-grid">' +
            '<div class="dash-card dash-card-list"><p class="dash-card-title">Últimas transações</p>' +
                (recentes || '<p class="dash-muted" style="padding-bottom:10px">Ainda não há transações.</p>') + '</div>' +
            '<div class="dash-card"><p class="dash-card-title">Objetivos</p>' +
                (objetivos || '<p class="dash-muted" style="margin-bottom:10px">Ainda não há objetivos.</p>') +
                '<button type="button" class="dash-btn dash-btn-soft" data-view="goals">Ver objetivos</button>' +
            '</div>' +
        '</div>' +
        '</div>';

    var cats = {};
    top.forEach(function (k) { cats[k] = bc[k]; });

    var serie = ultimos6Meses(d);
    criarGraficos(serie.inc, serie.exp, cats);
}


// ---------- Render ----------

function render() {

    var naLista = estado.modo === 'conjunto' && !grupoAtual();

    if (naLista) estado.grupoId = null;

    var g = grupoAtual();
    var extra = estado.modo === 'conjunto'
        ? (g && g.tipo === 'caixa' ? ['Membros e caixa', 'ti-pig-money', 'Membros e caixa'] : ['Membros e acertos', 'ti-users', 'Membros e acertos'])
        : null;

    if (estado.vista === 'special' && !extra) estado.vista = 'dash';

    // Menu lateral (na lista de grupos ainda não há nenhuma conta aberta)
    var itens = naLista ? [] : [
        ['dash', 'Dashboard', 'ti-layout-dashboard'],
        ['tx', 'Transações', 'ti-arrows-exchange'],
        ['bud', 'Orçamentos', 'ti-wallet'],
        ['goals', 'Objetivos', 'ti-target']
    ];

    if (extra && !naLista) itens.push(['special', extra[0], extra[1]]);

    document.getElementById('dash-nav').innerHTML = naLista
        ? '<span class="dash-nav-item is-active"><i class="ti ti-users-group" aria-hidden="true"></i><span class="dash-nav-label">Os meus grupos</span></span>'
        : itens.map(function (i) {
            return '<button type="button" class="dash-nav-item' + (i[0] === estado.vista ? ' is-active' : '') + '" data-view="' + i[0] + '" aria-label="' + i[1] + '">' +
                '<i class="ti ' + i[2] + '" aria-hidden="true"></i><span class="dash-nav-label">' + i[1] + '</span></button>';
        }).join('');

    // Cabeçalho
    var titulos = {
        dash: 'Dashboard',
        tx: 'Transações',
        bud: 'Orçamentos',
        goals: 'Objetivos',
        special: extra ? extra[2] : ''
    };

    document.getElementById('dash-title').textContent = naLista ? 'Os meus grupos' : titulos[estado.vista];

    document.getElementById('dash-sub').textContent = naLista
        ? (dados.grupos.length
            ? dados.grupos.length + (dados.grupos.length === 1 ? ' grupo' : ' grupos') + ' · escolhe um para ver os detalhes'
            : 'Finanças em conjunto')
        : nomeConta() + (estado.modo === 'conjunto' ? ' · ' + TIPOS_GRUPO[g.tipo] : '') + ' · ' + MES_ATUAL;

    var voltar = document.getElementById('dash-back');
    if (voltar) voltar.hidden = !(estado.modo === 'conjunto' && !naLista);

    document.querySelectorAll('[data-modo]').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-modo') === estado.modo);
    });

    // Mantém a tab e o grupo no endereço, para sobreviver a um refresh
    var q = estado.modo === 'conjunto'
        ? '?tab=conjunto' + (estado.grupoId ? '&grupo=' + estado.grupoId : '')
        : window.location.pathname.split('/').pop();
    try { history.replaceState(null, '', q); } catch (err) { /* file:// em alguns browsers */ }

    if (naLista || estado.vista !== 'dash') destruirGraficos();

    if (naLista) {
        vistaGrupos();
    } else {
        ({
            dash: vistaDashboard,
            tx: vistaTransacoes,
            bud: vistaOrcamentos,
            goals: vistaObjetivos,
            special: vistaMembros
        })[estado.vista]();
    }

    // Mensagens que só aparecem uma vez
    estado.msgGrupo = '';
    estado.avisoLista = '';

    guardarDados(dados);
}


// ---------- Tabs e menu ----------

function cliqueTabs(T) {

    var modo = T.closest('[data-modo]');

    if (modo) {
        estado.modo = modo.getAttribute('data-modo');
        estado.grupoId = null;
        estado.vista = 'dash';
        estado.aEditar = null;
        estado.aCriarGrupo = false;
        estado.filtro = { q: '', tipo: 'all' };
        render();
        return true;
    }

    if (T.closest('#dash-back')) {
        estado.grupoId = null;
        render();
        return true;
    }

    return false;
}

function cliqueMenu(T) {

    var nav = T.closest('[data-view]');

    if (nav) {
        estado.vista = nav.getAttribute('data-view');
        estado.aEditar = null;
        render();
        return true;
    }

    return false;
}


// ---------- Redesenhar sem perder o clique nem o foco ----------

// Um campo que muda ao perder o foco (ex.: escrever a quota e clicar logo noutro botão)
// não pode redesenhar a vista a meio do clique, senão o clique perde-se.
var ponteiroEmBaixo = false, renderAdiado = false;

// Redesenha e devolve o foco (e o cursor) ao campo onde a pessoa estava a escrever
function renderMantendoFoco() {

    var ativo = document.activeElement, alvo = null, cursor = null, fim = null;

    if (ativo && dashApp.contains(ativo)) {
        ['data-pct', 'data-fixo', 'data-unid', 'data-limit', 'data-quota', 'data-regra', 'data-view'].some(function (attr) {
            if (ativo.hasAttribute(attr)) {
                alvo = '[' + attr + '="' + ativo.getAttribute(attr).replace(/"/g, '\\"') + '"]';
                return true;
            }
            return false;
        });
        if (!alvo && ativo.id) alvo = '#' + ativo.id;
        if (ativo.tagName === 'INPUT') {
            try { cursor = ativo.selectionStart; fim = ativo.selectionEnd; } catch (err) { cursor = null; }
        }
    }

    render();

    var novo = alvo && dashApp.querySelector(alvo);
    if (novo) {
        novo.focus();
        if (cursor != null) {
            try { novo.setSelectionRange(cursor, fim); } catch (err) { /* tipo de campo sem cursor */ }
        }
    }
}

function renderDepoisDoClique() {
    if (ponteiroEmBaixo) renderAdiado = true;
    else window.setTimeout(renderMantendoFoco, 0);   // depois de o foco passar ao campo seguinte
}
