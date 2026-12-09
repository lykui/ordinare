// ====================================
// REGISTO (register.html)
// Cria a conta (sempre individual) e depois pergunta "Queres criar um grupo?".
// Precisa de: sonner.js, api.js, pesquisa.js
// ====================================

'use strict';

var registerForm = document.getElementById('register-form');
var usernameInput = document.getElementById('username');
var groupStep = document.getElementById('group-step');
var groupForm = document.getElementById('group-form');
var groupChoices = document.getElementById('group-choices');
var convidados = [];

api('sessao').then(function (s) {
    if (s) window.location.replace('index.html');
}).catch(function (e) { toast.error(e.message); });

// O @ já aparece no campo: não o deixa repetir
usernameInput.addEventListener('input', function () {
    var limpo = usernameInput.value.replace(/@/g, '').replace(/\s/g, '').toLowerCase();
    if (limpo !== usernameInput.value) usernameInput.value = limpo;
});

registerForm.addEventListener('submit', function (event) {

    event.preventDefault();

    if (!registerForm.reportValidity()) return;

    var password = document.getElementById('password').value;

    if (password !== document.getElementById('confirm-password').value) {
        toast.error('As palavras-passe não coincidem. Confirma os dois campos.');
        document.getElementById('confirm-password').focus();
        return;
    }

    var botao = registerForm.querySelector('.auth-submit');
    botao.disabled = true;

    // Todas as regras são verificadas no servidor
    api('registar', {
        nome: document.getElementById('fullname').value.trim(),
        username: usernameInput.value,
        email: document.getElementById('email').value.trim(),
        password: password
    }).then(mostrarPassoGrupo).catch(function (e) {
        toast.error(e.message);
        botao.disabled = false;
    });
});


// ---------- Passo "Queres criar um grupo?" ----------

function mostrarPassoGrupo() {

    registerForm.hidden = true;
    groupStep.hidden = false;
    document.getElementById('auth-switch').hidden = true;

    document.getElementById('auth-eyebrow').textContent = 'Conta criada';
    document.getElementById('auth-title').textContent = 'Queres criar um grupo?';
    document.getElementById('auth-subtitle').textContent =
        'Um grupo serve para gerir dinheiro com outras pessoas: casal, família ou colegas de casa. Podes fazê-lo agora ou mais tarde.';

    toast.success('Conta criada com sucesso.');

    document.getElementById('group-create-choice').focus();
}

document.getElementById('group-create-choice').addEventListener('click', function () {
    groupChoices.hidden = true;
    groupForm.hidden = false;
    escolherPessoas(document.getElementById('group-members'), convidados);
    document.getElementById('group-name').focus();
});

document.getElementById('group-back').addEventListener('click', function () {
    groupForm.hidden = true;
    groupChoices.hidden = false;
});

document.getElementById('group-skip').addEventListener('click', function () {
    window.location.href = 'dashboard.html';
});

groupForm.addEventListener('submit', function (event) {

    event.preventDefault();

    api('grupo_criar', {
        nome: document.getElementById('group-name').value.trim(),
        tipo: groupForm.querySelector('input[name="group_type"]:checked').value,
        convidados: convidados.map(function (p) { return p.id; })
    }).then(function (g) {
        window.location.href = 'dashboard.html?tab=conjunto&grupo=' + g.id;
    }).catch(function (e) { toast.error(e.message); });
});


// ---------- Termos e condições ----------

document.getElementById('terms-link').addEventListener('click', function (event) {
    event.preventDefault();
    toast.info('Os termos e condições serão definidos na fase de finalização do projeto.');
});
