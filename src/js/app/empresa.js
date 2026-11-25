// ====================================
// DASHBOARD DA EMPRESA (dashboard-b.html)
// Uma só lista de entradas e saídas, pagas ou pendentes. Várias empresas por conta.
// Este ficheiro: estado, contas (saldo, previsão, IVA), escolher / criar empresa, render.
// As vistas estão em empresa-inicio.js, empresa-movimentos.js e empresa-clientes.js.
// Precisa de: utils.js, dados.js
// ====================================

'use strict';

var dashApp = document.getElementById('dash-app');

var MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
var MESES_L = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

// Lidos em iniciarEmpresa(), depois de gravar um registo novo que venha no endereço
var dados = null;
var E = null;        // empresa aberta
var HOJE = hojeData();

var estado = {
    vista: 'inicio',
    filtro: 'pendentes',
    tipo: 'todos',
    cliente: '',
    formAberto: false,
    novoTipo: 'in',
    editarId: null,       // movimento a ser editado (null = novo)
    novaEmpresa: false,   // formulário "Nova empresa" aberto
    exportar: false,      // painel "Exportar mês" aberto
    destaque: null,
    aviso: ''
};

var viewBox = document.getElementById('dash-view');
var observador = null;


// ---------- Arranque ----------

function iniciarEmpresa() {

    aplicarRegistoDoEndereco();          // dados.js
    dados = lerDados();
    E = empresaAtiva();

    dashApp.addEventListener('click', function (ev) {

    var nav = ev.target.closest('[data-view]');

    if (nav) {
        estado.vista = nav.getAttribute('data-view');
        estado.formAberto = false;
        estado.cliente = '';
        render();
        return;
    }

    var t = ev.target.closest('[data-e]');
    if (!t) return;

    var a = t.getAttribute('data-e'), v = t.getAttribute('data-v');

    if (a === 'filtro') { estado.filtro = v; render(); return; }
    if (a === 'tipo') { estado.tipo = v; render(); return; }
    if (a === 'semCliente') { estado.cliente = ''; render(); return; }

    if (a === 'verCliente') {
        estado.vista = 'lista'; estado.cliente = v; estado.filtro = 'tudo'; estado.tipo = 'todos';
        render();
        return;
    }

    if (a === 'novaEmpresa') { estado.novaEmpresa = true; render(); document.getElementById('n-empresa').focus(); return; }
    if (a === 'cancelarEmpresa') { estado.novaEmpresa = false; render(); return; }

        cliqueMovimento(t, a, v);         // empresa-movimentos.js
    });

    dashApp.addEventListener('input', escreverMovimento);      // empresa-movimentos.js

    dashApp.addEventListener('change', function (ev) {
    if (ev.target.id === 'e-iva') ev.target.dispatchEvent(new Event('input', { bubbles: true }));
    if (ev.target.id === 'e-empresa') {
        dados.empresaAtiva = +ev.target.value;
        E = empresaAtiva();
        estado.cliente = '';
        estado.formAberto = false;
        estado.editarId = null;
        estado.exportar = false;
        render();
    }
    });

    dashApp.addEventListener('submit', function (ev) {

    var fe = ev.target.closest('form[data-f="empresa-nova"]');

    if (fe) {
        ev.preventDefault();
        var nomeEmp = document.getElementById('n-empresa').value.trim();
        if (!nomeEmp) {
            fe.querySelector('.dash-msg').textContent = 'Dá um nome à empresa.';
            document.getElementById('n-empresa').focus();
            return;
        }
        var nova = empresaNova(novoId(dados), nomeEmp, r2(num(document.getElementById('n-saldo').value)));
        dados.empresas.push(nova);
        dados.empresaAtiva = nova.id;
        E = nova;
        estado.novaEmpresa = false;
        estado.vista = 'inicio';
        estado.aviso = 'Empresa <strong>' + esc(nomeEmp) + '</strong> criada. Podes trocar de empresa no canto superior direito.';
        render();
        return;
    }

        submeterMovimento(ev);            // empresa-movimentos.js
    });

    render();
}

if (dashApp && dashApp.getAttribute('data-dash') === 'empresa') {
    document.addEventListener('DOMContentLoaded', iniciarEmpresa);
}


// ---------- Contas ----------

function empresaAtiva() {
    return dados.empresas.filter(function (x) { return x.id === dados.empresaAtiva; })[0] || dados.empresas[0];
}

function fmtD(d) {
    return d.getDate() + ' ' + MESES[d.getMonth()];
}

function diasEntre(a, b) {
    return Math.round((a - b) / 86400000);
}

function maisDias(n) {
    return new Date(HOJE.getFullYear(), HOJE.getMonth(), HOJE.getDate() + n);
}

// Valor com IVA (o utilizador escreve sempre o valor sem IVA)
function total(m) {
    return r2(m.base * (1 + m.iva / 100));
}

function ivaDe(m) {
    return r2(m.base * m.iva / 100);
}

function dataDe(m) {
    return textoParaData(m.data);
}

function atrasado(m) {
    return !m.pago && dataDe(m) < HOJE;
}

function saldo() {
    return r2(E.lista.reduce(function (s, m) {
        if (!m.pago) return s;
        return s + (m.tipo === 'in' ? total(m) : -total(m));
    }, E.inicial));
}

function guardar() {
    guardarDados(dados);
}


// ---------- Previsão do saldo ----------

// Saldo de hoje + pendentes nas suas datas (+ despesas fixas a repetir).
// Entradas em atraso só contam se "contarAtrasos", porque não se sabe quando chegam.

