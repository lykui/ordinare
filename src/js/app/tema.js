// ====================================
// MODO CLARO / ESCURO (todas as páginas)
// O tema guardado é aplicado logo no <head> de cada página; aqui só se troca com o botão.
// ====================================

'use strict';


var themeToggle = document.getElementById('theme-toggle');

if (themeToggle) {
    themeToggle.addEventListener('click', function () {

        var current =
            document.documentElement.getAttribute('data-theme');

        var next = current === 'dark' ? 'light' : 'dark';

        document.documentElement.setAttribute('data-theme', next);

        localStorage.setItem('ordinare-tema', next);

    });
}
