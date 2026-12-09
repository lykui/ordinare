// ====================================
// DASHBOARD: TRANSAÇÕES
// Lista com pesquisa e filtro, adicionar / editar / apagar.
// Num grupo só se registam despesas (as entradas da caixa são as quotas).
// Precisa de: dashboard.js
// ====================================

'use strict';

function linhaTransacao(t, comAcoes) {
    var inc = t.type === 'income';
    var cls = inc ? 'is-income' : 'is-expense';
    var g = estado.modo === 'conjunto' ? grupoAtual() : null;

    var editar = comAcoes && !t.ro && (!g || t.editar);
    var apagar = comAcoes && !t.ro && (!g || t.apagar);

    return '<div class="dash-tx">' +
        '<div class="dash-tx-icon ' + cls + '"><i class="ti ' + (inc ? 'ti-arrow-down-left' : 'ti-arrow-up-right') + '" aria-hidden="true"></i></div>' +
        '<div class="dash-tx-body">' +
            '<p class="dash-tx-desc">' + esc(t.desc) + '</p>' +
            '<p class="dash-tx-meta">' + esc(t.cat) + ' · ' + dataCurta(t.data) + (g && t.by ? ' · pago por ' + esc(nomeMembro(g, t.by)) : '') + '</p>' +
        '</div>' +
        '<span class="dash-tx-amount ' + cls + '">' + (inc ? '+' : '-') + fmt(t.amount) + '</span>' +
        (editar ? '<button type="button" class="dash-icon-btn" data-edit="' + t.id + '" aria-label="Editar ' + esc(t.desc) + '"><i class="ti ti-edit" aria-hidden="true"></i></button>' : '') +
        (apagar ? '<button type="button" class="dash-icon-btn is-danger" data-del="' + t.id + '" aria-label="Apagar ' + esc(t.desc) + '"><i class="ti ti-trash" aria-hidden="true"></i></button>' : '') +
        '</div>';
}

function opcoesCategoria(tipo, escolhida) {
    return categoriasDe(tipo).map(function (c) {
        return '<option value="' + c.id + '"' + (c.id === escolhida ? ' selected' : '') + '>' + esc(c.nome) + '</option>';
    }).join('');
}

function listaTransacoes() {

    var q = estado.filtro.q.toLowerCase();

    var lista = conta().tx
        .filter(function (t) {
            return (estado.filtro.tipo === 'all' || t.type === estado.filtro.tipo) &&
                (!q || (t.desc + ' ' + t.cat).toLowerCase().indexOf(q) > -1);
        })
        .sort(maisRecente);

    document.getElementById('dash-tx-list').innerHTML = lista.length
        ? lista.map(function (t) { return linhaTransacao(t, true); }).join('')
        : '<p class="dash-muted" style="padding:12px 0">Nenhuma transação encontrada.</p>';
}

// "Dividir entre": uma etiqueta por membro ativo
function chipsDivisao(g) {
    if (!estado.chips) estado.chips = g.members.slice();
    return g.members.map(function (m) {
        var on = estado.chips.indexOf(m) > -1;
        return '<button type="button" class="dash-chip" data-chip="' + m + '" aria-pressed="' + on + '">' + (on ? '✓ ' : '') + esc(nomeMembro(g, m)) + '</button>';
    }).join('');
}

