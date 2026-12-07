// ====================================
// PESQUISA DE PESSOAS (tipo Instagram): foto, nome e @utilizador.
// Precisa de: api.js
// ====================================

'use strict';

// opcoes: { grupoId, aoEscolher(pessoa), escondidos(): [ids], rotulo }
function criarPesquisa(caixa, opcoes) {

    caixa.classList.add('pesquisa');
    caixa.innerHTML =
        '<input type="text" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="40" ' +
            'placeholder="Procurar por @utilizador ou nome" aria-label="' + escHtml(opcoes.rotulo || 'Procurar pessoas') + '">' +
        '<div class="pesquisa-lista" role="listbox" hidden></div>';

    var input = caixa.querySelector('input');
    var lista = caixa.querySelector('.pesquisa-lista');
    var resultados = [], marcado = 0, pedido = 0, espera = null;

    function fechar() { lista.hidden = true; }

    function desenhar() {
        lista.innerHTML = resultados.length
            ? resultados.map(function (p, i) {
                var estado = p.estado === 'membro' ? 'Já é membro' : p.estado === 'convidado' ? 'Convite enviado' : '';
                return '<button type="button" role="option" data-i="' + i + '" aria-selected="' + (i === marcado) + '"' +
                    (estado ? ' disabled' : '') + '>' +
                    avatarHtml(p) +
                    '<span class="pesquisa-texto"><strong>' + escHtml(p.nome) + '</strong><small>@' + escHtml(p.username) + '</small></span>' +
                    (estado ? '<small>' + estado + '</small>' : '') + '</button>';
            }).join('')
            : '<p>Ninguém encontrado.</p>';
        lista.hidden = false;
    }

    function procurar() {
        var q = input.value.trim(), este = ++pedido;

        if (q.length < 2) { fechar(); return; }

        var dados = { q: q };
        if (opcoes.grupoId) dados.grupo_id = opcoes.grupoId;

        api('procurar', dados).then(function (r) {
            if (este !== pedido) return;          // já há uma pesquisa mais recente
            var fora = opcoes.escondidos ? opcoes.escondidos() : [];
            resultados = r.filter(function (p) { return fora.indexOf(p.id) === -1; });
            marcado = 0;
            desenhar();
        }).catch(function (e) { toast.error(e.message); });
    }

    function escolher(i) {
        var p = resultados[i];
        if (!p || p.estado) return;
        input.value = '';
        pedido++;
        fechar();
        opcoes.aoEscolher(p);
    }

    input.addEventListener('input', function () {
        window.clearTimeout(espera);
        espera = window.setTimeout(procurar, 200);
    });

    input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); if (!lista.hidden) escolher(marcado); }
        if (e.key === 'Escape') fechar();
        if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && resultados.length && !lista.hidden) {
            e.preventDefault();
            marcado = (marcado + (e.key === 'ArrowDown' ? 1 : -1) + resultados.length) % resultados.length;
            desenhar();
        }
    });

    // mousedown acontece antes de o campo perder o foco
    lista.addEventListener('mousedown', function (e) { e.preventDefault(); });
    lista.addEventListener('click', function (e) {
        e.stopPropagation();
        var b = e.target.closest('[data-i]');
        if (b) escolher(+b.getAttribute('data-i'));
    });
    input.addEventListener('blur', function () { window.setTimeout(fechar, 150); });

    return input;
}

// Pesquisa + etiquetas das pessoas escolhidas (criar grupo). "escolhidos" é preenchido por referência.
function escolherPessoas(caixa, escolhidos) {

    caixa.innerHTML = '<div></div><div class="pessoas-escolhidas"></div>';

    var etiquetas = caixa.lastChild;

    function desenhar() {
        etiquetas.innerHTML = escolhidos.map(function (p) {
            return '<span class="pessoa-etiqueta">' + avatarHtml(p, 'avatar-mini') + '@' + escHtml(p.username) +
                '<button type="button" data-tirar="' + p.id + '" aria-label="Tirar ' + escHtml(p.nome) + '">×</button></span>';
        }).join('');
    }

    etiquetas.addEventListener('click', function (e) {
        var b = e.target.closest('[data-tirar]');
        if (!b) return;
        e.stopPropagation();
        var i = escolhidos.findIndex(function (p) { return p.id === +b.getAttribute('data-tirar'); });
        escolhidos.splice(i, 1);
        desenhar();
    });

    criarPesquisa(caixa.firstChild, {
        rotulo: 'Convidar pessoas',
        escondidos: function () { return escolhidos.map(function (p) { return p.id; }); },
        aoEscolher: function (p) { escolhidos.push(p); desenhar(); }
    });

    desenhar();
}
