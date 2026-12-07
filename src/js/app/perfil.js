// ====================================
// DEFINIÇÕES (perfil.html): foto, dados pessoais e palavra-passe.
// Precisa de: sonner.js, utils.js, api.js, conta-menu.js
// ====================================

'use strict';

var eu = null;

function campo(id) { return document.getElementById(id); }

function carregarPerfil() {
    return api('sessao').then(function (s) {

        if (!s) { window.location.replace('login.html'); return; }

        eu = s.utilizador;
        menuConta(campo('menu-conta'), eu, s.contadores);

        campo('perfil-avatar').innerHTML = avatarHtml(eu, 'avatar-perfil');
        campo('foto-remover').hidden = !eu.foto;
        campo('nome').value = eu.nome;
        campo('username').value = '@' + eu.username;
        campo('email').value = eu.email;
        campo('saldo-inicial').value = String(eu.saldoInicial).replace('.', ',');
        campo('limite').value = String(eu.limiteSaldoBaixo).replace('.', ',');
        campo('password-email').value = '';
        campo('password-email-campo').hidden = true;

    }).catch(function (e) { toast.error(e.message); });
}

function enviar(acao, corpo, mensagem) {
    return api(acao, corpo).then(function () {
        toast.success(mensagem);
        return carregarPerfil().then(function () { return true; });
    }).catch(function (e) { toast.error(e.message); });
}

campo('email').addEventListener('input', function () {
    campo('password-email-campo').hidden = !eu || this.value.trim().toLowerCase() === eu.email;
});

campo('foto').addEventListener('change', function () {
    var ficheiro = this.files[0];
    this.value = '';
    if (!ficheiro) return;
    if (ficheiro.size > 2 * 1024 * 1024) return toast.error('A imagem não pode passar de 2 MB.');

    var f = new FormData();
    f.append('foto', ficheiro);
    enviar('foto_enviar', f, 'Foto atualizada.');
});

campo('foto-remover').addEventListener('click', function () {
    enviar('foto_remover', {}, 'Foto removida.');
});

campo('dados-form').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!this.reportValidity()) return;

    enviar('perfil_guardar', {
        nome: campo('nome').value,
        email: campo('email').value,
        password: campo('password-email').value,
        saldo_inicial: lerValor(campo('saldo-inicial').value),
        limite_saldo_baixo: lerValor(campo('limite').value)
    }, 'Alterações guardadas.');
});

campo('password-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var form = this;
    if (!form.reportValidity()) return;
    if (campo('nova').value !== campo('repetir').value) return toast.error('As palavras-passe novas não coincidem.');

    enviar('password_alterar', { atual: campo('atual').value, nova: campo('nova').value }, 'Palavra-passe alterada.')
        .then(function (ok) { if (ok) form.reset(); });
});

carregarPerfil();
