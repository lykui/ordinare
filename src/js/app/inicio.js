// ====================================
// PÁGINA INICIAL: com sessão iniciada, troca "Entrar / Criar conta" pelo menu da conta.
// Precisa de: api.js, conta-menu.js
// ====================================

'use strict';

api('sessao').then(function (s) {

    if (!s) return;

    document.querySelectorAll('[data-visitante]').forEach(function (el) { el.hidden = true; });

    var item = document.getElementById('nav-conta');
    item.hidden = false;
    menuConta(item, s.utilizador, s.contadores);

    document.querySelectorAll('a[href="register.html"]').forEach(function (a) {
        a.href = 'dashboard.html';
        a.textContent = 'Ir para o meu dashboard';
    });

}).catch(function () { /* sem servidor, a página inicial continua a funcionar */ });
