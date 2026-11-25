// ====================================
// DASHBOARD: OBJETIVOS
// Metas de poupança e contribuições.
// Precisa de: dashboard.js
// ====================================

'use strict';

function vistaObjetivos() {

    var cartoes = conta().goals.map(function (g) {

        var p = pct(g.saved, g.target);

        return '<div class="dash-card">' +
            '<div class="dash-goal-head"><span class="dash-goal-name">' + esc(g.name) + '</span><span class="dash-goal-pct">' + p + '%</span></div>' +
            barra(p, p >= 100 ? 'var(--income)' : 'var(--chart)') +
            '<p class="dash-muted" style="margin:6px 0 10px">' + fmt(g.saved) + ' de ' + fmt(g.target) +
                (p >= 100 ? ' · Concluído' : ' · faltam ' + fmt(g.target - g.saved)) + '</p>' +
            '<div class="dash-form-row">' +
                '<input inputmode="decimal" id="gc' + g.id + '" placeholder="Valor" aria-label="Contribuição para ' + esc(g.name) + '" style="width:96px">' +
                '<button type="button" class="dash-btn" data-contrib="' + g.id + '">Contribuir</button>' +
            '</div>' +
            '</div>';
    }).join('');

    viewBox.innerHTML =
        '<div class="dash-view">' +
        (cartoes ? '<div class="dash-grid">' + cartoes + '</div>' : '') +
        '<div class="dash-card"><p class="dash-card-title">Novo objetivo</p>' +
            '<div class="dash-form-row">' +
                '<input id="g-name" class="dash-grow" placeholder="Ex.: Computador novo" maxlength="40" aria-label="Nome do objetivo">' +
                '<input id="g-target" inputmode="decimal" placeholder="Meta (€)" aria-label="Valor da meta" style="width:110px">' +
                '<button type="button" class="dash-btn" id="g-add"><i class="ti ti-plus" aria-hidden="true"></i>Criar</button>' +
            '</div>' +
            '<p id="g-err" class="dash-error" role="alert"></p>' +
        '</div>' +
        '</div>';
}


// ---------- Eventos ----------

function cliqueObjetivos(T) {

    var d = conta();
    var contrib = T.closest('[data-contrib]');

    if (contrib) {
        var id = +contrib.getAttribute('data-contrib');
        var inp = document.getElementById('gc' + id);
        var v = lerValor(inp.value);

        if (!(v > 0)) { inp.focus(); return true; }

        d.goals.forEach(function (g) {
            if (g.id === id) g.saved = Math.min(g.target, Math.round((g.saved + v) * 100) / 100);
        });
        render();
        return true;
    }

    if (T.closest('#g-add')) {

        var nome = document.getElementById('g-name').value.trim();
        var meta = lerValor(document.getElementById('g-target').value);
        var gErro = document.getElementById('g-err');

        if (!nome) { gErro.textContent = 'Dá um nome ao objetivo.'; return true; }
        if (!(meta > 0)) { gErro.textContent = 'Indica uma meta maior que zero.'; return true; }

        d.goals.push({ id: novoId(dados), name: nome, target: meta, saved: 0 });
        render();
        return true;
    }

    return false;
}
