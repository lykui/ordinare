// ====================================
// DASHBOARD PESSOAL (dashboard.html)
// Tabs Single / Em conjunto, menu, cabeçalho, render e a vista "Dashboard" com os gráficos.
// As outras vistas estão em transacoes.js, orcamentos.js, objetivos.js,
// grupos-lista.js, grupos-membros.js e inbox.js.
// Precisa de: chart.js, sonner.js, utils.js, api.js, conta-menu.js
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

var TIPOS_GRUPO = {
    dividir: 'Dividir despesas',
    caixa: 'Caixa comum'
};

// Vem do servidor (ação "estado"); volta a ser pedido depois de cada alteração
var dados = null;
var url = new URLSearchParams(window.location.search);

var estado = {
    // 'single' | 'conjunto'
    modo: url.get('tab') === 'conjunto' ? 'conjunto' : 'single',
    grupoId: +url.get('grupo') || null,
    vista: url.get('vista') === 'inbox' ? 'inbox' : 'dash',
    aEditar: null,
    aCriarGrupo: false,
    filtro: { q: '', tipo: 'all' },
    chips: null,             // "Dividir entre" no formulário de despesa do grupo
    rascunhoModo: null,      // modo de divisão / quotas escolhido mas ainda não guardado
    confirmarApagar: false   // segundo clique para apagar o grupo
};

var graficos = [];
var viewBox = document.getElementById('dash-view');


// ---------- Arranque e servidor ----------

function carregar() {
    return api('estado').then(function (r) {
        dados = r;
        menuConta(document.getElementById('menu-conta'), r.utilizador, r.contadores);
        avisarSaldoBaixo();
    }).catch(function (e) {
        if (e.status === 401) window.location.replace('login.html');
        throw e;
    });
}

// Envia uma alteração, volta a ler o estado e redesenha. Devolve null se falhar.
var ocupado = false;

function executar(acao, corpo, mensagemOk) {
    if (ocupado) return Promise.resolve(null);      // evita o duplo clique
    ocupado = true;

    return api(acao, corpo).then(function (r) {
        return carregar().then(function () {
            render();
            if (mensagemOk) toast.success(mensagemOk);
            return r === null ? true : r;
        });
    }).catch(function (e) {
        toast.error(e.message);
        return null;
    }).finally(function () { ocupado = false; });
}

// Aviso de saldo quase a zero: só volta a aparecer quando o saldo muda
function avisarSaldoBaixo() {
    var a = dados.saldoBaixo;
    try {
        if (!a) { sessionStorage.removeItem('ordinare-saldo-avisado'); return; }
        var chave = dados.utilizador.id + ':' + a.saldo;
        if (sessionStorage.getItem('ordinare-saldo-avisado') === chave) return;
        sessionStorage.setItem('ordinare-saldo-avisado', chave);
    } catch (e) { if (!a) return; }
    toast.warning(a.mensagem);
}

function iniciarDashboard() {

    dashApp.addEventListener('click', function (e) {

        var T = e.target;
        if (!dados) return;

        // Cada ficheiro trata os seus botões (devolve true se o clique era dele)
        if (cliqueTabs(T)) return;
        if (cliqueInbox(T)) return;           // inbox.js
        if (cliqueListaGrupos(T)) return;     // grupos-lista.js
        if (cliqueMembros(T)) return;         // grupos-membros.js
        if (cliqueMenu(T)) return;
        if (cliqueTransacoes(T)) return;      // transacoes.js
        if (cliqueObjetivos(T)) return;       // objetivos.js

        // O tema.js já troca o tema; aqui só redesenhamos os gráficos com as novas cores
        if (T.closest('#theme-toggle') && estado.vista === 'dash' && conta()) render();
    });

    dashApp.addEventListener('change', function (e) {
        mudancaTransacoes(e.target);          // transacoes.js
        mudancaOrcamentos(e.target);          // orcamentos.js
    });

    dashApp.addEventListener('input', escreverTransacoes);     // transacoes.js
    dashApp.addEventListener('submit', function (e) {
        e.preventDefault();
        submeterFormulario(e.target);         // grupos-membros.js
    });

    carregar().then(render).catch(function (e) { if (e.status !== 401) toast.error(e.message); });

    // Convites novos aparecem sem ser preciso recarregar a página
    window.setInterval(function () {
        if (!dados) return;
        api('contadores').then(function (c) {
            if (c.convites === dados.contadores.convites && c.avisos === dados.contadores.avisos) return;
            if (c.convites > dados.contadores.convites) toast.info('Tens um convite novo na inbox.');
            dados.contadores = c;
            menuConta(document.getElementById('menu-conta'), dados.utilizador, c);
            desenharMenu();
            if (estado.vista === 'inbox') vistaInbox();
        }).catch(function () {});
    }, 20000);
}

