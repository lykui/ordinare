// ====================================
// DASHBOARD: TRANSAÇÕES
// Lista com pesquisa e filtro, adicionar / editar / apagar.
// Precisa de: dashboard.js
// ====================================

'use strict';

function linhaTransacao(t, comAcoes) {
    var inc = t.type === 'income';
    var cls = inc ? 'is-income' : 'is-expense';

    return '<div class="dash-tx">' +
        '<div class="dash-tx-icon ' + cls + '"><i class="ti ' + (inc ? 'ti-arrow-down-left' : 'ti-arrow-up-right') + '" aria-hidden="true"></i></div>' +
        '<div class="dash-tx-body">' +
            '<p class="dash-tx-desc">' + esc(t.desc) + '</p>' +
            '<p class="dash-tx-meta">' + esc(t.cat) + ' · ' + dataCurta(t.data) + (t.by ? ' · ' + esc(t.by) : '') + '</p>' +
        '</div>' +
        '<span class="dash-tx-amount ' + cls + '">' + (inc ? '+' : '-') + fmt(t.amount) + '</span>' +
        (comAcoes
            ? '<button type="button" class="dash-icon-btn" data-edit="' + t.id + '" aria-label="Editar ' + esc(t.desc) + '"><i class="ti ti-edit" aria-hidden="true"></i></button>' +
              '<button type="button" class="dash-icon-btn is-danger" data-del="' + t.id + '" aria-label="Apagar ' + esc(t.desc) + '"><i class="ti ti-trash" aria-hidden="true"></i></button>'
            : '') +
        '</div>';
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

function vistaTransacoes() {

    var d = conta();
    var e = estado.aEditar ? d.tx.filter(function (t) { return t.id === estado.aEditar; })[0] : null;
    var tipo = e ? e.type : 'expense';
    var f = estado.filtro;

    viewBox.innerHTML =
        '<div class="dash-view">' +
        '<div class="dash-card" style="margin-bottom:14px">' +
            '<p class="dash-card-title">' + (e ? 'Editar transação' : 'Nova transação') + '</p>' +
            '<div class="dash-form-row">' +
                '<select id="f-type" aria-label="Tipo">' +
                    '<option value="expense"' + (tipo === 'expense' ? ' selected' : '') + '>Despesa</option>' +
                    '<option value="income"' + (tipo === 'income' ? ' selected' : '') + '>Rendimento</option>' +
                '</select>' +
                '<input id="f-desc" class="dash-grow" placeholder="Ex.: Supermercado" maxlength="40" aria-label="Descrição" value="' + (e ? esc(e.desc) : '') + '">' +
                '<select id="f-cat" aria-label="Categoria">' + opcoes(d.cats[tipo], e && e.cat) + '</select>' +
                (d.members ? '<select id="f-by" aria-label="Pago por">' + opcoes(d.members, e && e.by) + '</select>' : '') +
                '<input id="f-amt" placeholder="0,00" inputmode="decimal" aria-label="Valor em euros" style="width:84px" value="' + (e ? String(e.amount).replace('.', ',') : '') + '">' +
                '<input type="date" id="f-date" aria-label="Data" value="' + (e ? e.data : hoje()) + '">' +
                '<button type="button" class="dash-btn" id="f-add"><i class="ti ti-' + (e ? 'check' : 'plus') + '" aria-hidden="true"></i>' + (e ? 'Guardar' : 'Adicionar') + '</button>' +
                (e ? '<button type="button" class="dash-btn dash-btn-muted" id="f-cancel">Cancelar</button>' : '') +
            '</div>' +
            '<p id="f-err" class="dash-error" role="alert"></p>' +
        '</div>' +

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


// ---------- Eventos ----------

function cliqueTransacoes(T) {

    var d = conta();
    var del = T.closest('[data-del]');
    var ed = T.closest('[data-edit]');

    if (del) {
        var idDel = +del.getAttribute('data-del');
        d.tx = d.tx.filter(function (t) { return t.id !== idDel; });
        if (estado.aEditar === idDel) estado.aEditar = null;
        render();
        return true;
    }

    if (ed) {
        estado.aEditar = +ed.getAttribute('data-edit');
        render();
        document.getElementById('f-desc').focus();
        return true;
    }

    if (T.closest('#f-cancel')) {
        estado.aEditar = null;
        render();
        return true;
    }

    if (T.closest('#f-add')) {

        var desc = document.getElementById('f-desc').value.trim();
        var valor = lerValor(document.getElementById('f-amt').value);
        var erro = document.getElementById('f-err');

        if (!desc) { erro.textContent = 'Escreve uma descrição.'; return true; }
        if (!(valor > 0)) { erro.textContent = 'Indica um valor maior que zero.'; return true; }

        var por = document.getElementById('f-by');
        var dataTx = document.getElementById('f-date').value;
        if (!dataTx) { erro.textContent = 'Indica a data.'; return true; }

        var nova = {
            type: document.getElementById('f-type').value,
            desc: desc,
            cat: document.getElementById('f-cat').value,
            amount: Math.round(valor * 100) / 100,
            data: dataTx
        };

        if (por) nova.by = por.value;

        if (estado.aEditar) {
            d.tx.forEach(function (t) { if (t.id === estado.aEditar) Object.assign(t, nova); });
            estado.aEditar = null;
        } else {
            nova.id = novoId(dados);
            d.tx.push(nova);
        }

        render();
        return true;
    }

    return false;
}

function mudancaTransacoes(T) {
    if (T.id === 'f-type') {
        document.getElementById('f-cat').innerHTML = opcoes(conta().cats[T.value]);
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
