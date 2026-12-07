// ====================================
// INÍCIO DE SESSÃO (login.html)
// Precisa de: sonner.js, api.js
// ====================================

'use strict';

var loginForm = document.getElementById('login-form');

api('sessao').then(function (s) {
    if (s) window.location.replace('index.html');
}).catch(function (e) { toast.error(e.message); });

loginForm.addEventListener('submit', function (event) {

    event.preventDefault();

    if (!loginForm.reportValidity()) return;

    var botao = loginForm.querySelector('.auth-submit');
    botao.disabled = true;

    api('entrar', {
        login: document.getElementById('username').value.trim(),
        password: document.getElementById('password').value,
        manter: document.getElementById('remember').checked
    }).then(function () {
        window.location.href = 'index.html';
    }).catch(function (e) {
        toast.error(e.message);
        botao.disabled = false;
    });
});


// ---------- Recuperação da palavra-passe ----------

document.getElementById('forgot-password').addEventListener('click', function (event) {
    event.preventDefault();
    toast.info('A recuperação da palavra-passe será adicionada numa etapa posterior.');
});
