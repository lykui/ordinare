// ====================================
// REGISTO (register.html)
// Escolha do tipo de conta, validação do formulário, passo "Queres criar um grupo?"
// e envio para o dashboard. Precisa de: sonner.js (toast)
// ====================================

'use strict';

// ---------- Tipo de conta (Pessoal / Empresas) ----------

var accountPicker = document.getElementById('account-picker');
var registerFormEl = document.getElementById('register-form');

// Domínios de e-mail pessoal: não são aceites em contas de empresa
var FREE_EMAIL_DOMAINS = [
    'gmail.com', 'googlemail.com', 'hotmail.com', 'hotmail.pt',
    'outlook.com', 'outlook.pt', 'live.com', 'live.com.pt', 'msn.com',
    'yahoo.com', 'yahoo.pt', 'ymail.com', 'icloud.com', 'me.com',
    'mac.com', 'aol.com', 'proton.me', 'protonmail.com', 'gmx.com',
    'mail.com', 'sapo.pt', 'netcabo.pt', 'clix.pt', 'iol.pt',
    'zoho.com', 'yandex.com'
];

function isBusinessEmail(email) {

    var parts = email.trim().toLowerCase().split('@');

    if (parts.length !== 2 || !parts[1]) return false;

    return FREE_EMAIL_DOMAINS.indexOf(parts[1]) === -1;
}

function showAccountForm(type) {

    var isBusiness = type === 'business';

    document.getElementById('account-type').value = type;

    document.getElementById('account-selected-name').textContent =
        isBusiness ? 'Empresas' : 'Pessoal';

    document.getElementById('auth-subtitle').textContent =
        isBusiness
            ? 'Preenche os dados para criar o espaço financeiro da tua empresa.'
            : 'Preenche os dados para preparar o teu espaço financeiro.';

    // Campos específicos de empresa
    var businessNameField = document.getElementById('business-name-field');
    var businessName = document.getElementById('business-name');

    businessNameField.hidden = !isBusiness;
    businessName.required = isBusiness;

    document.getElementById('fullname-label').textContent =
        isBusiness ? 'Nome do responsável' : 'Nome completo';

    document.getElementById('email-label').textContent =
        isBusiness ? 'E-mail da empresa' : 'E-mail';

    var email = document.getElementById('email');

    email.placeholder =
        isBusiness ? 'nome@empresa.pt' : 'nome@exemplo.com';

    document.getElementById('email-hint').hidden = !isBusiness;

    email.classList.remove('is-invalid');

    // Trocar cards pelo formulário
    accountPicker.hidden = true;
    registerFormEl.hidden = false;

    (isBusiness ? businessName : document.getElementById('fullname')).focus();
}

function showAccountPicker() {

    registerFormEl.hidden = true;
    accountPicker.hidden = false;

    document.getElementById('account-type').value = '';

    document.getElementById('auth-subtitle').textContent =
        'Escolhe o tipo de conta que melhor se adapta a ti.';
}

if (accountPicker) {

    accountPicker.querySelectorAll('[data-account]')
        .forEach(function (card) {

            card.addEventListener('click', function () {
                showAccountForm(card.getAttribute('data-account'));
            });

        });

    document.getElementById('account-change')
        .addEventListener('click', showAccountPicker);
}


// ---------- Nome de utilizador (@) ----------

// O nome de utilizador começa sempre por @ (no futuro serve para procurar
// pessoas e adicioná-las a um grupo). Aqui fica guardado já com o @.
function lerUsername(texto) {
    var u = String(texto || '').trim().toLowerCase().replace(/^@+/, '');
    return /^[a-z0-9._]{3,20}$/.test(u) ? '@' + u : '';
}

var usernameInput = document.getElementById('username');

if (usernameInput && registerFormEl) {
    // Quem escrever o @ não fica com ele repetido (o @ já aparece no campo)
    usernameInput.addEventListener('input', function () {
        var limpo = usernameInput.value.replace(/@/g, '').replace(/\s/g, '');
        if (limpo !== usernameInput.value) usernameInput.value = limpo;
        usernameInput.classList.remove('is-invalid');
    });
}


// ---------- Ir para o dashboard ----------

// Os dados do registo vão no endereço e é o dashboard que os grava (dados.js).
// Com os ficheiros abertos do disco (file://), o Chrome às vezes perde o que
// uma página grava no localStorage mesmo antes de mudar de página.

var registoAtual = null;

function irParaDashboard(pagina, extra) {

    var q = new URLSearchParams(extra || {});

    if (registoAtual) {
        q.set('registo', '1');
        q.set('nome', registoAtual.nome);
        q.set('username', registoAtual.username);
        q.set('conta', registoAtual.tipo);
        if (registoAtual.empresa) q.set('empresa', registoAtual.empresa);
    }

    window.location.href = pagina + '?' + q.toString();
}


