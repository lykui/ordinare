// ====================================
// DASHBOARD: ORÇAMENTOS
// Limite por categoria e quanto já se gastou este mês.
// Precisa de: dashboard.js
// ====================================

'use strict';

function vistaOrcamentos() {

    var d = conta(), bc = porCategoria(), totalLimite = 0, totalGasto = 0;

    var linhas = d.cats.expense.map(function (c) {

        var limite = d.bud[c] || 0, gasto = bc[c] || 0, p = pct(gasto, limite);
        totalLimite += limite;
        totalGasto += gasto;

        var st = !limite ? ['Sem limite', 'var(--ink-muted)']
            : p > 100 ? ['Excedido', 'var(--expense)']
            : p >= 80 ? ['Quase no limite', 'var(--warning)']
            : ['Dentro do limite', 'var(--income)'];

        return '<div class="dash-budget-row"><div class="dash-budget-head">' +
            '<span class="dash-budget-name">' + esc(c) + '</span>' +
            '<span style="font-size:11px;color:' + st[1] + '">' + st[0] + '</span>' +
            '<span class="dash-muted">' + fmt(gasto) + ' de</span>' +
            '<input inputmode="decimal" data-limit="' + esc(c) + '" value="' + String(limite).replace('.', ',') + '" aria-label="Limite de ' + esc(c) + '">' +
            '</div>' + barra(p, st[1]) + '</div>';
    }).join('');

    // Disponível = o dinheiro que está na conta (o mesmo que o "Saldo atual" do dashboard)
    var tudo = totais(d);
    var disponivel = d.open + tudo.i - tudo.e;

    viewBox.innerHTML =
        '<div class="dash-view">' +
        '<div class="dash-grid dash-grid-4">' +
            '<div class="dash-card"><p class="dash-muted">Orçamentado</p><p class="dash-kpi-value">' + fmt(totalLimite) + '</p></div>' +
            '<div class="dash-card"><p class="dash-muted">Gasto</p><p class="dash-kpi-value">' + fmt(totalGasto) + '</p></div>' +
            '<div class="dash-card"><p class="dash-muted">Disponível</p><p class="dash-kpi-value ' + (disponivel < 0 ? 'is-expense' : 'is-income') + '">' + fmt(disponivel) + '</p></div>' +
        '</div>' +
        '<div class="dash-card" style="padding-top:4px;padding-bottom:4px">' +
            '<p class="dash-muted" style="padding-top:8px">Altera um limite para ver o estado a atualizar.</p>' + linhas +
        '</div>' +
        '</div>';
}


// ---------- Eventos ----------

function mudancaOrcamentos(T) {
    if (T.hasAttribute('data-limit')) {
        var v = lerValor(T.value);
        conta().bud[T.getAttribute('data-limit')] = v > 0 ? v : 0;
        renderDepoisDoClique();
    }
}