if (dashApp) document.addEventListener('DOMContentLoaded', iniciarDashboard);


// ---------- Conta aberta e totais ----------

function grupoAtual() {
    return dados.grupos.filter(function (g) { return g.id === estado.grupoId; })[0] || null;
}

// A "conta" que está a ser vista: pessoal ou grupo aberto
function conta() {
    if (estado.modo === 'conjunto') return grupoAtual();
    return dados.single;
}

function grupoIdAtual() {
    return estado.modo === 'conjunto' ? estado.grupoId : 0;
}

function nomeMembro(g, id) {
    return g.pessoas[id] ? g.pessoas[id].nome : '?';
}

// Categorias de um tipo ('income' | 'expense')
function categoriasDe(tipo) {
    return dados.categorias.filter(function (c) { return c.tipo === tipo; });
}

// soMes: só as transações do mês atual
function totais(d, soMes) {
    var i = 0, e = 0;
    (d || conta()).tx.forEach(function (t) {
        if (soMes && !eDesteMes(t.data)) return;
        if (t.type === 'income') i += t.amount; else e += t.amount;
    });
    return { i: r2(i), e: r2(e) };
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
    var n = function (t) { return +String(t.id).replace(/\D/g, ''); };
    return a.data < b.data ? 1 : a.data > b.data ? -1 : n(b) - n(a);
}

