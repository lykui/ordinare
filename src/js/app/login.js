// ====================================
// INÍCIO DE SESSÃO (login.html)
// Precisa de: sonner.js (toast)
// ====================================

'use strict';

var loginForm =
    document.getElementById('login-form');

if (loginForm) {

    loginForm.addEventListener('submit', function (event) {

        event.preventDefault();

        if (!loginForm.reportValidity()) return;

        toast.info(
            'O início de sessão será ativado quando ligarmos a autenticação PHP.'
        );

    });

}


// ---------- Recuperação da palavra-passe ----------

var forgotPassword =
    document.getElementById('forgot-password');

if (forgotPassword) {

    forgotPassword.addEventListener('click', function (event) {

        event.preventDefault();

        toast.info(
            'A recuperação da palavra-passe será adicionada numa etapa posterior.'
        );

    });

}