function vistaTransacoes() {

    var d = conta();
    var g = estado.modo === 'conjunto' ? d : null;
    var e = estado.aEditar ? d.tx.filter(function (t) { return t.id === estado.aEditar; })[0] : null;
    var tipo = e ? e.type : 'expense';
    var f = estado.filtro;
    var dividir = g && g.tipo === 'dividir';

    if (dividir) estado.chips = e ? e.parts.slice() : g.members.slice();

    viewBox.innerHTML =
        '<div class="dash-view">' +
        '<form class="dash-card" data-f="tx" novalidate style="margin-bottom:14px">' +
            '<p class="dash-card-title">' + (e ? 'Editar transação' : g ? 'Nova despesa' : 'Nova transação') + '</p>' +
            '<div class="dash-form-row">' +
                (g ? '<input type="hidden" id="f-type" value="expense">' :
                '<select id="f-type" aria-label="Tipo">' +
                    '<option value="expense"' + (tipo === 'expense' ? ' selected' : '') + '>Despesa</option>' +
                    '<option value="income"' + (tipo === 'income' ? ' selected' : '') + '>Rendimento</option>' +
                '</select>') +
                '<input id="f-desc" class="dash-grow" placeholder="Ex.: Supermercado" maxlength="200" aria-label="Descrição" value="' + (e ? esc(e.desc) : '') + '">' +
                '<select id="f-cat" aria-label="Categoria">' + opcoesCategoria(tipo, e && e.catId) + '</select>' +
                (dividir ? '<select id="f-by" aria-label="Pago por">' + g.members.map(function (m) {
                    return '<option value="' + m + '"' + (m === (e ? e.by : g.eu) ? ' selected' : '') + '>Pago por ' + esc(nomeMembro(g, m)) + '</option>';
                }).join('') + '</select>' : '') +
                '<input id="f-amt" placeholder="0,00" inputmode="decimal" aria-label="Valor em euros" style="width:84px" value="' + (e ? String(e.amount).replace('.', ',') : '') + '">' +
                '<input type="date" id="f-date" aria-label="Data" value="' + (e ? e.data : hoje()) + '">' +
                '<button class="dash-btn"><i class="ti ti-' + (e ? 'check' : 'plus') + '" aria-hidden="true"></i>' + (e ? 'Guardar' : 'Adicionar') + '</button>' +
                (e ? '<button type="button" class="dash-btn dash-btn-muted" id="f-cancel">Cancelar</button>' : '') +
            '</div>' +
            (dividir ? '<div class="dash-form-row" style="margin-top:8px"><span class="dash-muted">Dividir entre</span>' + chipsDivisao(g) + '</div>' : '') +
        '</form>' +

        '<div class="dash-card dash-card-list">' +
            '<div class="dash-form-row" style="margin-bottom:4px">' +
                '<input id="f-q" class="dash-grow" placeholder="Pesquisar" aria-label="Pesquisar" value="' + esc(f.q) + '">' +
                '<select id="f-filter" aria-label="Filtrar">' +
                    '<option value="all">Todas</option>' +
                    '<option value="income"' + (f.tipo === 'income' ? ' selected' : '') + '>Rendimentos</option>' +
                    '<option value="expense"' + (f.tipo === 'expense' ? ' selected' : '') + '>Despesas</option>' +
                '</select>' +
            '</div>' +
            '<div id="dash-tx-list"></div>' +
        '</div>' +
        '</div>';

    listaTransacoes();
}

function submeterTransacao() {

    var desc = document.getElementById('f-desc').value.trim();
    var valor = lerValor(document.getElementById('f-amt').value);
    var data = document.getElementById('f-date').value;

    if (!desc) return toast.error('Escreve uma descrição.');
    if (!(valor > 0)) return toast.error('Indica um valor maior que zero.');
    if (!data) return toast.error('Indica a data.');

    var por = document.getElementById('f-by');
    var id = estado.aEditar;

    estado.aEditar = null;

    executar('tx_guardar', {
        id: id,
        grupo_id: grupoIdAtual(),
        categoria_id: +document.getElementById('f-cat').value,
        descricao: desc,
        valor: valor,
        data: data,
        pagador: por ? +por.value : 0,
        partes: estado.chips || []
    }, id ? 'Alterações guardadas.' : 'Registado.').then(function (ok) {
        if (!ok) estado.aEditar = id;
    });
}


// ---------- Eventos ----------

function cliqueTransacoes(T) {

    var del = T.closest('[data-del]');
    var ed = T.closest('[data-edit]');

    if (del) {
        estado.aEditar = null;
        executar('tx_apagar', { id: +del.getAttribute('data-del') }, 'Apagado.');
        return true;
    }

    if (ed) {
        estado.aEditar = +ed.getAttribute('data-edit');
        estado.vista = 'tx';
        render();
        document.getElementById('f-desc').focus();
        return true;
    }

    if (T.closest('#f-cancel')) {
        estado.aEditar = null;
        render();
        return true;
    }

    return false;
}

function mudancaTransacoes(T) {
    if (T.id === 'f-type') {
        document.getElementById('f-cat').innerHTML = opcoesCategoria(T.value);
    }

    if (T.id === 'f-filter') {
        estado.filtro.tipo = T.value;
        listaTransacoes();
    }
}

function escreverTransacoes(e) {
    if (e.target.id === 'f-q') {
        estado.filtro.q = e.target.value;
        listaTransacoes();
    }
}
