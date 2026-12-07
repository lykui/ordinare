// ====================================
// API: todos os pedidos ao PHP passam por aqui, e as peças de HTML comuns.
// Carregar depois de sonner.js e antes dos outros ficheiros da aplicação.
// ====================================

'use strict';

var URL_API = 'src/controller/controller.php';
var ACOES_LEITURA = ['sessao', 'estado', 'contadores', 'inbox', 'procurar'];

// api('entrar', {login: ..}) -> Promise com "data"; em erro rejeita com Error(mensagem) e .status
function api(acao, dados) {

    if (window.location.protocol === 'file:') {
        return Promise.reject(new Error('Abre o site através do servidor PHP (ex.: http://localhost/ordinare/), não diretamente do disco.'));
    }

    var url = URL_API + '?acao=' + encodeURIComponent(acao);
    var opcoes = { credentials: 'same-origin', headers: {} };

    if (ACOES_LEITURA.indexOf(acao) > -1) {
        if (dados) url += '&' + new URLSearchParams(dados).toString();
    } else {
        opcoes.method = 'POST';
        opcoes.headers['X-Ordinare'] = '1';
        if (dados instanceof FormData) {
            opcoes.body = dados;
        } else {
            opcoes.headers['Content-Type'] = 'application/json';
            opcoes.body = JSON.stringify(dados || {});
        }
    }

    return fetch(url, opcoes).then(function (r) {
        return r.json().catch(function () {
            throw new Error('O servidor não respondeu como esperado. Confirma que o PHP está a correr.');
        }).then(function (j) {
            if (j.success) return j.data;
            var e = new Error(j.error && j.error.mensagem || 'Erro no servidor.');
            e.status = r.status;
            throw e;
        });
    });
}

function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
}

// Foto de perfil, ou a inicial do nome quando não há foto
function avatarHtml(pessoa, classe) {
    var cls = 'avatar' + (classe ? ' ' + classe : '');
    return pessoa.foto
        ? '<img class="' + cls + '" src="' + escHtml(pessoa.foto) + '" alt="">'
        : '<span class="' + cls + '" aria-hidden="true">' + escHtml(String(pessoa.nome || '?').trim().charAt(0).toUpperCase()) + '</span>';
}
