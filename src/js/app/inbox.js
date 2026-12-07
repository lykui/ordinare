// ====================================
// DASHBOARD: INBOX (convites para grupos e avisos)
// Precisa de: dashboard.js, api.js
// ====================================

'use strict';

function vistaInbox() {

    viewBox.innerHTML = '<div class="dash-view"><p class="dash-muted">A carregar…</p></div>';

    api('inbox').then(function (r) {

        if (estado.vista !== 'inbox') return;

        var convites = r.convites.map(function (c) {
            return '<div class="dash-tx inbox-linha">' + avatarHtml(c, 'avatar-grande') +
                '<div class="dash-tx-body"><p><strong>' + esc(c.nome) + '</strong> <span class="dash-muted">@' + esc(c.username) + '</span> ' +
                    'convidou-te para <strong>' + esc(c.grupo) + '</strong></p>' +
                    '<p class="dash-tx-meta">' + TIPOS_GRUPO[c.tipo] + ' · ' + dataCurta(c.data.slice(0, 10)) + '</p></div>' +
                '<button type="button" class="dash-btn" data-aceitar="' + c.id + '">Aceitar</button>' +
                '<button type="button" class="dash-btn dash-btn-muted" data-recusar="' + c.id + '">Recusar</button>' +
                '</div>';
        }).join('') || '<p class="dash-muted" style="padding:6px 0 10px">Não tens convites por responder.</p>';

        var avisos = r.avisos.map(function (a) {
            var icone = a.tipo === 'saldo_baixo' ? 'ti-alert-triangle is-warning' : a.tipo === 'seguranca' ? 'ti-lock' : 'ti-users';
            return '<div class="dash-tx' + (a.lida ? '' : ' inbox-nova') + '"><div class="dash-tx-icon"><i class="ti ' + icone + '" aria-hidden="true"></i></div>' +
                '<div class="dash-tx-body"><p>' + esc(a.mensagem) + '</p><p class="dash-tx-meta">' + dataCurta(a.data.slice(0, 10)) + '</p></div></div>';
        }).join('') || '<p class="dash-muted" style="padding:6px 0 10px">Sem avisos.</p>';

        viewBox.innerHTML =
            '<div class="dash-view dash-stack">' +
                '<section class="dash-card dash-card-list"><p class="dash-card-title">Convites</p>' + convites + '</section>' +
                '<section class="dash-card dash-card-list"><p class="dash-card-title">Avisos</p>' + avisos + '</section>' +
            '</div>';

        // Abrir a inbox marca os avisos como lidos (os convites ficam até responderes)
        if (dados.contadores.avisos) {
            api('avisos_lidos').then(function () {
                dados.contadores.avisos = 0;
                menuConta(document.getElementById('menu-conta'), dados.utilizador, dados.contadores);
                desenharMenu();
            }).catch(function () {});
        }

    }).catch(function (e) { toast.error(e.message); });
}


// ---------- Eventos ----------

function cliqueInbox(T) {

    var aceitar = T.closest('[data-aceitar]');
    if (aceitar) {
        executar('convite_responder', { id: +aceitar.getAttribute('data-aceitar'), aceitar: true }, 'Convite aceite.').then(function (r) {
            if (r) abrirGrupo(r.grupo_id);
        });
        return true;
    }

    var recusar = T.closest('[data-recusar]');
    if (recusar) {
        executar('convite_responder', { id: +recusar.getAttribute('data-recusar'), aceitar: false }, 'Convite recusado.');
        return true;
    }

    return false;
}