// ---------- Formulário de registo ----------

var registerForm =
    document.getElementById('register-form');

if (registerForm) {

    registerForm.addEventListener('submit', function (event) {

        event.preventDefault();

        if (!registerForm.reportValidity()) return;

        var accountType =
            document.getElementById('account-type').value;

        var emailInput = document.getElementById('email');

        emailInput.classList.remove('is-invalid');

        if (accountType === 'business' &&
            !isBusinessEmail(emailInput.value)) {

            emailInput.classList.add('is-invalid');

            toast.error(
                'Para criar uma conta de empresa precisas de um e-mail empresarial (ex.: nome@empresa.pt).'
            );

            emailInput.focus();

            return;
        }

        var username = lerUsername(usernameInput.value);

        usernameInput.classList.remove('is-invalid');

        if (!username) {

            usernameInput.classList.add('is-invalid');

            toast.error(
                'O nome de utilizador deve ter 3 a 20 caracteres: letras, números, ponto ou _ (sem espaços).'
            );

            usernameInput.focus();

            return;
        }

        var password =
            document.getElementById('password').value;

        var confirmation =
            document.getElementById('confirm-password').value;


        if (password !== confirmation) {

            toast.error(
                'As palavras-passe não coincidem. Confirma os dois campos.'
            );

            document.getElementById('confirm-password').focus();

            return;
        }


        if (password.length < 8) {

            toast.warning(
                'A palavra-passe deve ter pelo menos 8 caracteres.'
            );

            return;
        }


        // Sem backend: o "registo" fica guardado no browser
        // (nunca guardamos a palavra-passe).
        registoAtual = {
            nome: document.getElementById('fullname').value.trim(),
            username: username,
            email: emailInput.value.trim(),
            tipo: accountType,
            empresa: accountType === 'business'
                ? document.getElementById('business-name').value.trim()
                : ''
        };

        if (accountType === 'business') {
            toast.success('Conta da empresa criada com sucesso.');
            window.setTimeout(function () {
                irParaDashboard('dashboard-b.html');
            }, 700);
            return;
        }

        mostrarPassoGrupo();

    });

}


// ---------- Passo "Queres criar um grupo?" (só contas pessoais) ----------

var groupStep = document.getElementById('group-step');
var groupForm = document.getElementById('group-form');
var groupChoices = document.getElementById('group-choices');

function mostrarPassoGrupo() {

    accountPicker.hidden = true;
    registerFormEl.hidden = true;
    groupStep.hidden = false;
    document.getElementById('auth-switch').hidden = true;

    document.getElementById('auth-eyebrow').textContent = 'Conta criada';
    document.getElementById('auth-title').textContent = 'Queres criar um grupo?';
    document.getElementById('auth-subtitle').textContent =
        'Um grupo serve para gerir dinheiro com outras pessoas: casal, família ou colegas de casa. Podes fazê-lo agora ou mais tarde.';

    toast.success('Conta criada com sucesso.');

    document.getElementById('group-create-choice').focus();
}

if (groupStep) {

    document.getElementById('group-create-choice')
        .addEventListener('click', function () {
            groupChoices.hidden = true;
            groupForm.hidden = false;
            document.getElementById('group-name').focus();
        });

    document.getElementById('group-back')
        .addEventListener('click', function () {
            groupForm.hidden = true;
            groupChoices.hidden = false;
        });

    document.getElementById('group-skip')
        .addEventListener('click', function () {
            irParaDashboard('dashboard.html');
        });

    groupForm.addEventListener('submit', function (event) {

        event.preventDefault();

        var nome = document.getElementById('group-name').value.trim();

        if (!nome) {
            toast.error('Dá um nome ao grupo.');
            document.getElementById('group-name').focus();
            return;
        }

        // O grupo é criado pelo dashboard: assim não depende de o browser já ter
        // gravado o localStorage desta página (com ficheiros abertos do disco, às vezes ainda não gravou)
        irParaDashboard('dashboard.html', {
            tab: 'conjunto',
            novoGrupo: nome,
            membros: document.getElementById('group-members').value,
            tipo: groupForm.querySelector('input[name="group_type"]:checked').value
        });
    });
}


// ---------- Termos e condições ----------

var termsLink =
    document.getElementById('terms-link');

if (termsLink) {

    termsLink.addEventListener('click', function (event) {

        event.preventDefault();

        toast.info(
            'Os termos e condições serão definidos na fase de finalização do projeto.'
        );

    });

}
