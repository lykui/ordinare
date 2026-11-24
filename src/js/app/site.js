
(function () {
    'use strict';

    // ====================================
    // MODO CLARO / ESCURO
    // ====================================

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


    // ====================================
    // SELEÇÃO DO TIPO DE CONTA (Pessoal / Empresas)
    // ====================================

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


    // ====================================
    // REGISTO
    // ====================================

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


            toast.info(
                'O formulário está validado. O registo será ativado quando ligarmos o backend PHP e a base de dados.'
            );

        });

    }


    // ====================================
    // LOGIN
    // ====================================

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


    // ====================================
    // RECUPERAÇÃO DE PASSWORD
    // ====================================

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


    // ====================================
    // TERMOS E CONDIÇÕES
    // ====================================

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

})();