function previsao(nDias, contarAtrasos) {

    var ev = [];

    E.lista.forEach(function (m) {

        if (m.pago) return;

        var d = dataDe(m);

        if (m.repete) {
            for (var k = 0; k < 4; k++) {
                ev.push({ d: mesSeguinte(d, k), v: -total(m) });
            }
            return;
        }

        if (atrasado(m)) {
            if (m.tipo === 'in' && !contarAtrasos) return;
            d = maisDias(m.tipo === 'in' ? 3 : 1);
        }

        ev.push({ d: d, v: m.tipo === 'in' ? total(m) : -total(m) });
    });

    ev.sort(function (a, b) { return a.d - b.d; });

    var pts = [], s = saldo(), i = 0, negativo = null, minimo = { v: s, d: HOJE };

    for (var k = 0; k <= nDias; k++) {
        var dia = maisDias(k);
        while (i < ev.length && diasEntre(ev[i].d, dia) <= 0) { s += ev[i].v; i++; }
        pts.push({ d: dia, v: r2(s) });
        if (s < -0.005 && !negativo) negativo = { d: dia, v: s };
        if (s < minimo.v) minimo = { v: s, d: dia };
    }

    var fim = maisDias(nDias);

    return {
        pts: pts,
        negativo: negativo,
        minimo: minimo,
        eventos: ev.filter(function (e) { return e.d <= fim; })
    };
}

// IVA do trimestre atual (conta a data de cada movimento, esteja pago ou não)
function ivaTrimestre() {

    var q = Math.floor(HOJE.getMonth() / 3);
    var ini = new Date(HOJE.getFullYear(), q * 3, 1);
    var fim = new Date(HOJE.getFullYear(), q * 3 + 3, 0);

    var cobrado = 0, pago = 0;

    E.lista.forEach(function (m) {
        var d = dataDe(m);
        if (!m.iva || m.repete || d < ini || d > fim) return;
        if (m.tipo === 'in') cobrado += ivaDe(m); else pago += ivaDe(m);
    });

    return {
        cobrado: r2(cobrado),
        pago: r2(pago),
        aEntregar: r2(cobrado - pago),
        periodo: MESES_L[q * 3] + ' a ' + MESES_L[q * 3 + 2]
    };
}


// ---------- Nova empresa ----------

function formularioEmpresa() {
    return '<form class="dash-card dash-stack" data-f="empresa-nova" novalidate style="margin-bottom:14px">' +
        '<p class="dash-card-title" style="margin:0">Nova empresa</p>' +
        '<div class="dash-form-row">' +
            '<input class="dash-grow" id="n-empresa" maxlength="50" aria-label="Nome da empresa" placeholder="Nome da empresa">' +
            '<input id="n-saldo" inputmode="decimal" aria-label="Saldo atual em conta" placeholder="Saldo atual (opcional)" style="width:180px">' +
            '<button type="button" class="dash-btn dash-btn-muted" data-e="cancelarEmpresa">Cancelar</button>' +
            '<button class="dash-btn"><i class="ti ti-plus" aria-hidden="true"></i>Criar empresa</button>' +
        '</div>' +
        '<p class="dash-muted">Começa vazia: regista as entradas e saídas dessa empresa à parte. A numeração das faturas também é separada.</p>' +
        '<p class="dash-msg is-expense" role="alert"></p>' +
        '</form>';
}


// ---------- Render ----------

function render() {

    var nAtraso = E.lista.filter(atrasado).length;

    var itens = [
        ['inicio', 'Início', 'ti-layout-dashboard'],
        ['lista', 'Entradas e saídas', 'ti-arrows-exchange'],
        ['clientes', 'Clientes', 'ti-users']
    ];

    document.getElementById('dash-nav').innerHTML = itens.map(function (i) {
        return '<button type="button" class="dash-nav-item' + (i[0] === estado.vista ? ' is-active' : '') + '" data-view="' + i[0] + '" aria-label="' + i[1] + '">' +
            '<i class="ti ' + i[2] + '" aria-hidden="true"></i><span class="dash-nav-label">' + i[1] + '</span>' +
            (i[0] === 'lista' && nAtraso ? '<span class="dash-badge">' + nAtraso + '</span>' : '') +
            '</button>';
    }).join('');

    var u = lerUtilizador();
    var primeiro = u.nome ? u.nome.trim().split(/\s+/)[0] : '';

    document.getElementById('dash-title').textContent =
        estado.vista === 'inicio' ? (primeiro ? 'Olá, ' + primeiro : 'Início')
            : estado.vista === 'lista' ? 'Entradas e saídas' : 'Clientes';

    document.getElementById('dash-sub').textContent = (E.nome || 'A tua empresa') + ' · ' + HOJE.getDate() + ' de ' + MESES_L[HOJE.getMonth()] + ' de ' + HOJE.getFullYear();

    // Escolher a empresa
    var caixaEmpresas = document.getElementById('dash-empresas');
    if (caixaEmpresas) {
        caixaEmpresas.innerHTML =
            (dados.empresas.length > 1
                ? '<select id="e-empresa" aria-label="Empresa">' + dados.empresas.map(function (x) {
                    return '<option value="' + x.id + '"' + (x.id === E.id ? ' selected' : '') + '>' + esc(x.nome) + '</option>';
                  }).join('') + '</select>'
                : '') +
            '<button type="button" class="dash-btn dash-btn-muted" data-e="novaEmpresa"><i class="ti ti-building-plus" aria-hidden="true"></i>Nova empresa</button>';
    }

    if (observador) { observador.disconnect(); observador = null; }

    ({ inicio: vistaInicio, lista: vistaLista, clientes: vistaClientes })[estado.vista]();

    if (estado.novaEmpresa) viewBox.insertAdjacentHTML('afterbegin', formularioEmpresa());

    estado.destaque = null;
    estado.aviso = '';

    guardar();
}
