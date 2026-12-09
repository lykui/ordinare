// ====================================
// MENU DA CONTA: foto + nome, com Dashboard, Inbox, Definições e Terminar sessão.
// Precisa de: api.js
// ====================================

'use strict';

function menuConta(elemento, utilizador, contadores) {

    var n = contadores ? contadores.convites + contadores.avisos : 0;

    elemento.classList.add('conta-menu');
    elemento.innerHTML =
        '<button type="button" class="conta-botao" aria-haspopup="true" aria-expanded="false">' +
            avatarHtml(utilizador) +
            '<span class="conta-nome">' + escHtml(utilizador.nome.trim().split(/\s+/)[0]) + '</span>' +
            (n ? '<span class="contador">' + n + '</span>' : '') +
            '<span class="conta-seta" aria-hidden="true">▾</span>' +
        '</button>' +
        '<div class="conta-lista" hidden>' +
            '<div class="conta-quem"><strong>' + escHtml(utilizador.nome) + '</strong><small>@' + escHtml(utilizador.username) + '</small></div>' +
            '<a href="dashboard.html">Dashboard</a>' +
            '<a href="dashboard.html?vista=inbox">Inbox' + (n ? ' <span class="contador">' + n + '</span>' : '') + '</a>' +
            '<a href="perfil.html">Definições</a>' +
            '<button type="button" data-sair>Terminar sessão</button>' +
        '</div>';

    if (elemento.dataset.pronto) return;     // os eventos só se ligam uma vez
    elemento.dataset.pronto = '1';

    function abrir(sim) {
        elemento.querySelector('.conta-lista').hidden = !sim;
        elemento.querySelector('.conta-botao').setAttribute('aria-expanded', String(sim));
    }

    elemento.addEventListener('click', function (e) {
        if (e.target.closest('.conta-botao')) {
            abrir(elemento.querySelector('.conta-lista').hidden);
        } else if (e.target.closest('[data-sair]')) {
            api('sair').then(function () { window.location.href = 'index.html'; })
                .catch(function (err) { toast.error(err.message); });
        }
    });

    document.addEventListener('click', function (e) { if (!elemento.contains(e.target)) abrir(false); });
    elemento.addEventListener('keydown', function (e) { if (e.key === 'Escape') abrir(false); });
}