function barra(p, cor) {
    return '<div class="dash-track"><div class="dash-bar" style="width:' + Math.max(0, Math.min(p, 100)) +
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

    // Num grupo de dividir não há "saldo da conta": mostra-se o que tenho a receber ou a pagar
    var dividir = d.tipo === 'dividir';
    var rotuloSaldo = dividir ? 'O teu saldo no grupo' : d.tipo === 'caixa' ? 'Saldo da caixa' : 'Saldo atual';
    var saldo = dividir ? d.pessoas[d.eu].saldo : d.balance;
    var taxa = s.i > 0 ? Math.round((s.i - s.e) / s.i * 100) + '%' : '—';

    var alerta = estado.modo === 'single' && dados.saldoBaixo
        ? '<div class="alerta-saldo" role="alert"><i class="ti ti-alert-triangle" aria-hidden="true"></i><span>' +
            '<strong>' + esc(dados.saldoBaixo.mensagem) + '</strong>' +
            '<small>Avisamos quando o saldo chega a ' + fmt(dados.saldoBaixo.limite) + '. Podes mudar este valor nas <a href="perfil.html">definições</a>.</small></span></div>'
        : '';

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
        '<div class="dash-view">' + alerta +
        '<div class="dash-grid dash-grid-4">' +
            '<div class="dash-card dash-kpi-primary"><p class="dash-muted">' + rotuloSaldo + '</p><p class="dash-kpi-value">' + fmt(saldo) + '</p></div>' +
            '<div class="dash-card"><p class="dash-muted dash-kpi-label"><i class="ti ti-arrow-down-left is-income" aria-hidden="true"></i> Rendimentos</p><p class="dash-kpi-value">' + fmt(s.i) + '</p></div>' +
            '<div class="dash-card"><p class="dash-muted dash-kpi-label"><i class="ti ti-arrow-up-right is-expense" aria-hidden="true"></i> Despesas</p><p class="dash-kpi-value">' + fmt(s.e) + '</p></div>' +
            '<div class="dash-card"><p class="dash-muted dash-kpi-label"><i class="ti ti-percentage is-accent" aria-hidden="true"></i> ' + 'Taxa de poupança' + '</p><p class="dash-kpi-value">' + taxa + '</p></div>' +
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

function desenharMenu() {

    var naLista = estado.modo === 'conjunto' && !grupoAtual();
    var g = estado.modo === 'conjunto' ? grupoAtual() : null;
    var n = dados.contadores.convites + dados.contadores.avisos;
    var itens = [];

    if (naLista) {
        itens.push(['lista', 'Os meus grupos', 'ti-users-group']);
    } else {
        if (g) itens.push(['voltar', 'Os meus grupos', 'ti-arrow-left']);
        itens.push(
            ['dash', 'Dashboard', 'ti-layout-dashboard'],
            ['tx', 'Transações', 'ti-arrows-exchange'],
            ['bud', 'Orçamentos', 'ti-wallet'],
            ['goals', 'Objetivos', 'ti-target']
        );
        if (g) itens.push(['special', g.tipo === 'caixa' ? 'Membros e caixa' : 'Membros e acertos',
            g.tipo === 'caixa' ? 'ti-pig-money' : 'ti-users']);
    }

    itens.push(['inbox', 'Inbox', 'ti-inbox']);

    document.getElementById('dash-nav').innerHTML = itens.map(function (i) {
        var ativo = i[0] === estado.vista || (i[0] === 'lista' && estado.vista !== 'inbox');
        var atributo = i[0] === 'voltar' || i[0] === 'lista' ? 'data-voltar' : 'data-view="' + i[0] + '"';
        return '<button type="button" class="dash-nav-item' + (ativo ? ' is-active' : '') + '" ' + atributo + ' aria-label="' + i[1] + '">' +
            '<i class="ti ' + i[2] + '" aria-hidden="true"></i><span class="dash-nav-label">' + i[1] + '</span>' +
            (i[0] === 'inbox' && n ? '<span class="contador">' + n + '</span>' : '') + '</button>';
    }).join('');
}

function render() {

    if (estado.modo === 'conjunto' && !grupoAtual()) estado.grupoId = null;

    var naInbox = estado.vista === 'inbox';
    var naLista = estado.modo === 'conjunto' && !estado.grupoId;
    var g = estado.modo === 'conjunto' ? grupoAtual() : null;

    if (estado.vista === 'special' && !g) estado.vista = 'dash';

    desenharMenu();

    var titulos = {
        dash: 'Dashboard',
        tx: 'Transações',
        bud: 'Orçamentos',
        goals: 'Objetivos',
        special: g && g.tipo === 'caixa' ? 'Membros e caixa' : 'Membros e acertos',
        inbox: 'Inbox'
    };

    var n = dados.grupos.length;

    document.getElementById('dash-title').textContent = naInbox ? 'Inbox' : naLista ? 'Os meus grupos' : titulos[estado.vista];

    document.getElementById('dash-sub').textContent = naInbox
        ? 'Convites e avisos'
        : naLista
            ? (n ? n + (n === 1 ? ' grupo' : ' grupos') + ' · escolhe um para ver os detalhes' : 'Finanças em conjunto')
            : (g ? g.name + ' · ' + TIPOS_GRUPO[g.tipo] : conta().name) + ' · ' + MES_ATUAL;

    document.getElementById('dash-back').hidden = !g || naInbox;

    document.querySelectorAll('[data-modo]').forEach(function (b) {
        b.classList.toggle('is-active', !naInbox && b.getAttribute('data-modo') === estado.modo);
    });

    // Mantém a vista no endereço, para sobreviver a um refresh
    var q = naInbox ? '?vista=inbox'
        : estado.modo === 'conjunto' ? '?tab=conjunto' + (estado.grupoId ? '&grupo=' + estado.grupoId : '')
        : window.location.pathname.split('/').pop();
    history.replaceState(null, '', q);

    if (naInbox || naLista || estado.vista !== 'dash') destruirGraficos();

    if (naInbox) vistaInbox();
    else if (naLista) vistaGrupos();
    else ({
        dash: vistaDashboard,
        tx: vistaTransacoes,
        bud: vistaOrcamentos,
        goals: vistaObjetivos,
        special: vistaMembros
    })[estado.vista]();
}


// ---------- Tabs e menu ----------

function limparEstado() {
    estado.vista = 'dash';
    estado.aEditar = null;
    estado.aCriarGrupo = false;
    estado.chips = null;
    estado.rascunhoModo = null;
    estado.confirmarApagar = false;
    estado.filtro = { q: '', tipo: 'all' };
}

function cliqueTabs(T) {

    var modo = T.closest('[data-modo]');

    if (modo) {
        limparEstado();
        estado.modo = modo.getAttribute('data-modo');
        estado.grupoId = null;
        render();
        return true;
    }

    if (T.closest('#dash-back') || T.closest('[data-voltar]')) {
        limparEstado();
        estado.modo = 'conjunto';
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
        estado.chips = null;
        render();
        return true;
    }

    return false;
}
