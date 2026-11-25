// ====================================
// EMPRESA: VISTA "CLIENTES"
// Quanto cada cliente já pagou e quanto ainda deve.
// Precisa de: empresa.js
// ====================================

'use strict';

function vistaClientes() {

    var c = {}, nomes = [];

    E.lista.forEach(function (m) {
        if (m.tipo !== 'in' || !m.quem) return;
        if (!c[m.quem]) { c[m.quem] = { total: 0, deve: 0, atraso: 0 }; nomes.push(m.quem); }
        c[m.quem].total += total(m);
        if (!m.pago) c[m.quem].deve += total(m);
        if (atrasado(m)) c[m.quem].atraso += total(m);
    });

    nomes.sort(function (a, b) { return c[b].total - c[a].total; });

    var soma = nomes.reduce(function (s, n) { return s + c[n].total; }, 0) || 1;
    var maior = nomes.length ? c[nomes[0]].total : 1;

    viewBox.innerHTML =
        '<div class="dash-view">' +
        '<p class="dash-muted" style="margin-bottom:14px">Quanto cada cliente te pagou e quanto ainda te deve.</p>' +
        '<section class="dash-card dash-card-list">' +
            (nomes.length ? nomes.map(function (n) {
                var x = c[n];
                return '<div class="dash-client">' +
                    '<strong class="dash-client-name">' + esc(n) + '</strong>' +
                    '<div class="dash-client-bar"><div class="dash-track"><div class="dash-bar" style="width:' + Math.round(x.total / maior * 100) + '%;background:var(--chart)"></div></div>' +
                        '<span class="dash-muted">' + Math.round(x.total / soma * 100) + '%</span></div>' +
                    '<span class="dash-client-num"><span class="dash-muted">Faturado</span> ' + fmt(x.total) + '</span>' +
                    '<span class="dash-client-num' + (x.atraso ? ' is-expense' : '') + '"><span class="dash-muted">Deve</span> ' + (x.deve ? fmt(x.deve) : 'nada') + '</span>' +
                    '<button type="button" class="dash-link-btn" data-e="verCliente" data-v="' + esc(n) + '">Ver movimentos</button>' +
                    '</div>';
            }).join('') : '<p class="dash-muted" style="padding:6px 0 10px">Ainda não há entradas com cliente. Indica o cliente quando registares uma entrada.</p>') +
        '</section>' +
        (nomes.length > 1 && c[nomes[0]].total / soma > 0.4
            ? '<p class="dash-muted is-warning" style="margin-top:10px">' + esc(nomes[0]) + ' vale ' + Math.round(c[nomes[0]].total / soma * 100) +
              '% do que faturaste. Se este cliente falhar, a empresa sente muito.</p>'
            : '') +
        '</div>';
}
