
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
    // DADOS DE DEMONSTRAÇÃO (localStorage)
    // Sem backend: tudo fica guardado no browser.
    // Para recomeçar, apagar as chaves 'ordinare-dados' e 'ordinare-utilizador'.
    // ====================================

    var CHAVE_DADOS = 'ordinare-dados';
    var CHAVE_UTILIZADOR = 'ordinare-utilizador';

    var CATEGORIAS_GRUPO = {
        income: ['Contribuição', 'Outros'],
        expense: ['Habitação', 'Alimentação', 'Contas', 'Subscrições', 'Lazer', 'Outras']
    };

    function lerJSON(chave) {
        try { return JSON.parse(localStorage.getItem(chave)); } catch (e) { return null; }
    }

    function guardarJSON(chave, valor) {
        try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* modo privado, etc. */ }
    }

    function lerUtilizador() {
        return lerJSON(CHAVE_UTILIZADOR) || {};
    }

    // Primeiro nome de quem está registado (ou "Tu" se ainda não houver registo)
    function meuNome() {
        var u = lerUtilizador();
        return u.nome ? u.nome.trim().split(/\s+/)[0] : 'Tu';
    }

    // Tudo começa a zero: sem saldo, sem transações, sem grupos.
    // versao 2: os dados de exemplo das versões anteriores deixam de ser usados.
    function dadosIniciais() {
        return {
            versao: 2,
            proximoId: 100,

            single: {
                name: 'Conta pessoal',
                open: 0,
                cats: {
                    income: ['Salário', 'Freelance', 'Outros'],
                    expense: ['Habitação', 'Alimentação', 'Transportes', 'Lazer', 'Saúde', 'Outras']
                },
                bud: {},
                goals: [],
                tx: []
            },

            grupos: [],

            // Uma conta de empresa pode ter várias empresas
            empresas: [empresaNova(1, lerUtilizador().empresa || 'A minha empresa', 0)],
            empresaAtiva: 1
        };
    }

    function lerDados() {
        var dados = lerJSON(CHAVE_DADOS);
        if (!dados || dados.versao !== 2) return dadosIniciais();
        dados.grupos.forEach(normalizarGrupo);
        migrarDatas(dados.single.tx);
        dados.grupos.forEach(function (g) { migrarDatas(g.tx); migrarDatas(g.acertos); });
        // Versões antigas tinham uma só empresa (dados.empresa); a mais antiga nem tinha lista
        if (!dados.empresas) {
            var antiga = dados.empresa && dados.empresa.lista ? dados.empresa : empresaNova(1, '', 0);
            antiga.id = antiga.id || 1;
            antiga.nome = antiga.nome || lerUtilizador().empresa || 'A minha empresa';
            dados.empresas = [antiga];
            dados.empresaAtiva = antiga.id;
            delete dados.empresa;
        }
        return dados;
    }

    function guardarDados(dados) {
        guardarJSON(CHAVE_DADOS, dados);
    }

    function novoId(dados) {
        return dados.proximoId++;
    }

    // ---------- Datas (guardadas como texto AAAA-MM-DD no localStorage) ----------

    function hojeData() {
        var d = new Date();
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }

    function dataParaTexto(d) {
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function textoParaData(t) {
        var p = String(t).split('-').map(Number);
        return new Date(p[0], p[1] - 1, p[2]);
    }

    // Lê um valor escrito à portuguesa: "20000", "20.000", "20 000", "1.500,50", "12,5", "20.5"
    function lerValor(v) {

        var t = String(v == null ? '' : v).trim().replace(/[\s\u00a0€]/g, '');
        if (!t) return 0;

        var ponto = t.indexOf('.') > -1, virgula = t.indexOf(',') > -1;

        if (ponto && virgula) {
            // o último separador é o das casas decimais
            t = t.lastIndexOf(',') > t.lastIndexOf('.')
                ? t.replace(/\./g, '').replace(',', '.')
                : t.replace(/,/g, '');
        } else if (virgula) {
            t = t.split(',').length > 2 ? t.replace(/,/g, '') : t.replace(',', '.');
        } else if (ponto && /^-?\d{1,3}(\.\d{3})+$/.test(t)) {
            // "20.000" ou "1.250.000": o ponto separa os milhares
            t = t.replace(/\./g, '');
        }

        var n = parseFloat(t);
        return isFinite(n) ? n : 0;
    }

    var MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    var MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

    // Dia n do mês atual, sem passar de hoje (usado nos dados de exemplo)
    function dataEsteMes(n) {
        var h = hojeData();
        return dataParaTexto(new Date(h.getFullYear(), h.getMonth(), Math.min(n, h.getDate())));
    }

    // "8 nov"
    function dataCurta(texto) {
        var d = textoParaData(texto);
        return d.getDate() + ' ' + MESES_CURTOS[d.getMonth()];
    }

    function eDesteMes(texto) {
        var d = textoParaData(texto), h = hojeData();
        return d.getFullYear() === h.getFullYear() && d.getMonth() === h.getMonth();
    }

    // Versões antigas guardavam só o dia do mês (d: 8). Passa a ser uma data completa.
    function migrarDatas(lista) {
        (lista || []).forEach(function (x) {
            if (!x.data) x.data = dataEsteMes(x.d || 1);
            delete x.d;
        });
    }

    // A mesma data k meses depois (dia 31 passa a ser o último dia do mês, se for preciso)
    function mesSeguinte(d, k) {
        var ultimo = new Date(d.getFullYear(), d.getMonth() + k + 1, 0).getDate();
        return new Date(d.getFullYear(), d.getMonth() + k, Math.min(d.getDate(), ultimo));
    }

    // Empresa vazia: cada movimento terá tipo 'in' (entrada) ou 'out' (saída),
    // base = valor sem IVA e iva = taxa em %.
    function empresaNova(id, nome, saldoInicial) {
        return {
            id: id,
            nome: nome,
            inicial: saldoInicial || 0,
            seqFatura: { ano: hojeData().getFullYear(), n: 0 },
            lista: []
        };
    }


    // Tipos de grupo:
    //  'dividir' -> cada um paga despesas e calcula-se quem deve a quem (colegas de casa, viagens)
    //  'caixa'   -> cada um mete uma quota mensal e as despesas saem da caixa (casal, família)
    var TIPOS_GRUPO = {
        dividir: 'Dividir despesas',
        caixa: 'Caixa comum'
    };

    // Garante que um grupo (mesmo guardado por uma versão antiga) tem todos os campos
    function normalizarGrupo(g) {
        g.tipo = g.tipo === 'caixa' ? 'caixa' : 'dividir';
        g.acertos = g.acertos || [];
        g.regra = g.regra || { mode: 'iguais', pct: {} };
        g.regra.pct = g.regra.pct || {};
        g.quota = g.quota || 0;
        return g;
    }

    // Percentagens iniciais iguais para todos (ex.: 3 pessoas -> 33,3 / 33,3 / 33,3)
    function pctIguais(membros) {
        var p = {}, v = Math.round(1000 / membros.length) / 10;
        membros.forEach(function (m) { p[m] = String(v).replace('.', ','); });
        return p;
    }

    // Cria um grupo vazio. Devolve { grupo } ou { erro }.
    // "membros" é texto com nomes separados por vírgulas; quem cria entra sempre como responsável.
    function criarGrupo(dados, nome, membros, tipo) {

        nome = (nome || '').trim();

        if (!nome) return { erro: 'Dá um nome ao grupo.' };

        var eu = meuNome();
        var lista = [eu];

        (membros || '').split(',').forEach(function (m) {
            m = m.trim();
            var repetido = lista.some(function (x) { return x.toLowerCase() === m.toLowerCase(); });
            if (m && !repetido) lista.push(m);
        });

        var grupo = normalizarGrupo({
            id: novoId(dados),
            name: nome,
            tipo: tipo,
            members: lista,
            responsavel: eu,
            open: 0,
            cats: CATEGORIAS_GRUPO,
            bud: {},
            goals: [],
            tx: [],
            regra: { mode: 'iguais', pct: pctIguais(lista) }
        });

        dados.grupos.push(grupo);

        return { grupo: grupo };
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
    // REGISTO -> DASHBOARD
    // Os dados do registo vão no endereço e é o dashboard que os grava.
    // Com os ficheiros abertos do disco (file://), o Chrome às vezes perde o que
    // uma página grava no localStorage mesmo antes de mudar de página.
    // ====================================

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

    // No dashboard: grava o registo que veio no endereço e limpa-o do endereço
    function aplicarRegistoDoEndereco() {

        var q = new URLSearchParams(window.location.search);

        if (q.get('registo') !== '1') return;

        guardarJSON(CHAVE_UTILIZADOR, {
            nome: q.get('nome') || '',
            username: q.get('username') || '',
            tipo: q.get('conta') || 'personal',
            empresa: q.get('empresa') || ''
        });

        // Conta nova começa com os dados de exemplo e sem grupos
        guardarDados(dadosIniciais());

        ['registo', 'nome', 'username', 'conta', 'empresa'].forEach(function (k) { q.delete(k); });

        try {
            history.replaceState(null, '', window.location.pathname.split('/').pop() + (q.toString() ? '?' + q.toString() : ''));
        } catch (err) { /* file:// em alguns browsers */ }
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


            // Sem backend: o "registo" fica guardado no browser
            // (nunca guardamos a palavra-passe).
            registoAtual = {
                nome: document.getElementById('fullname').value.trim(),
                username: document.getElementById('username').value.trim(),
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


    // ====================================
    // REGISTO: PASSO "QUERES CRIAR UM GRUPO?"
    // (só para contas pessoais)
    // ====================================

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


    // ====================================
    // DASHBOARD
    // dashboard.html   -> conta pessoal (tabs Single / Conjunto)
    // dashboard-b.html -> conta de empresa
    // ====================================

    var dashApp = document.getElementById('dash-app');

    if (dashApp) {
        initDashboard();
    }

    function initDashboard() {

        aplicarRegistoDoEndereco();

        if (dashApp.getAttribute('data-dash') === 'empresa') {
            initEmpresa();
            return;
        }

        // Últimos 6 meses, a acabar no mês atual (ex.: Jun ... Nov)
        var MESES = [];
        for (var mi = 5; mi >= 0; mi--) {
            var md = new Date(hojeData().getFullYear(), hojeData().getMonth() - mi, 1);
            MESES.push(MESES_CURTOS[md.getMonth()].charAt(0).toUpperCase() + MESES_CURTOS[md.getMonth()].slice(1));
        }
        var MES_ATUAL = MESES_LONGOS[hojeData().getMonth()] + ' de ' + hojeData().getFullYear();
        var PALETA = ['#7c3aed', '#3b82f6', '#a78bfa', '#60a5fa', '#c4b5fd', '#93c5fd'];

        var dados = lerDados();
        var url = new URLSearchParams(window.location.search);

        var estado = {
            // 'single' | 'conjunto'
            modo: url.get('tab') === 'conjunto' ? 'conjunto' : 'single',
            grupoId: +url.get('grupo') || null,
            vista: 'dash',
            aEditar: null,
            aCriarGrupo: false,
            filtro: { q: '', tipo: 'all' },
            chips: null,            // "Dividir entre" no formulário de despesa do grupo
            msgMembros: '', msgMembrosOk: false,
            confirmarApagar: false,  // segundo clique para apagar o grupo
            msgGrupo: '',            // mensagem do cartão "Grupo"
            avisoLista: '',          // mensagem na lista de grupos (ex.: depois de sair)
            msgCaixa: '', msgCaixaOk: false
        };

        // Vindo do registo com um grupo para criar (ver REGISTO: PASSO "QUERES CRIAR UM GRUPO?")
        if (url.get('novoGrupo')) {
            var novo = criarGrupo(dados, url.get('novoGrupo'), url.get('membros'), url.get('tipo'));
            if (novo.grupo) estado.grupoId = novo.grupo.id;
        }

        var graficos = [];
        var viewBox = document.getElementById('dash-view');


        // ---------- Utilitários ----------

        function fmt(n) {
            return new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' })
                .format(Math.round(n * 100) / 100);
        }

        function esc(s) {
            return String(s).replace(/[&<>"']/g, function (c) {
                return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
            });
        }

        function opcoes(lista, valor) {
            return lista.map(function (c) {
                return '<option' + (c === valor ? ' selected' : '') + '>' + esc(c) + '</option>';
            }).join('');
        }

        function pct(a, b) {
            return b > 0 ? Math.round(a / b * 100) : 0;
        }

        function iniciais(nome) {
            return esc(nome.trim().charAt(0).toUpperCase());
        }

        function grupoAtual() {
            return dados.grupos.filter(function (g) { return g.id === estado.grupoId; })[0] || null;
        }

        // A "conta" que está a ser vista: pessoal, grupo aberto ou empresa
        function conta() {
            if (estado.modo === 'conjunto') return grupoAtual();
            return dados.single;
        }

        function nomeConta() {
            var u = lerUtilizador();
            return conta().name;
        }

        // soMes: só as transações do mês atual (sem isso: desde sempre, para o saldo)
        function totais(d, soMes) {
            var i = 0, e = 0;
            (d || conta()).tx.forEach(function (t) {
                if (soMes && !eDesteMes(t.data)) return;
                if (t.type === 'income') i += t.amount; else e += t.amount;
            });
            return { i: i, e: e };
        }

        function porCategoria() {
            var o = {};
            conta().tx.forEach(function (t) {
                if (t.type === 'expense' && eDesteMes(t.data)) o[t.cat] = (o[t.cat] || 0) + t.amount;
            });
            return o;
        }

        // Rendimentos e despesas de cada um dos últimos 6 meses (o último é o mês atual)
        function ultimos6Meses(d) {
            var h = hojeData(), inc = [0, 0, 0, 0, 0, 0], exp = [0, 0, 0, 0, 0, 0];
            d.tx.forEach(function (t) {
                var td = textoParaData(t.data);
                var k = 5 - ((h.getFullYear() - td.getFullYear()) * 12 + h.getMonth() - td.getMonth());
                if (k < 0 || k > 5) return;
                if (t.type === 'income') inc[k] += t.amount; else exp[k] += t.amount;
            });
            return { inc: inc, exp: exp };
        }

        function maisRecente(a, b) {
            return a.data < b.data ? 1 : a.data > b.data ? -1 : b.id - a.id;
        }

        function barra(p, cor) {
            return '<div class="dash-track"><div class="dash-bar" style="width:' + Math.min(p, 100) +
                '%;background:' + cor + '"></div></div>';
        }

        function linhaTransacao(t, comAcoes) {
            var inc = t.type === 'income';
            var cls = inc ? 'is-income' : 'is-expense';

            return '<div class="dash-tx">' +
                '<div class="dash-tx-icon ' + cls + '"><i class="ti ' + (inc ? 'ti-arrow-down-left' : 'ti-arrow-up-right') + '" aria-hidden="true"></i></div>' +
                '<div class="dash-tx-body">' +
                    '<p class="dash-tx-desc">' + esc(t.desc) + '</p>' +
                    '<p class="dash-tx-meta">' + esc(t.cat) + ' · ' + dataCurta(t.data) + (t.by ? ' · ' + esc(t.by) : '') + '</p>' +
                '</div>' +
                '<span class="dash-tx-amount ' + cls + '">' + (inc ? '+' : '-') + fmt(t.amount) + '</span>' +
                (comAcoes
                    ? '<button type="button" class="dash-icon-btn" data-edit="' + t.id + '" aria-label="Editar ' + esc(t.desc) + '"><i class="ti ti-edit" aria-hidden="true"></i></button>' +
                      '<button type="button" class="dash-icon-btn is-danger" data-del="' + t.id + '" aria-label="Apagar ' + esc(t.desc) + '"><i class="ti ti-trash" aria-hidden="true"></i></button>'
                    : '') +
                '</div>';
        }


        // ---------- Gráficos (Chart.js) ----------

        function destruirGraficos() {
            graficos.forEach(function (c) { c.destroy(); });
            graficos = [];
        }

        function criarGraficos(inc, exp, cats) {

            destruirGraficos();

            if (!window.Chart) return;

            var cs = getComputedStyle(document.documentElement);
            var cor = function (n) { return cs.getPropertyValue(n).trim(); };

            Chart.defaults.color = cor('--ink-muted');
            Chart.defaults.font.size = 11;
            Chart.defaults.animation =
                matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 600 };

            graficos.push(new Chart(document.getElementById('dash-chart-meses'), {
                type: 'bar',
                data: {
                    labels: MESES,
                    datasets: [
                        { label: 'Rendimentos', data: inc, backgroundColor: cor('--chart'), borderRadius: 4, maxBarThickness: 20 },
                        { label: 'Despesas', data: exp, backgroundColor: cor('--chart-2'), borderRadius: 4, maxBarThickness: 20 }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + fmt(c.parsed.y); } } }
                    },
                    scales: {
                        x: { grid: { display: false }, border: { color: cor('--border') } },
                        y: {
                            grid: { color: cor('--border') },
                            border: { display: false },
                            beginAtZero: true,
                            suggestedMax: 100,
                            ticks: { precision: 0, callback: function (v) { return v >= 1000 ? (v / 1000) + 'k' : v; } }
                        }
                    }
                }
            }));

            var nomes = Object.keys(cats);
            if (!nomes.length) return;

            graficos.push(new Chart(document.getElementById('dash-chart-cats'), {
                type: 'doughnut',
                data: {
                    labels: nomes,
                    datasets: [{
                        data: nomes.map(function (k) { return cats[k]; }),
                        backgroundColor: PALETA,
                        borderColor: cor('--surface'),
                        borderWidth: 2
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '66%',
                    plugins: {
                        legend: { display: false },
                        tooltip: { callbacks: { label: function (c) { return c.label + ': ' + fmt(c.parsed); } } }
                    }
                }
            }));
        }


        // ---------- Vistas de uma conta ----------

        function vistaDashboard() {

            var d = conta(), s = totais(d, true), bc = porCategoria();
            var tudo = totais(d);
            var saldo = d.open + tudo.i - tudo.e;
            var taxa = s.i > 0 ? Math.round((s.i - s.e) / s.i * 100) : 0;

            var top = Object.keys(bc)
                .sort(function (a, b) { return bc[b] - bc[a]; })
                .slice(0, 6);

            var legenda = top.map(function (k, i) {
                return '<div class="dash-legend-row"><span class="dash-dot" style="background:' + PALETA[i] + '"></span>' +
                    '<span>' + esc(k) + '</span><span class="dash-muted">' + pct(bc[k], s.e) + '%</span></div>';
            }).join('');

            var objetivos = d.goals.slice(0, 2).map(function (g) {
                var p = pct(g.saved, g.target);
                return '<div class="dash-progress"><div class="dash-progress-head"><span>' + esc(g.name) + '</span>' +
                    '<span class="dash-muted">' + p + '%</span></div>' + barra(p, 'var(--chart)') + '</div>';
            }).join('');

            var recentes = d.tx.slice()
                .sort(maisRecente)
                .slice(0, 4)
                .map(function (t) { return linhaTransacao(t, false); })
                .join('');

            viewBox.innerHTML =
                '<div class="dash-view">' +
                '<div class="dash-grid dash-grid-4">' +
                    '<div class="dash-card dash-kpi-primary"><p class="dash-muted">Saldo atual</p><p class="dash-kpi-value">' + fmt(saldo) + '</p></div>' +
                    '<div class="dash-card"><p class="dash-muted dash-kpi-label"><i class="ti ti-arrow-down-left is-income" aria-hidden="true"></i> Rendimentos</p><p class="dash-kpi-value">' + fmt(s.i) + '</p></div>' +
                    '<div class="dash-card"><p class="dash-muted dash-kpi-label"><i class="ti ti-arrow-up-right is-expense" aria-hidden="true"></i> Despesas</p><p class="dash-kpi-value">' + fmt(s.e) + '</p></div>' +
                    '<div class="dash-card"><p class="dash-muted dash-kpi-label"><i class="ti ti-percentage is-accent" aria-hidden="true"></i> ' + 'Taxa de poupança' + '</p><p class="dash-kpi-value">' + taxa + '%</p></div>' +
                '</div>' +

                '<div class="dash-grid dash-grid-charts">' +
                    '<div class="dash-card">' +
                        '<div class="dash-card-head"><p class="dash-card-title">Últimos 6 meses</p>' +
                            '<div class="dash-legend dash-legend-inline">' +
                                '<span class="dash-legend-row"><span class="dash-dot" style="background:var(--chart)"></span>Rendimentos</span>' +
                                '<span class="dash-legend-row"><span class="dash-dot" style="background:var(--chart-2)"></span>Despesas</span>' +
                            '</div>' +
                        '</div>' +
                        '<div class="dash-chart"><canvas id="dash-chart-meses" role="img" aria-label="Gráfico de barras de rendimentos e despesas dos últimos seis meses"></canvas></div>' +
                    '</div>' +
                    '<div class="dash-card"><p class="dash-card-title">Despesas por categoria</p>' +
                        (top.length
                            ? '<div class="dash-chart dash-chart-donut"><canvas id="dash-chart-cats" role="img" aria-label="Gráfico circular das despesas por categoria"></canvas></div><div class="dash-legend">' + legenda + '</div>'
                            : '<p class="dash-muted">Sem despesas neste mês.</p>') +
                    '</div>' +
                '</div>' +

                '<div class="dash-grid">' +
                    '<div class="dash-card dash-card-list"><p class="dash-card-title">Últimas transações</p>' +
                        (recentes || '<p class="dash-muted" style="padding-bottom:10px">Ainda não há transações.</p>') + '</div>' +
                    '<div class="dash-card"><p class="dash-card-title">Objetivos</p>' +
                        (objetivos || '<p class="dash-muted" style="margin-bottom:10px">Ainda não há objetivos.</p>') +
                        '<button type="button" class="dash-btn dash-btn-soft" data-view="goals">Ver objetivos</button>' +
                    '</div>' +
                '</div>' +
                '</div>';

            var cats = {};
            top.forEach(function (k) { cats[k] = bc[k]; });

            var serie = ultimos6Meses(d);
            criarGraficos(serie.inc, serie.exp, cats);
        }

        function listaTransacoes() {

            var q = estado.filtro.q.toLowerCase();

            var lista = conta().tx
                .filter(function (t) {
                    return (estado.filtro.tipo === 'all' || t.type === estado.filtro.tipo) &&
                        (!q || (t.desc + ' ' + t.cat).toLowerCase().indexOf(q) > -1);
                })
                .sort(maisRecente);

            document.getElementById('dash-tx-list').innerHTML = lista.length
                ? lista.map(function (t) { return linhaTransacao(t, true); }).join('')
                : '<p class="dash-muted" style="padding:12px 0">Nenhuma transação encontrada.</p>';
        }

        function vistaTransacoes() {

            var d = conta();
            var e = estado.aEditar ? d.tx.filter(function (t) { return t.id === estado.aEditar; })[0] : null;
            var tipo = e ? e.type : 'expense';
            var f = estado.filtro;

            viewBox.innerHTML =
                '<div class="dash-view">' +
                '<div class="dash-card" style="margin-bottom:14px">' +
                    '<p class="dash-card-title">' + (e ? 'Editar transação' : 'Nova transação') + '</p>' +
                    '<div class="dash-form-row">' +
                        '<select id="f-type" aria-label="Tipo">' +
                            '<option value="expense"' + (tipo === 'expense' ? ' selected' : '') + '>Despesa</option>' +
                            '<option value="income"' + (tipo === 'income' ? ' selected' : '') + '>Rendimento</option>' +
                        '</select>' +
                        '<input id="f-desc" class="dash-grow" placeholder="Ex.: Supermercado" maxlength="40" aria-label="Descrição" value="' + (e ? esc(e.desc) : '') + '">' +
                        '<select id="f-cat" aria-label="Categoria">' + opcoes(d.cats[tipo], e && e.cat) + '</select>' +
                        (d.members ? '<select id="f-by" aria-label="Pago por">' + opcoes(d.members, e && e.by) + '</select>' : '') +
                        '<input id="f-amt" placeholder="0,00" inputmode="decimal" aria-label="Valor em euros" style="width:84px" value="' + (e ? String(e.amount).replace('.', ',') : '') + '">' +
                        '<input type="date" id="f-date" aria-label="Data" value="' + (e ? e.data : hoje()) + '">' +
                        '<button type="button" class="dash-btn" id="f-add"><i class="ti ti-' + (e ? 'check' : 'plus') + '" aria-hidden="true"></i>' + (e ? 'Guardar' : 'Adicionar') + '</button>' +
                        (e ? '<button type="button" class="dash-btn dash-btn-muted" id="f-cancel">Cancelar</button>' : '') +
                    '</div>' +
                    '<p id="f-err" class="dash-error" role="alert"></p>' +
                '</div>' +

                '<div class="dash-card dash-card-list">' +
                    '<div class="dash-form-row" style="margin-bottom:4px">' +
                        '<input id="f-q" class="dash-grow" placeholder="Pesquisar" aria-label="Pesquisar" value="' + esc(f.q) + '">' +
                        '<select id="f-filter" aria-label="Filtrar">' +
                            '<option value="all">Todas</option>' +
                            '<option value="income"' + (f.tipo === 'income' ? ' selected' : '') + '>Rendimentos</option>' +
                            '<option value="expense"' + (f.tipo === 'expense' ? ' selected' : '') + '>Despesas</option>' +
                        '</select>' +
                    '</div>' +
                    '<div id="dash-tx-list"></div>' +
                '</div>' +
                '</div>';

            listaTransacoes();
        }

        function vistaOrcamentos() {

            var d = conta(), bc = porCategoria(), totalLimite = 0, totalGasto = 0;

            var linhas = d.cats.expense.map(function (c) {

                var limite = d.bud[c] || 0, gasto = bc[c] || 0, p = pct(gasto, limite);
                totalLimite += limite;
                totalGasto += gasto;

                var st = !limite ? ['Sem limite', 'var(--ink-muted)']
                    : p > 100 ? ['Excedido', 'var(--expense)']
                    : p >= 80 ? ['Quase no limite', 'var(--warning)']
                    : ['Dentro do limite', 'var(--income)'];

                return '<div class="dash-budget-row"><div class="dash-budget-head">' +
                    '<span class="dash-budget-name">' + esc(c) + '</span>' +
                    '<span style="font-size:11px;color:' + st[1] + '">' + st[0] + '</span>' +
                    '<span class="dash-muted">' + fmt(gasto) + ' de</span>' +
                    '<input inputmode="decimal" data-limit="' + esc(c) + '" value="' + String(limite).replace('.', ',') + '" aria-label="Limite de ' + esc(c) + '">' +
                    '</div>' + barra(p, st[1]) + '</div>';
            }).join('');

            // Disponível = o dinheiro que está na conta (o mesmo que o "Saldo atual" do dashboard)
            var tudo = totais(d);
            var disponivel = d.open + tudo.i - tudo.e;

            viewBox.innerHTML =
                '<div class="dash-view">' +
                '<div class="dash-grid dash-grid-4">' +
                    '<div class="dash-card"><p class="dash-muted">Orçamentado</p><p class="dash-kpi-value">' + fmt(totalLimite) + '</p></div>' +
                    '<div class="dash-card"><p class="dash-muted">Gasto</p><p class="dash-kpi-value">' + fmt(totalGasto) + '</p></div>' +
                    '<div class="dash-card"><p class="dash-muted">Disponível</p><p class="dash-kpi-value ' + (disponivel < 0 ? 'is-expense' : 'is-income') + '">' + fmt(disponivel) + '</p></div>' +
                '</div>' +
                '<div class="dash-card" style="padding-top:4px;padding-bottom:4px">' +
                    '<p class="dash-muted" style="padding-top:8px">Altera um limite para ver o estado a atualizar.</p>' + linhas +
                '</div>' +
                '</div>';
        }

        function vistaObjetivos() {

            var cartoes = conta().goals.map(function (g) {

                var p = pct(g.saved, g.target);

                return '<div class="dash-card">' +
                    '<div class="dash-goal-head"><span class="dash-goal-name">' + esc(g.name) + '</span><span class="dash-goal-pct">' + p + '%</span></div>' +
                    barra(p, p >= 100 ? 'var(--income)' : 'var(--chart)') +
                    '<p class="dash-muted" style="margin:6px 0 10px">' + fmt(g.saved) + ' de ' + fmt(g.target) +
                        (p >= 100 ? ' · Concluído' : ' · faltam ' + fmt(g.target - g.saved)) + '</p>' +
                    '<div class="dash-form-row">' +
                        '<input inputmode="decimal" id="gc' + g.id + '" placeholder="Valor" aria-label="Contribuição para ' + esc(g.name) + '" style="width:96px">' +
                        '<button type="button" class="dash-btn" data-contrib="' + g.id + '">Contribuir</button>' +
                    '</div>' +
                    '</div>';
            }).join('');

            viewBox.innerHTML =
                '<div class="dash-view">' +
                (cartoes ? '<div class="dash-grid">' + cartoes + '</div>' : '') +
                '<div class="dash-card"><p class="dash-card-title">Novo objetivo</p>' +
                    '<div class="dash-form-row">' +
                        '<input id="g-name" class="dash-grow" placeholder="Ex.: Computador novo" maxlength="40" aria-label="Nome do objetivo">' +
                        '<input id="g-target" inputmode="decimal" placeholder="Meta (€)" aria-label="Valor da meta" style="width:110px">' +
                        '<button type="button" class="dash-btn" id="g-add"><i class="ti ti-plus" aria-hidden="true"></i>Criar</button>' +
                    '</div>' +
                    '<p id="g-err" class="dash-error" role="alert"></p>' +
                '</div>' +
                '</div>';
        }

        // ---------- Aba "Membros" de um grupo ----------

        function num(v) {
            return lerValor(v);
        }

        function r2(n) {
            return Math.round(n * 100) / 100;
        }

        function hoje() {
            return dataParaTexto(hojeData());
        }

        function souResponsavel(d) {
            return meuNome() === d.responsavel;
        }

        // Dividir despesas: quanto cada um pagou, a sua parte, o saldo e quem paga a quem
        function calcAcertos(d) {

            var pago = {}, parte = {}, saldo = {};

            d.members.forEach(function (m) { pago[m] = 0; parte[m] = 0; });

            d.tx.forEach(function (t) {

                if (t.type !== 'expense') return;

                var parts = (t.parts || d.members).filter(function (p) { return p in parte; });
                if (!parts.length) return;

                var soma = parts.reduce(function (s, p) { return s + num(d.regra.pct[p]); }, 0);

                parts.forEach(function (p) {
                    parte[p] += d.regra.mode === 'percent' && soma > 0
                        ? t.amount * num(d.regra.pct[p]) / soma
                        : t.amount / parts.length;
                });

                if (t.by in pago) pago[t.by] += t.amount;
            });

            d.members.forEach(function (m) { saldo[m] = pago[m] - parte[m]; });

            d.acertos.forEach(function (a) {
                if (a.from in saldo) saldo[a.from] += a.amount;
                if (a.to in saldo) saldo[a.to] -= a.amount;
            });

            // Quem deve paga a quem tem a receber
            var devedores = [], credores = [];

            d.members.forEach(function (m) {
                var v = r2(saldo[m]);
                if (v < 0) devedores.push({ m: m, v: -v });
                if (v > 0) credores.push({ m: m, v: v });
            });

            var pagamentos = [];

            devedores.forEach(function (dv) {
                credores.forEach(function (cr) {
                    var v = r2(Math.min(dv.v, cr.v));
                    if (v >= .01) {
                        pagamentos.push({ from: dv.m, to: cr.m, v: v });
                        dv.v -= v;
                        cr.v -= v;
                    }
                });
            });

            return { pago: pago, parte: parte, saldo: saldo, pagamentos: pagamentos };
        }

        // Caixa comum: quota de cada membro e quanto já contribuiu
        function quotaDe(d, m) {
            var soma = d.members.reduce(function (s, x) { return s + num(d.regra.pct[x]); }, 0);
            if (d.regra.mode !== 'prop' || soma <= 0) return d.quota / (d.members.length || 1);
            return d.quota * num(d.regra.pct[m]) / soma;
        }

        function contribuiuCaixa(d, m) {
            return d.tx
                .filter(function (t) { return t.type === 'income' && t.by === m && eDesteMes(t.data); })
                .reduce(function (s, t) { return s + t.amount; }, 0);
        }

        // Porque é que um membro não pode sair do grupo ('' = pode)
        function bloqueioRemover(d, m) {

            if (m === d.responsavel) return 'passa primeiro o papel de responsável a outra pessoa.';

            if (d.tipo === 'caixa') {
                return d.tx.some(function (t) { return t.by === m; }) ? m + ' tem movimentos na caixa este mês.' : '';
            }

            var c = calcAcertos(d);
            if (Math.abs(c.saldo[m]) >= .005) return m + ' ainda tem contas por acertar.';
            if (c.pago[m] > 0 || c.parte[m] > 0) return m + ' faz parte de despesas deste mês.';
            return '';
        }

        function controloSeg(attr, atual, opcoes, bloqueado) {
            return '<div class="dash-seg" role="group">' + opcoes.map(function (o) {
                return '<button type="button" ' + attr + '="' + o[0] + '" aria-pressed="' + (o[0] === atual) + '"' +
                    (o[0] === atual ? ' class="is-active"' : '') + (bloqueado ? ' disabled' : '') + '>' + o[1] + '</button>';
            }).join('') + '</div>';
        }

        function linhasPercentagem(d, bloqueado) {

            var soma = d.members.reduce(function (s, m) { return s + num(d.regra.pct[m]); }, 0);
            var ok = Math.abs(soma - 100) < .5;

            return d.members.map(function (m) {
                return '<label class="dash-pct-row"><span>' + esc(m) + '</span>' +
                    '<input inputmode="decimal" data-pct="' + esc(m) + '" value="' + esc(d.regra.pct[m] == null ? '0' : d.regra.pct[m]) + '"' +
                    (bloqueado ? ' disabled' : '') + ' aria-label="Percentagem de ' + esc(m) + '"><span class="dash-muted">%</span></label>';
            }).join('') +
            '<p class="dash-msg ' + (ok ? 'is-income' : 'is-warning') + '">' +
                (ok ? 'Soma: 100%' : 'Soma: ' + String(r2(soma)).replace('.', ',') + '%. Devia dar 100%; os valores são ajustados na proporção.') +
            '</p>';
        }

        function cartaoMembros(d) {

            var gere = souResponsavel(d), eu = meuNome();

            var linhas = d.members.map(function (m) {

                var bloq = bloqueioRemover(d, m);

                return '<div class="dash-tx">' +
                    '<span class="dash-avatar">' + iniciais(m) + '</span>' +
                    '<span class="dash-tx-body">' + esc(m) + (m === eu ? ' <span class="dash-muted">(tu)</span>' : '') + '</span>' +
                    (m === d.responsavel
                        ? '<span class="dash-pill">Responsável</span>'
                        : gere
                            ? '<button type="button" class="dash-link-btn" data-resp="' + esc(m) + '">Tornar responsável</button>' +
                              '<button type="button" class="dash-link-btn ' + (bloq ? 'is-off' : 'is-danger') + '" data-rem="' + esc(m) + '" title="' + esc(bloq || 'Remover do grupo') + '">Remover</button>'
                            : '') +
                    '</div>';
            }).join('');

            return '<section class="dash-card dash-card-list">' +
                '<div class="dash-card-head"><p class="dash-card-title">Membros</p>' +
                    '<span class="dash-muted">' + (gere ? 'És o responsável: podes gerir os membros' : 'Só ' + esc(d.responsavel) + ' (responsável) pode gerir membros') + '</span></div>' +
                linhas +
                (gere
                    ? '<form class="dash-form-row" data-f="membro" novalidate style="padding:10px 0 4px">' +
                        '<input class="dash-grow" id="m-nome" placeholder="Nome do novo membro" maxlength="30" aria-label="Nome do novo membro">' +
                        '<button class="dash-btn">Adicionar</button></form>'
                    : '') +
                '<p class="dash-msg ' + (estado.msgMembrosOk ? 'is-income' : 'is-expense') + '" id="m-msg" role="alert">' + esc(estado.msgMembros) + '</p>' +
                '</section>';
        }

        // Cartão "Grupo": mudar o nome, sair, apagar
        function cartaoGrupo(d) {

            var gere = souResponsavel(d), eu = meuNome();
            var sozinho = d.members.length === 1;

            var podeSair = '';
            if (gere && !sozinho) podeSair = 'Para saíres, passa primeiro o papel de responsável a outra pessoa.';
            else if (gere && sozinho) podeSair = 'És a única pessoa no grupo: em vez de sair, podes apagá-lo.';
            else if (d.tipo === 'dividir' && Math.abs(calcAcertos(d).saldo[eu] || 0) >= .005) podeSair = 'Para saíres, acerta primeiro as tuas contas com o grupo.';

            return '<section class="dash-card dash-stack">' +
                '<p class="dash-card-title">Grupo</p>' +
                (gere
                    ? '<form class="dash-form-row" data-f="grupo-nome" novalidate>' +
                        '<input class="dash-grow" id="g-nome" maxlength="40" aria-label="Nome do grupo" value="' + esc(d.name) + '">' +
                        '<button class="dash-btn dash-btn-soft">Mudar o nome</button></form>'
                    : '<p class="dash-muted">Só ' + esc(d.responsavel) + ' (responsável) pode mudar o nome ou apagar o grupo.</p>') +
                (estado.confirmarApagar
                    ? '<div class="dash-confirm"><p><strong>Apagar "' + esc(d.name) + '"?</strong> Perdem-se as transações, os objetivos e o histórico de acertos do grupo. Não dá para desfazer.</p>' +
                        '<div class="dash-form-row"><button type="button" class="dash-btn dash-btn-danger" data-g="apagar-sim">Sim, apagar o grupo</button>' +
                        '<button type="button" class="dash-btn dash-btn-muted" data-g="apagar-nao">Cancelar</button></div></div>'
                    : '<div class="dash-form-row">' +
                        '<button type="button" class="dash-btn dash-btn-muted" data-g="sair"' + (podeSair ? ' aria-disabled="true"' : '') + '>Sair do grupo</button>' +
                        (gere ? '<button type="button" class="dash-link-btn is-danger" data-g="apagar">Apagar grupo</button>' : '') +
                      '</div>') +
                '<p class="dash-msg ' + (estado.msgGrupo ? 'is-expense' : '') + '" role="alert">' + esc(estado.msgGrupo || (estado.confirmarApagar ? '' : podeSair)) + '</p>' +
                '</section>';
        }

        function vistaMembros() {
            var d = conta();
            if (d.tipo === 'caixa') vistaCaixa(d); else vistaAcertos(d);
        }

        // ---- Dividir despesas ----
        function vistaAcertos(d) {

            var c = calcAcertos(d), gere = souResponsavel(d), eu = meuNome();

            if (!estado.chips) estado.chips = d.members.slice();

            var despesas = d.tx.filter(function (t) { return t.type === 'expense'; });

            var pagamentos = c.pagamentos.length
                ? c.pagamentos.map(function (p, i) {
                    return '<div class="dash-settle"><span><strong>' + esc(p.from) + '</strong> paga <strong class="dash-accent">' + fmt(p.v) +
                        '</strong> a <strong>' + esc(p.to) + '</strong></span>' +
                        '<button type="button" class="dash-btn" data-pagar="' + i + '">Registar pagamento</button></div>';
                }).join('')
                : '<div class="dash-settle"><span class="is-income"><strong>' +
                    (despesas.length ? 'Está tudo acertado. Ninguém deve nada a ninguém.' : 'Ainda não há despesas este mês.') +
                  '</strong></span></div>';

            var cartoes = d.members.map(function (m) {

                var s = r2(c.saldo[m]), parte = c.parte[m];
                var coberto = parte - Math.max(0, -s);
                var cls = s < 0 ? 'is-expense' : s > 0 ? 'is-income' : 'dash-accent';
                var cor = s < 0 ? 'var(--expense)' : s > 0 ? 'var(--income)' : 'var(--chart)';
                var w = parte > 0 ? Math.max(0, Math.min(100, Math.round(coberto / parte * 100))) : 100;

                return '<div class="dash-card dash-member-card">' +
                    '<div class="dash-card-head"><strong>' + esc(m) + '</strong>' + (m === d.responsavel ? '<span class="dash-pill">Responsável</span>' : '') + '</div>' +
                    '<p class="dash-muted">Pagou ' + fmt(c.pago[m]) + ' · parte ' + fmt(parte) + '</p>' +
                    barra(w, cor) +
                    '<p class="dash-member-status ' + cls + '">' + (s < 0 ? 'Deve ' + fmt(-s) : s > 0 ? 'Recebe ' + fmt(s) : 'Quite') + '</p>' +
                    '</div>';
            }).join('');

            var lista = despesas.length
                ? despesas.slice().sort(maisRecente).map(function (t) {
                    var parts = (t.parts || d.members).filter(function (p) { return d.members.indexOf(p) > -1; });
                    return '<div class="dash-tx"><div class="dash-tx-body"><p class="dash-tx-desc">' + esc(t.desc) + '</p>' +
                        '<p class="dash-tx-meta">Pago por ' + esc(t.by || '?') + ' · ' + dataCurta(t.data) + ' · ' +
                        (parts.length === d.members.length ? 'todos' : 'só ' + parts.map(esc).join(', ')) + '</p></div>' +
                        '<span class="dash-tx-amount">' + fmt(t.amount) + '</span>' +
                        '<button type="button" class="dash-link-btn is-danger" data-del="' + t.id + '" aria-label="Apagar ' + esc(t.desc) + '">Apagar</button></div>';
                }).join('')
                : '<p class="dash-muted" style="padding:6px 0 10px">Ainda não há despesas.</p>';

            var chips = d.members.map(function (m) {
                var on = estado.chips.indexOf(m) > -1;
                return '<button type="button" class="dash-chip" data-chip="' + esc(m) + '" aria-pressed="' + on + '">' + (on ? '✓ ' : '') + esc(m) + '</button>';
            }).join('');

            var historico = d.acertos.length
                ? d.acertos.slice().reverse().map(function (a) {
                    return '<div class="dash-tx"><span class="dash-tx-body">' + esc(a.from) + ' pagou <strong>' + fmt(a.amount) + '</strong> a ' + esc(a.to) + '</span>' +
                        '<span class="dash-tx-meta">' + dataCurta(a.data) + ' · registado por ' + esc(a.by) + '</span></div>';
                }).join('')
                : '<p class="dash-muted" style="padding:6px 0 10px">Ainda não há pagamentos registados este mês.</p>';

            viewBox.innerHTML =
                '<div class="dash-view">' +

                '<section class="dash-card dash-banner dash-banner-col">' +
                    '<div class="dash-card-head"><p class="dash-card-title">Para ficarem quites</p><span class="dash-muted">' +
                        (c.pagamentos.length === 1 ? '1 pagamento resolve tudo' : c.pagamentos.length > 1 ? c.pagamentos.length + ' pagamentos resolvem tudo' : '') +
                    '</span></div>' + pagamentos +
                '</section>' +

                '<div class="dash-grid">' + cartoes + '</div>' +

                '<div class="dash-grid dash-grid-wide">' +

                    '<section class="dash-card dash-card-list">' +
                        '<p class="dash-card-title">Despesas de ' + MESES_LONGOS[hojeData().getMonth()] + '</p>' +
                        '<form data-f="despesa" novalidate class="dash-stack">' +
                            '<div class="dash-form-row">' +
                                '<input class="dash-grow" id="a-desc" placeholder="Descrição (ex.: Jantar)" maxlength="40" aria-label="Descrição">' +
                                '<input id="a-val" placeholder="0,00 €" inputmode="decimal" aria-label="Valor" style="width:96px">' +
                                '<select id="a-by" aria-label="Pago por">' + d.members.map(function (m) {
                                    return '<option value="' + esc(m) + '"' + (m === eu ? ' selected' : '') + '>Pago por ' + esc(m) + '</option>';
                                }).join('') + '</select>' +
                            '</div>' +
                            '<div class="dash-form-row"><span class="dash-muted">Dividir entre</span>' + chips +
                                '<button class="dash-btn" style="margin-left:auto"><i class="ti ti-plus" aria-hidden="true"></i>Adicionar despesa</button></div>' +
                            '<p class="dash-msg is-expense" role="alert"></p>' +
                        '</form>' +
                        lista +
                    '</section>' +

                    '<div class="dash-stack">' +
                        '<section class="dash-card dash-stack">' +
                            '<div class="dash-card-head"><p class="dash-card-title">Como dividem as despesas</p>' +
                                (gere ? '' : '<span class="dash-muted">Só ' + esc(d.responsavel) + ' pode alterar</span>') + '</div>' +
                            controloSeg('data-regra', d.regra.mode, [['iguais', 'Partes iguais'], ['percent', 'Percentagens']], !gere) +
                            (d.regra.mode === 'percent' ? linhasPercentagem(d, !gere) : '') +
                            '<p class="dash-muted">' + (d.regra.mode === 'percent'
                                ? 'Cada despesa é dividida por estas percentagens, entre as pessoas escolhidas nela.'
                                : 'Cada despesa é dividida em partes iguais pelas pessoas escolhidas nela.') + '</p>' +
                        '</section>' +

                        cartaoMembros(d) +
                        cartaoGrupo(d) +

                        '<section class="dash-card dash-card-list">' +
                            '<div class="dash-card-head"><p class="dash-card-title">Histórico de acertos</p>' +
                                (d.acertos.length ? '<button type="button" class="dash-link-btn" data-undo-acerto>Anular o último</button>' : '') + '</div>' +
                            historico +
                        '</section>' +
                    '</div>' +

                '</div>' +
                '</div>';
        }

        // ---- Caixa comum ----
        function vistaCaixa(d) {

            var gere = souResponsavel(d), s = totais(d, true);
            var tudo = totais(d);
            var saldo = d.open + tudo.i - tudo.e;

            var quotas = d.quota > 0
                ? d.members.map(function (m) {

                    var q = quotaDe(d, m), p = contribuiuCaixa(d, m), falta = r2(q - p);
                    var cls = falta <= 0 ? 'is-income' : p > 0 ? 'is-warning' : 'is-expense';
                    var cor = falta <= 0 ? 'var(--income)' : p > 0 ? 'var(--warning)' : 'var(--expense)';

                    return '<div class="dash-quota">' +
                        '<span class="dash-avatar">' + iniciais(m) + '</span>' +
                        '<div class="dash-quota-body">' +
                            '<div class="dash-card-head" style="margin:0"><strong>' + esc(m) + (m === d.responsavel ? ' <span class="dash-pill">Responsável</span>' : '') + '</strong>' +
                                '<span class="dash-muted">' + fmt(p) + ' de ' + fmt(q) + ' · ' + Math.round(q / d.quota * 100) + '%</span></div>' +
                            barra(q > 0 ? Math.min(100, Math.round(p / q * 100)) : 100, cor) +
                            '<p class="dash-member-status ' + cls + '">' +
                                (falta < 0 ? 'Em dia · meteu ' + fmt(-falta) + ' a mais' : falta === 0 ? 'Em dia' : 'Faltam ' + fmt(falta)) + '</p>' +
                            '<p class="dash-msg" role="alert"></p>' +
                        '</div>' +
                        '<form class="dash-form-row" data-f="contrib" data-m="' + esc(m) + '" novalidate>' +
                            '<input name="v" inputmode="decimal" style="width:104px" placeholder="' + (falta > 0 ? String(falta).replace('.', ',') : '0,00') + '" aria-label="Contribuição de ' + esc(m) + '">' +
                            '<button class="dash-btn">Registar contribuição</button>' +
                        '</form>' +
                        '</div>';
                }).join('')
                : '<p class="dash-muted">Ainda não há quota mensal. ' +
                    (gere ? 'Define-a nas regras da caixa, mais abaixo.' : 'Pede a ' + esc(d.responsavel) + ' para a definir.') + '</p>';

            var movimentos = d.tx.length
                ? d.tx.slice().sort(maisRecente).map(function (t) {
                    var inc = t.type === 'income';
                    return '<div class="dash-tx"><div class="dash-tx-body"><p class="dash-tx-desc">' + esc(t.desc) + '</p>' +
                        '<p class="dash-tx-meta">' + dataCurta(t.data) + (inc ? (t.by ? ' · ' + esc(t.by) : '') : ' · pago com a caixa') + '</p></div>' +
                        '<span class="dash-tx-amount ' + (inc ? 'is-income' : 'is-expense') + '">' + (inc ? '+' : '-') + fmt(t.amount) + '</span>' +
                        '<button type="button" class="dash-link-btn" data-del="' + t.id + '">Anular</button></div>';
                }).join('')
                : '<p class="dash-muted" style="padding:6px 0 10px">Ainda não há movimentos este mês.</p>';

            viewBox.innerHTML =
                '<div class="dash-view">' +

                '<div class="dash-grid dash-grid-4">' +
                    '<div class="dash-card dash-kpi-primary"><p class="dash-muted">Saldo da caixa</p><p class="dash-kpi-value">' + fmt(saldo) + '</p></div>' +
                    '<div class="dash-card"><p class="dash-muted">Entrou este mês</p><p class="dash-kpi-value">' + fmt(s.i) +
                        (d.quota > 0 ? ' <span class="dash-muted">de ' + fmt(d.quota) + '</span>' : '') + '</p></div>' +
                    '<div class="dash-card"><p class="dash-muted">Saiu este mês</p><p class="dash-kpi-value">' + fmt(s.e) + '</p></div>' +
                '</div>' +

                '<section class="dash-card dash-stack" style="margin-bottom:14px">' +
                    '<div class="dash-card-head"><p class="dash-card-title">Quotas de ' + MESES_LONGOS[hojeData().getMonth()] + '</p>' +
                        (d.quota > 0 ? '<span class="dash-muted">Deixa o valor vazio para registar o que falta</span>' : '') + '</div>' +
                    quotas +
                '</section>' +

                '<div class="dash-grid dash-grid-wide">' +

                    '<section class="dash-card dash-card-list">' +
                        '<p class="dash-card-title">Movimentos da caixa</p>' +
                        '<form data-f="caixa-saida" novalidate class="dash-stack">' +
                            '<div class="dash-form-row">' +
                                '<input class="dash-grow" id="c-desc" placeholder="Despesa paga com a caixa" maxlength="40" aria-label="Descrição da despesa">' +
                                '<input id="c-val" placeholder="0,00 €" inputmode="decimal" aria-label="Valor" style="width:96px">' +
                                '<button class="dash-btn">Pagar com a caixa</button>' +
                            '</div>' +
                            '<p class="dash-msg ' + (estado.msgCaixaOk ? 'is-income' : 'is-expense') + '" role="alert">' + esc(estado.msgCaixa) + '</p>' +
                        '</form>' +
                        movimentos +
                    '</section>' +

                    '<div class="dash-stack">' +
                        '<section class="dash-card dash-stack">' +
                            '<div class="dash-card-head"><p class="dash-card-title">Regras da caixa</p>' +
                                '<span class="dash-muted">' + (gere ? 'Podes alterar: és o responsável' : 'Só ' + esc(d.responsavel) + ' pode alterar') + '</span></div>' +
                            '<label class="dash-pct-row"><span>Quota mensal do grupo</span>' +
                                '<input inputmode="decimal" data-quota value="' + String(d.quota).replace('.', ',') + '"' + (gere ? '' : ' disabled') +
                                ' aria-label="Quota mensal em euros" style="width:110px"><span class="dash-muted">€</span></label>' +
                            controloSeg('data-regra', d.regra.mode === 'prop' ? 'prop' : 'iguais', [['iguais', 'Partes iguais'], ['prop', 'Proporcional ao rendimento']], !gere) +
                            (d.regra.mode === 'prop' ? linhasPercentagem(d, !gere) : '') +
                            '<p class="dash-muted">As despesas saem da caixa, por isso não há dívidas entre membros. Só se acompanha quem já meteu a sua parte.</p>' +
                        '</section>' +
                        cartaoMembros(d) +
                        cartaoGrupo(d) +
                    '</div>' +

                '</div>' +
                '</div>';
        }

        // ---------- Tab Conjunto: lista de grupos ----------

        function formularioGrupo() {
            return '<div class="dash-card" style="margin-bottom:14px">' +
                '<p class="dash-card-title">Novo grupo</p>' +
                '<div class="dash-form-row">' +
                    '<input id="ng-name" class="dash-grow" placeholder="Nome do grupo (ex.: Casa da Graça)" maxlength="40" aria-label="Nome do grupo">' +
                    '<input id="ng-members" class="dash-grow" placeholder="Outros membros, separados por vírgulas" aria-label="Outros membros">' +
                    '<select id="ng-tipo" aria-label="Tipo de grupo">' +
                        '<option value="dividir">Dividir despesas</option>' +
                        '<option value="caixa">Caixa comum</option>' +
                    '</select>' +
                    '<button type="button" class="dash-btn" id="ng-create"><i class="ti ti-plus" aria-hidden="true"></i>Criar grupo</button>' +
                    '<button type="button" class="dash-btn dash-btn-muted" id="ng-cancel">Cancelar</button>' +
                '</div>' +
                '<p class="dash-muted" style="margin-top:6px"><strong>Dividir despesas:</strong> cada um paga coisas e o Ordinare diz quem deve a quem (colegas de casa, viagens). ' +
                    '<strong>Caixa comum:</strong> cada um mete uma quota por mês e as despesas saem daí (casal, família). Ficas como responsável do grupo.</p>' +
                '<p id="ng-err" class="dash-error" role="alert"></p>' +
                '</div>';
        }

        function vistaGrupos() {

            var grupos = dados.grupos;
            var html = '<div class="dash-view">';

            if (estado.avisoLista) html += '<div class="dash-toast">' + esc(estado.avisoLista) + '</div>';

            if (estado.aCriarGrupo) html += formularioGrupo();

            if (!grupos.length) {

                if (!estado.aCriarGrupo) {
                    html +=
                        '<div class="dash-card dash-empty">' +
                            '<i class="ti ti-users-group" aria-hidden="true"></i>' +
                            '<p class="dash-empty-title">Ainda não pertences a nenhum grupo</p>' +
                            '<p class="dash-muted">Cria um grupo para gerir despesas e objetivos com outras pessoas: casal, família ou colegas de casa.</p>' +
                            '<div class="dash-form-row" style="justify-content:center">' +
                                '<button type="button" class="dash-btn" data-novo-grupo><i class="ti ti-plus" aria-hidden="true"></i>Criar novo grupo</button>' +
                            '</div>' +
                        '</div>';
                }

            } else {

                html += '<div class="dash-grid">' + grupos.map(function (g) {

                    var s = totais(g);
                    var avatares = g.members.slice(0, 4).map(function (m) {
                        return '<span class="dash-avatar" title="' + esc(m) + '">' + iniciais(m) + '</span>';
                    }).join('') + (g.members.length > 4 ? '<span class="dash-avatar">+' + (g.members.length - 4) + '</span>' : '');

                    return '<button type="button" class="dash-card dash-group-card" data-grupo="' + g.id + '">' +
                        '<span class="dash-group-name">' + esc(g.name) + '</span>' +
                        '<span class="dash-pill">' + TIPOS_GRUPO[g.tipo] + '</span>' +
                        '<span class="dash-avatars">' + avatares + '</span>' +
                        '<span class="dash-muted">' + g.members.length + (g.members.length === 1 ? ' membro' : ' membros') +
                            ' · Responsável: ' + esc(g.responsavel) + '</span>' +
                        '<span class="dash-group-balance">Saldo ' + fmt(g.open + s.i - s.e) + '</span>' +
                        '</button>';

                }).join('') +
                (estado.aCriarGrupo ? '' :
                    '<button type="button" class="dash-card dash-group-card dash-group-new" data-novo-grupo>' +
                        '<i class="ti ti-plus" aria-hidden="true"></i><span>Criar novo grupo</span>' +
                    '</button>') +
                '</div>';
            }

            viewBox.innerHTML = html + '</div>';

            if (estado.aCriarGrupo) document.getElementById('ng-name').focus();
        }


        // ---------- Render ----------

        function render() {

            var naLista = estado.modo === 'conjunto' && !grupoAtual();

            if (naLista) estado.grupoId = null;

            var g = grupoAtual();
            var extra = estado.modo === 'conjunto'
                ? (g && g.tipo === 'caixa' ? ['Membros e caixa', 'ti-pig-money', 'Membros e caixa'] : ['Membros e acertos', 'ti-users', 'Membros e acertos'])
                : null;

            if (estado.vista === 'special' && !extra) estado.vista = 'dash';

            // Menu lateral (na lista de grupos ainda não há nenhuma conta aberta)
            var itens = naLista ? [] : [
                ['dash', 'Dashboard', 'ti-layout-dashboard'],
                ['tx', 'Transações', 'ti-arrows-exchange'],
                ['bud', 'Orçamentos', 'ti-wallet'],
                ['goals', 'Objetivos', 'ti-target']
            ];

            if (extra && !naLista) itens.push(['special', extra[0], extra[1]]);

            document.getElementById('dash-nav').innerHTML = naLista
                ? '<span class="dash-nav-item is-active"><i class="ti ti-users-group" aria-hidden="true"></i><span class="dash-nav-label">Os meus grupos</span></span>'
                : itens.map(function (i) {
                    return '<button type="button" class="dash-nav-item' + (i[0] === estado.vista ? ' is-active' : '') + '" data-view="' + i[0] + '" aria-label="' + i[1] + '">' +
                        '<i class="ti ' + i[2] + '" aria-hidden="true"></i><span class="dash-nav-label">' + i[1] + '</span></button>';
                }).join('');

            // Cabeçalho
            var titulos = {
                dash: 'Dashboard',
                tx: 'Transações',
                bud: 'Orçamentos',
                goals: 'Objetivos',
                special: extra ? extra[2] : ''
            };

            document.getElementById('dash-title').textContent = naLista ? 'Os meus grupos' : titulos[estado.vista];

            document.getElementById('dash-sub').textContent = naLista
                ? (dados.grupos.length
                    ? dados.grupos.length + (dados.grupos.length === 1 ? ' grupo' : ' grupos') + ' · escolhe um para ver os detalhes'
                    : 'Finanças em conjunto')
                : nomeConta() + (estado.modo === 'conjunto' ? ' · ' + TIPOS_GRUPO[g.tipo] : '') + ' · ' + MES_ATUAL;

            var voltar = document.getElementById('dash-back');
            if (voltar) voltar.hidden = !(estado.modo === 'conjunto' && !naLista);

            document.querySelectorAll('[data-modo]').forEach(function (b) {
                b.classList.toggle('is-active', b.getAttribute('data-modo') === estado.modo);
            });

            // Mantém a tab e o grupo no endereço, para sobreviver a um refresh
            var q = estado.modo === 'conjunto'
                ? '?tab=conjunto' + (estado.grupoId ? '&grupo=' + estado.grupoId : '')
                : window.location.pathname.split('/').pop();
            try { history.replaceState(null, '', q); } catch (err) { /* file:// em alguns browsers */ }

            if (naLista || estado.vista !== 'dash') destruirGraficos();

            if (naLista) {
                vistaGrupos();
            } else {
                ({
                    dash: vistaDashboard,
                    tx: vistaTransacoes,
                    bud: vistaOrcamentos,
                    goals: vistaObjetivos,
                    special: vistaMembros
                })[estado.vista]();
            }

            // Mensagens que só aparecem uma vez
            estado.msgGrupo = '';
            estado.avisoLista = '';

            guardarDados(dados);
        }

        function abrirGrupo(id) {
            estado.confirmarApagar = false;
            estado.msgGrupo = '';
            estado.avisoLista = '';
            estado.chips = null;
            estado.msgMembros = '';
            estado.msgCaixa = '';
            estado.grupoId = id;
            estado.vista = 'dash';
            estado.aEditar = null;
            estado.aCriarGrupo = false;
            estado.filtro = { q: '', tipo: 'all' };
            render();
        }


        // ---------- Eventos ----------

        dashApp.addEventListener('click', function (e) {

            var T = e.target, d = conta();

            var nav = T.closest('[data-view]');
            var modo = T.closest('[data-modo]');
            var grupo = T.closest('[data-grupo]');
            var del = T.closest('[data-del]');
            var ed = T.closest('[data-edit]');
            var contrib = T.closest('[data-contrib]');

            if (modo) {
                estado.modo = modo.getAttribute('data-modo');
                estado.grupoId = null;
                estado.vista = 'dash';
                estado.aEditar = null;
                estado.aCriarGrupo = false;
                estado.filtro = { q: '', tipo: 'all' };
                render();
                return;
            }

            if (T.closest('#dash-back')) {
                estado.grupoId = null;
                render();
                return;
            }

            if (grupo) { abrirGrupo(+grupo.getAttribute('data-grupo')); return; }

            if (T.closest('[data-novo-grupo]')) { estado.aCriarGrupo = true; render(); return; }

            if (T.closest('#ng-cancel')) { estado.aCriarGrupo = false; render(); return; }

            if (T.closest('#ng-create')) {
                var r = criarGrupo(dados, document.getElementById('ng-name').value, document.getElementById('ng-members').value, document.getElementById('ng-tipo').value);
                if (r.erro) {
                    document.getElementById('ng-err').textContent = r.erro;
                    document.getElementById('ng-name').focus();
                    return;
                }
                abrirGrupo(r.grupo.id);
                return;
            }


            // --- Aba Membros do grupo ---
            var g = conta();

            var pagar = T.closest('[data-pagar]');
            if (pagar) {
                var pg = calcAcertos(g).pagamentos[+pagar.getAttribute('data-pagar')];
                if (pg) g.acertos.push({ from: pg.from, to: pg.to, amount: pg.v, by: meuNome(), data: hoje() });
                render();
                return;
            }

            if (T.closest('[data-undo-acerto]')) { g.acertos.pop(); render(); return; }

            var acaoGrupo = T.closest('[data-g]');
            if (acaoGrupo) {

                var ag = acaoGrupo.getAttribute('data-g');

                if (ag === 'sair') {
                    if (acaoGrupo.getAttribute('aria-disabled') === 'true') {
                        estado.msgGrupo = acaoGrupo.closest('.dash-card').querySelector('.dash-msg').textContent;
                        render();
                        return;
                    }
                    dados.grupos = dados.grupos.filter(function (x) { return x !== g; });
                    estado.grupoId = null;
                    estado.avisoLista = 'Saíste do grupo "' + g.name + '".';
                    render();
                    return;
                }

                if (ag === 'apagar' && souResponsavel(g)) { estado.confirmarApagar = true; estado.msgGrupo = ''; render(); return; }
                if (ag === 'apagar-nao') { estado.confirmarApagar = false; render(); return; }

                if (ag === 'apagar-sim' && souResponsavel(g)) {
                    dados.grupos = dados.grupos.filter(function (x) { return x !== g; });
                    estado.grupoId = null;
                    estado.confirmarApagar = false;
                    estado.avisoLista = 'O grupo "' + g.name + '" foi apagado.';
                    render();
                    return;
                }
            }

            var chip = T.closest('[data-chip]');
            if (chip) {
                // Atualiza só o botão, para não apagar o que já foi escrito no formulário
                var nomeChip = chip.getAttribute('data-chip');
                var ligado = estado.chips.indexOf(nomeChip) === -1;
                estado.chips = ligado ? estado.chips.concat([nomeChip]) : estado.chips.filter(function (x) { return x !== nomeChip; });
                chip.setAttribute('aria-pressed', String(ligado));
                chip.textContent = (ligado ? '✓ ' : '') + nomeChip;
                return;
            }

            var regra = T.closest('[data-regra]');
            if (regra && souResponsavel(g)) { g.regra.mode = regra.getAttribute('data-regra'); render(); return; }

            var resp = T.closest('[data-resp]');
            if (resp) {
                g.responsavel = resp.getAttribute('data-resp');
                estado.msgMembros = g.responsavel + ' passa a ser responsável do grupo. A partir de agora é quem gere os membros e as regras.';
                estado.msgMembrosOk = true;
                render();
                return;
            }

            var rem = T.closest('[data-rem]');
            if (rem) {
                var quem = rem.getAttribute('data-rem'), porque = bloqueioRemover(g, quem);
                if (porque) {
                    estado.msgMembros = 'Não dá para remover: ' + porque;
                    estado.msgMembrosOk = false;
                } else {
                    g.members = g.members.filter(function (x) { return x !== quem; });
                    delete g.regra.pct[quem];
                    if (estado.chips) estado.chips = estado.chips.filter(function (x) { return x !== quem; });
                    estado.msgMembros = quem + ' saiu do grupo.';
                    estado.msgMembrosOk = true;
                }
                render();
                return;
            }

            if (nav) {
                estado.vista = nav.getAttribute('data-view');
                estado.aEditar = null;
                render();
                return;
            }

            if (del) {
                var idDel = +del.getAttribute('data-del');
                d.tx = d.tx.filter(function (t) { return t.id !== idDel; });
                if (estado.aEditar === idDel) estado.aEditar = null;
                render();
                return;
            }

            if (ed) {
                estado.aEditar = +ed.getAttribute('data-edit');
                render();
                document.getElementById('f-desc').focus();
                return;
            }

            if (contrib) {
                var id = +contrib.getAttribute('data-contrib');
                var inp = document.getElementById('gc' + id);
                var v = lerValor(inp.value);

                if (!(v > 0)) { inp.focus(); return; }

                d.goals.forEach(function (g) {
                    if (g.id === id) g.saved = Math.min(g.target, Math.round((g.saved + v) * 100) / 100);
                });
                render();
                return;
            }

            // O site.js já troca o tema (secção MODO CLARO / ESCURO);
            // aqui só redesenhamos os gráficos com as novas cores.
            if (T.closest('#theme-toggle')) {
                if (estado.vista === 'dash' && conta()) render();
                return;
            }

            if (T.closest('#f-cancel')) {
                estado.aEditar = null;
                render();
                return;
            }

            if (T.closest('#f-add')) {

                var desc = document.getElementById('f-desc').value.trim();
                var valor = lerValor(document.getElementById('f-amt').value);
                var erro = document.getElementById('f-err');

                if (!desc) { erro.textContent = 'Escreve uma descrição.'; return; }
                if (!(valor > 0)) { erro.textContent = 'Indica um valor maior que zero.'; return; }

                var por = document.getElementById('f-by');
                var dataTx = document.getElementById('f-date').value;
                if (!dataTx) { erro.textContent = 'Indica a data.'; return; }

                var nova = {
                    type: document.getElementById('f-type').value,
                    desc: desc,
                    cat: document.getElementById('f-cat').value,
                    amount: Math.round(valor * 100) / 100,
                    data: dataTx
                };

                if (por) nova.by = por.value;

                if (estado.aEditar) {
                    d.tx.forEach(function (t) { if (t.id === estado.aEditar) Object.assign(t, nova); });
                    estado.aEditar = null;
                } else {
                    nova.id = novoId(dados);
                    d.tx.push(nova);
                }

                render();
                return;
            }

            if (T.closest('#g-add')) {

                var nome = document.getElementById('g-name').value.trim();
                var meta = lerValor(document.getElementById('g-target').value);
                var gErro = document.getElementById('g-err');

                if (!nome) { gErro.textContent = 'Dá um nome ao objetivo.'; return; }
                if (!(meta > 0)) { gErro.textContent = 'Indica uma meta maior que zero.'; return; }

                d.goals.push({ id: novoId(dados), name: nome, target: meta, saved: 0 });
                render();
            }
        });

        // Um campo que muda ao perder o foco (ex.: escrever a quota e clicar logo noutro botão)
        // não pode redesenhar a vista a meio do clique, senão o clique perde-se.
        var ponteiroEmBaixo = false, renderAdiado = false;

        // Redesenha e devolve o foco (e o cursor) ao campo onde a pessoa estava a escrever
        function renderMantendoFoco() {

            var ativo = document.activeElement, alvo = null, cursor = null, fim = null;

            if (ativo && dashApp.contains(ativo)) {
                ['data-pct', 'data-limit', 'data-quota', 'data-regra', 'data-view'].some(function (attr) {
                    if (ativo.hasAttribute(attr)) {
                        alvo = '[' + attr + '="' + ativo.getAttribute(attr).replace(/"/g, '\\"') + '"]';
                        return true;
                    }
                    return false;
                });
                if (!alvo && ativo.id) alvo = '#' + ativo.id;
                if (ativo.tagName === 'INPUT') {
                    try { cursor = ativo.selectionStart; fim = ativo.selectionEnd; } catch (err) { cursor = null; }
                }
            }

            render();

            var novo = alvo && dashApp.querySelector(alvo);
            if (novo) {
                novo.focus();
                if (cursor != null) {
                    try { novo.setSelectionRange(cursor, fim); } catch (err) { /* tipo de campo sem cursor */ }
                }
            }
        }

        document.addEventListener('pointerdown', function () { ponteiroEmBaixo = true; }, true);
        document.addEventListener('pointerup', function () {
            ponteiroEmBaixo = false;
            if (renderAdiado) {
                renderAdiado = false;
                window.setTimeout(renderMantendoFoco, 0);   // depois do clique
            }
        }, true);

        function renderDepoisDoClique() {
            if (ponteiroEmBaixo) renderAdiado = true;
            else window.setTimeout(renderMantendoFoco, 0);   // depois de o foco passar ao campo seguinte
        }

        dashApp.addEventListener('change', function (e) {

            var T = e.target;

            if (T.id === 'f-type') {
                document.getElementById('f-cat').innerHTML = opcoes(conta().cats[T.value]);
            }

            if (T.id === 'f-filter') {
                estado.filtro.tipo = T.value;
                listaTransacoes();
            }

            if (T.hasAttribute('data-pct')) {
                conta().regra.pct[T.getAttribute('data-pct')] = T.value.trim();
                renderDepoisDoClique();
                return;
            }

            if (T.hasAttribute('data-quota')) {
                conta().quota = Math.max(0, r2(num(T.value)));
                renderDepoisDoClique();
                return;
            }

            if (T.hasAttribute('data-limit')) {
                var v = lerValor(T.value);
                conta().bud[T.getAttribute('data-limit')] = v > 0 ? v : 0;
                renderDepoisDoClique();
            }
        });

        dashApp.addEventListener('input', function (e) {
            if (e.target.id === 'f-q') {
                estado.filtro.q = e.target.value;
                listaTransacoes();
            }
        });

        // Formulários da aba Membros (Enter também funciona)
        dashApp.addEventListener('submit', function (e) {

            var f = e.target.closest('form[data-f]');
            if (!f) return;
            e.preventDefault();

            var g = conta(), tipoF = f.getAttribute('data-f');

            // Erro: mostra a mensagem sem redesenhar, para não apagar o que foi escrito
            function erro(texto, campo) {
                var msg = f.querySelector('.dash-msg') || f.parentNode.querySelector('.dash-msg');
                msg.textContent = texto;
                msg.className = 'dash-msg is-expense';
                if (campo) document.getElementById(campo).focus();
            }

            if (tipoF === 'despesa') {
                var desc = document.getElementById('a-desc').value.trim();
                var valor = num(document.getElementById('a-val').value);
                if (!desc) return erro('Escreve uma descrição.', 'a-desc');
                if (!(valor > 0)) return erro('Indica um valor maior que zero.', 'a-val');
                if (!estado.chips.length) return erro('Escolhe pelo menos uma pessoa para dividir.');
                g.tx.push({
                    id: novoId(dados), type: 'expense', desc: desc, cat: 'Outras', amount: r2(valor),
                    by: document.getElementById('a-by').value, parts: estado.chips.slice(), data: hoje()
                });
                estado.chips = g.members.slice();
                render();
                document.getElementById('a-desc').focus();
                return;
            }

            if (tipoF === 'grupo-nome') {
                var novoNome = document.getElementById('g-nome').value.trim();
                if (!novoNome) return erro('O grupo precisa de um nome.', 'g-nome');
                g.name = novoNome;
                estado.msgMembros = '';
                estado.msgGrupo = '';
                render();
                return;
            }

            if (tipoF === 'membro') {
                var nome = document.getElementById('m-nome').value.trim();
                if (!nome) return erro('Escreve o nome da pessoa.', 'm-nome');
                if (g.members.some(function (x) { return x.toLowerCase() === nome.toLowerCase(); })) {
                    return erro(nome + ' já faz parte do grupo.', 'm-nome');
                }
                g.members.push(nome);
                g.regra.pct[nome] = '0';
                if (estado.chips) estado.chips.push(nome);
                estado.msgMembros = nome + ' entrou no grupo.';
                estado.msgMembrosOk = true;
                render();
                return;
            }

            if (tipoF === 'contrib') {
                var m = f.getAttribute('data-m'), escrito = f.elements.v.value.trim();
                var v = escrito === '' ? r2(quotaDe(g, m) - contribuiuCaixa(g, m)) : num(escrito);
                if (!(v > 0)) return erro(escrito === '' ? m + ' já tem a quota em dia. Escreve um valor para contribuir mais.' : 'Indica um valor maior que zero.');
                g.tx.push({ id: novoId(dados), type: 'income', desc: 'Contribuição de ' + m, cat: 'Contribuição', amount: r2(v), by: m, data: hoje() });
                render();
                return;
            }

            if (tipoF === 'caixa-saida') {
                var cDesc = document.getElementById('c-desc').value.trim();
                var cVal = num(document.getElementById('c-val').value);
                var t = totais(g), saldo = g.open + t.i - t.e;
                if (!cDesc) return erro('Escreve uma descrição.', 'c-desc');
                if (!(cVal > 0)) return erro('Indica um valor maior que zero.', 'c-val');
                if (cVal > saldo + .001) return erro('A caixa só tem ' + fmt(saldo) + '. Registem primeiro as contribuições em falta.', 'c-val');
                g.tx.push({ id: novoId(dados), type: 'expense', desc: cDesc, cat: 'Outras', amount: r2(cVal), by: meuNome(), data: hoje() });
                estado.msgCaixa = 'Pago com a caixa.';
                estado.msgCaixaOk = true;
                render();
                estado.msgCaixa = '';
                return;
            }
        });

        // Enter no formulário de novo grupo também cria
        dashApp.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && (e.target.id === 'ng-name' || e.target.id === 'ng-members')) {
                document.getElementById('ng-create').click();
            }
        });

        render();
    }

    // ====================================
    // DASHBOARD DA EMPRESA (dashboard-b.html)
    // Uma só lista de entradas e saídas, pagas ou pendentes.
    // ====================================

    function initEmpresa() {

        var MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
        var MESES_L = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

        var dados = lerDados();
        var HOJE = hojeData();

        function empresaAtiva() {
            return dados.empresas.filter(function (x) { return x.id === dados.empresaAtiva; })[0] || dados.empresas[0];
        }

        var E = empresaAtiva();

        var estado = {
            vista: 'inicio',
            filtro: 'pendentes',
            tipo: 'todos',
            cliente: '',
            formAberto: false,
            novoTipo: 'in',
            editarId: null,       // movimento a ser editado (null = novo)
            novaEmpresa: false,   // formulário "Nova empresa" aberto
            exportar: false,      // painel "Exportar mês" aberto
            destaque: null,
            aviso: ''
        };

        var viewBox = document.getElementById('dash-view');
        var observador = null;


        // ---------- Utilitários ----------

        function fmt(n) {
            return new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' })
                .format(Math.round(n * 100) / 100);
        }

        function esc(s) {
            return String(s).replace(/[&<>"']/g, function (c) {
                return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
            });
        }

        function num(v) {
            return lerValor(v);
        }

        function r2(n) {
            return Math.round(n * 100) / 100;
        }

        function fmtD(d) {
            return d.getDate() + ' ' + MESES[d.getMonth()];
        }

        function diasEntre(a, b) {
            return Math.round((a - b) / 86400000);
        }

        function maisDias(n) {
            return new Date(HOJE.getFullYear(), HOJE.getMonth(), HOJE.getDate() + n);
        }

        // Valor com IVA (o utilizador escreve sempre o valor sem IVA)
        function total(m) {
            return r2(m.base * (1 + m.iva / 100));
        }

        function ivaDe(m) {
            return r2(m.base * m.iva / 100);
        }

        function dataDe(m) {
            return textoParaData(m.data);
        }

        function atrasado(m) {
            return !m.pago && dataDe(m) < HOJE;
        }

        function saldo() {
            return r2(E.lista.reduce(function (s, m) {
                if (!m.pago) return s;
                return s + (m.tipo === 'in' ? total(m) : -total(m));
            }, E.inicial));
        }

        function guardar() {
            guardarDados(dados);
        }


        // ---------- Previsão do saldo ----------
        // Saldo de hoje + pendentes nas suas datas (+ despesas fixas a repetir).
        // Entradas em atraso só contam se "contarAtrasos", porque não se sabe quando chegam.

        function previsao(nDias, contarAtrasos) {

            var ev = [];

            E.lista.forEach(function (m) {

                if (m.pago) return;

                var d = dataDe(m);

                if (m.repete) {
                    for (var k = 0; k < 4; k++) {
                        ev.push({ d: mesSeguinte(d, k), v: -total(m) });
                    }
                    return;
                }

                if (atrasado(m)) {
                    if (m.tipo === 'in' && !contarAtrasos) return;
                    d = maisDias(m.tipo === 'in' ? 3 : 1);
                }

                ev.push({ d: d, v: m.tipo === 'in' ? total(m) : -total(m) });
            });

            ev.sort(function (a, b) { return a.d - b.d; });

            var pts = [], s = saldo(), i = 0, negativo = null, minimo = { v: s, d: HOJE };

            for (var k = 0; k <= nDias; k++) {
                var dia = maisDias(k);
                while (i < ev.length && diasEntre(ev[i].d, dia) <= 0) { s += ev[i].v; i++; }
                pts.push({ d: dia, v: r2(s) });
                if (s < -0.005 && !negativo) negativo = { d: dia, v: s };
                if (s < minimo.v) minimo = { v: s, d: dia };
            }

            var fim = maisDias(nDias);

            return {
                pts: pts,
                negativo: negativo,
                minimo: minimo,
                eventos: ev.filter(function (e) { return e.d <= fim; })
            };
        }

        // IVA do trimestre atual (conta a data de cada movimento, esteja pago ou não)
        function ivaTrimestre() {

            var q = Math.floor(HOJE.getMonth() / 3);
            var ini = new Date(HOJE.getFullYear(), q * 3, 1);
            var fim = new Date(HOJE.getFullYear(), q * 3 + 3, 0);

            var cobrado = 0, pago = 0;

            E.lista.forEach(function (m) {
                var d = dataDe(m);
                if (!m.iva || m.repete || d < ini || d > fim) return;
                if (m.tipo === 'in') cobrado += ivaDe(m); else pago += ivaDe(m);
            });

            return {
                cobrado: r2(cobrado),
                pago: r2(pago),
                aEntregar: r2(cobrado - pago),
                periodo: MESES_L[q * 3] + ' a ' + MESES_L[q * 3 + 2]
            };
        }


        // ---------- Gráfico (SVG, sem bibliotecas) ----------

        function grafico(box, prev) {

            var svg = box.querySelector('svg'), tip = box.querySelector('.dash-fig-tip');

            function desenhar() {

                var W = box.clientWidth, H = box.clientHeight;
                if (!W) return;

                var pL = 46, pR = 10, pT = 24, pB = 26;
                var vs = prev.pts.map(function (p) { return p.v; });
                var lo = Math.min.apply(null, vs.concat([0])), hi = Math.max.apply(null, vs.concat([1]));
                var span = hi - lo || 1;
                var x = function (i) { return pL + (W - pL - pR) * i / (prev.pts.length - 1); };
                var y = function (v) { return pT + (H - pT - pB) * (1 - (v - lo) / span); };

                var linha = prev.pts.map(function (p, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1); }).join(' ');
                var area = linha + ' L' + x(prev.pts.length - 1) + ' ' + y(lo) + ' L' + pL + ' ' + y(lo) + ' Z';
                var y0 = y(0);

                var g = '<defs>' +
                    '<clipPath id="dash-pos"><rect x="0" y="0" width="' + W + '" height="' + y0 + '"/></clipPath>' +
                    '<clipPath id="dash-neg"><rect x="0" y="' + y0 + '" width="' + W + '" height="' + Math.max(0, H - y0) + '"/></clipPath>' +
                    '</defs>';

                var passo = span > 20000 ? 10000 : span > 8000 ? 5000 : span > 4000 ? 2000 : 1000;

                for (var v = Math.ceil(lo / passo) * passo; v <= hi; v += passo) {
                    g += '<line class="dash-fig-grid" x1="' + pL + '" x2="' + (W - pR) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>' +
                        '<text class="dash-fig-label" x="' + (pL - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + (v / 1000) + 'k</text>';
                }

                prev.pts.forEach(function (p, i) {
                    if (p.d.getDate() === 1) g += '<text class="dash-fig-label" x="' + x(i) + '" y="' + (H - 6) + '">' + MESES[p.d.getMonth()] + '</text>';
                });

                // A parte vermelha só existe se o saldo previsto chegar a ficar negativo
                var temNegativo = Math.min.apply(null, vs) < 0;

                g += '<path class="dash-fig-area-pos" d="' + area + '" clip-path="url(#dash-pos)"/>' +
                    (temNegativo ? '<path class="dash-fig-area-neg" d="' + area + '" clip-path="url(#dash-neg)"/>' : '') +
                    '<line class="dash-fig-zero" x1="' + pL + '" x2="' + (W - pR) + '" y1="' + y0 + '" y2="' + y0 + '"/>' +
                    '<path class="dash-fig-line-pos" d="' + linha + '"' + (temNegativo ? ' clip-path="url(#dash-pos)"' : '') + '/>' +
                    (temNegativo ? '<path class="dash-fig-line-neg" d="' + linha + '" clip-path="url(#dash-neg)"/>' : '') +
                    '<line class="dash-fig-cursor" y1="' + pT + '" y2="' + (H - pB) + '"/>' +
                    '<circle class="dash-fig-dot" r="5"/>';

                svg.innerHTML = g;

                var cursor = svg.querySelector('.dash-fig-cursor'), ponto = svg.querySelector('.dash-fig-dot');

                svg.onpointermove = function (e) {
                    var r = svg.getBoundingClientRect();
                    var i = Math.round((e.clientX - r.left - pL) / (W - pL - pR) * (prev.pts.length - 1));
                    i = Math.max(0, Math.min(prev.pts.length - 1, i));
                    var p = prev.pts[i];
                    cursor.setAttribute('x1', x(i)); cursor.setAttribute('x2', x(i));
                    ponto.setAttribute('cx', x(i)); ponto.setAttribute('cy', y(p.v));
                    ponto.classList.toggle('is-neg', p.v < 0);
                    box.classList.add('is-hover');
                    tip.textContent = fmtD(p.d) + ' · ' + fmt(p.v);
                    tip.style.left = Math.max(60, Math.min(W - 60, x(i))) + 'px';
                };

                svg.onpointerleave = function () { box.classList.remove('is-hover'); };
            }

            desenhar();

            if (observador) observador.disconnect();
            observador = new ResizeObserver(desenhar);
            observador.observe(box);
        }


        // ---------- Uma linha da lista ----------

        function linha(m, curta) {

            var d = dataDe(m), dd = diasEntre(d, HOJE), entrada = m.tipo === 'in';

            var estadoHtml = m.pago
                ? '<span class="dash-status is-ok">' + (entrada ? 'Recebido' : 'Pago') + ' · ' + fmtD(d) + '</span>'
                : atrasado(m)
                    ? '<span class="dash-status is-late">Atrasado ' + (-dd) + (dd === -1 ? ' dia' : ' dias') + '</span>'
                    : '<span class="dash-status ' + (dd <= 7 ? 'is-soon' : 'is-wait') + '">' + (dd === 0 ? 'Hoje' : 'Até ' + fmtD(d)) + '</span>';

            var detalhe = [m.quem, m.fatura, m.repete ? 'todos os meses' : ''].filter(Boolean).map(esc).join(' · ');

            var editarApagar = curta ? '' :
                '<button type="button" class="dash-link-btn" data-e="editar" data-id="' + m.id + '" aria-label="Editar ' + esc(m.desc) + '">Editar</button>' +
                '<button type="button" class="dash-link-btn is-danger" data-e="apagar" data-id="' + m.id + '" aria-label="Apagar ' + esc(m.desc) + '">Apagar</button>';

            var acoes = m.pago
                ? (curta ? '' : '<button type="button" class="dash-link-btn" data-e="anular" data-id="' + m.id + '">Anular</button>') + editarApagar
                : '<button type="button" class="dash-btn dash-btn-soft" data-e="pagar" data-id="' + m.id + '">' + (entrada ? 'Recebido' : 'Pago') + '</button>' + editarApagar;

            return '<div class="dash-mov' + (m.id === estado.destaque ? ' is-flash' : '') + '">' +
                '<span class="dash-mov-txt">' +
                    '<span class="dash-arrow ' + (entrada ? 'is-in' : 'is-out') + '" aria-hidden="true"><i class="ti ' + (entrada ? 'ti-arrow-down-left' : 'ti-arrow-up-right') + '"></i></span>' +
                    '<span class="dash-tx-body"><strong>' + esc(m.desc) + '</strong>' + (detalhe ? '<br><span class="dash-tx-meta">' + detalhe + '</span>' : '') + '</span>' +
                '</span>' +
                '<span class="dash-mov-right">' + estadoHtml +
                    '<span class="dash-tx-amount' + (entrada ? ' is-income' : '') + '">' + (entrada ? '+' : '-') + fmt(total(m)) + '</span>' +
                    acoes +
                '</span>' +
                '</div>';
        }


        // ---------- Vista: Início ----------

        function vistaInicio() {

            var tenho = saldo();
            var pendentes = E.lista.filter(function (m) { return !m.pago; });
            var aReceber = pendentes.filter(function (m) { return m.tipo === 'in'; });
            var emAtraso = aReceber.filter(atrasado);

            var vouReceber = aReceber.reduce(function (s, m) { return s + total(m); }, 0);
            var valorAtraso = emAtraso.reduce(function (s, m) { return s + total(m); }, 0);
            var vouPagar = previsao(30, false).eventos.filter(function (e) { return e.v < 0; })
                .reduce(function (s, e) { return s - e.v; }, 0);

            var prev = previsao(90, false);
            var comAtrasos = previsao(90, true);

            // Fim do mês daqui a dois meses (ex.: em novembro -> fim de janeiro)
            var fimMes = new Date(HOJE.getFullYear(), HOJE.getMonth() + 3, 0);
            var noFim = prev.pts[Math.min(prev.pts.length - 1, diasEntre(fimMes, HOJE))].v;

            var iva = ivaTrimestre();
            var ivaEntregar = Math.max(0, iva.aEntregar);

            var devedores = [];
            emAtraso.forEach(function (m) {
                var n = m.quem || m.desc;
                if (devedores.indexOf(n) === -1) devedores.push(n);
            });

            var frase;

            if (!E.lista.length) {
                frase = '<div class="dash-say is-info"><span class="dash-say-icon">+</span><p>' +
                    '<strong>Ainda não registaste nenhum movimento.</strong> Vai a <button type="button" class="dash-link-btn" data-view="lista">Entradas e saídas</button> ' +
                    'e regista o que recebes e o que pagas. A previsão aparece logo aqui.</p></div>';
            } else if (prev.negativo) {
                var nd = prev.negativo.d;
                frase = '<div class="dash-say is-bad"><span class="dash-say-icon">!</span><p>' +
                    '<strong>A ' + nd.getDate() + ' de ' + MESES_L[nd.getMonth()] + ' o dinheiro não chega</strong>: faltam ' + fmt(-prev.negativo.v) + '.' +
                    (emAtraso.length
                        ? ' ' + (comAtrasos.negativo ? 'Mesmo que ' : 'Se ') + devedores.map(esc).join(' e ') +
                          (comAtrasos.negativo
                              ? (devedores.length > 1 ? ' paguem o que devem' : ' pague o que deve')
                              : (devedores.length > 1 ? ' pagarem o que devem' : ' pagar o que deve')) +
                          ' (' + fmt(valorAtraso) + '), ' +
                          (comAtrasos.negativo ? 'continua a faltar dinheiro a ' + fmtD(comAtrasos.negativo.d) + '.' : 'o problema fica resolvido.')
                        : '') +
                    '</p></div>';
            } else {
                frase = '<div class="dash-say is-good"><span class="dash-say-icon">✓</span><p>' +
                    '<strong>O dinheiro chega para os próximos 3 meses.</strong> O ponto mais baixo é ' + fmt(prev.minimo.v) + ', a ' + fmtD(prev.minimo.d) + '.' +
                    '</p></div>';
            }

            var proximos = pendentes.slice().sort(function (a, b) { return dataDe(a) - dataDe(b); }).slice(0, 5);

            viewBox.innerHTML =
                '<div class="dash-view">' +
                (estado.aviso ? '<div class="dash-toast">' + estado.aviso + '</div>' : '') +

                '<div class="dash-grid dash-grid-4">' +
                    '<div class="dash-card dash-kpi-primary"><p class="dash-muted">Tenho agora</p><p class="dash-kpi-value">' + fmt(tenho) + '</p><p class="dash-muted">Na conta da empresa</p></div>' +
                    '<div class="dash-card"><p class="dash-muted">Vou receber</p><p class="dash-kpi-value is-income">' + fmt(vouReceber) + '</p>' +
                        '<p class="dash-muted' + (valorAtraso ? ' is-expense' : '') + '">' + (valorAtraso ? fmt(valorAtraso) + ' em atraso' : 'Nada em atraso') + '</p></div>' +
                    '<div class="dash-card"><p class="dash-muted">Vou pagar (30 dias)</p><p class="dash-kpi-value">' + fmt(vouPagar) + '</p><p class="dash-muted">Contas e despesas fixas</p></div>' +
                    '<div class="dash-card"><p class="dash-muted">No fim de ' + MESES_L[fimMes.getMonth()] + ' devo ter</p>' +
                        '<p class="dash-kpi-value' + (noFim < 0 ? ' is-expense' : '') + '">' + fmt(noFim) + '</p><p class="dash-muted">Se tudo correr como previsto</p></div>' +
                '</div>' +

                frase +

                '<section class="dash-card" style="margin:14px 0">' +
                    '<div class="dash-card-head"><p class="dash-card-title">O dinheiro nos próximos 3 meses</p><span class="dash-muted">Passa o rato por cima para ver cada dia</span></div>' +
                    '<div class="dash-fig" id="dash-fig"><svg role="img" aria-label="Saldo previsto para os próximos 3 meses"></svg><div class="dash-fig-tip"></div></div>' +
                '</section>' +

                '<div class="dash-grid dash-grid-wide">' +
                    '<section class="dash-card dash-card-list">' +
                        '<div class="dash-card-head"><p class="dash-card-title">A seguir</p><button type="button" class="dash-link-btn" data-view="lista">Ver tudo →</button></div>' +
                        (proximos.map(function (m) { return linha(m, true); }).join('') || '<p class="dash-muted" style="padding-bottom:10px">Não há nada pendente.</p>') +
                    '</section>' +
                    '<section class="dash-card dash-stack">' +
                        '<p class="dash-card-title">IVA</p>' +
                        '<p class="dash-iva-text">Dos <strong>' + fmt(tenho) + '</strong> que tens, <strong class="is-expense">' + fmt(ivaEntregar) + '</strong> são IVA para entregar ao Estado. ' +
                            'Na prática tens <strong class="dash-accent">' + fmt(tenho - ivaEntregar) + '</strong>.</p>' +
                        '<details class="dash-details"><summary>Ver detalhe</summary>' +
                            '<div class="dash-iva-row"><span>IVA que cobraste aos clientes</span><strong>' + fmt(iva.cobrado) + '</strong></div>' +
                            '<div class="dash-iva-row"><span>IVA que pagaste nas compras</span><strong>-' + fmt(iva.pago) + '</strong></div>' +
                            '<div class="dash-iva-row is-total"><span>A entregar (' + iva.periodo + ')</span><strong>' + fmt(iva.aEntregar) + '</strong></div>' +
                            '<p class="dash-muted">Conta a data de cada movimento, mesmo os que ainda não foram pagos. Valores simulados: confirma sempre com o teu contabilista.</p>' +
                        '</details>' +
                    '</section>' +
                '</div>' +
                '</div>';

            grafico(document.getElementById('dash-fig'), prev);
        }


        // ---------- Vista: Entradas e saídas ----------

        function passaFiltro(m, f) {
            return f === 'tudo' || (f === 'pendentes' ? !m.pago : f === 'atrasados' ? atrasado(m) : m.pago);
        }

        function proximaFatura() {
            var ano = HOJE.getFullYear();
            var n = E.seqFatura.ano === ano ? E.seqFatura.n + 1 : 1;
            return 'FT ' + ano + '/' + String(n).padStart(3, '0');
        }

        function formulario() {

            var ed = estado.editarId ? achar(estado.editarId) : null;
            var tipo = ed ? ed.tipo : estado.novoTipo;
            var entrada = tipo === 'in';
            var conhecidos = [];

            E.lista.forEach(function (m) {
                if (m.quem && m.tipo === tipo && conhecidos.indexOf(m.quem) === -1) conhecidos.push(m.quem);
            });

            var val = function (campo, padrao) { return ed ? esc(ed[campo]) : padrao; };
            var opIva = [['23', '+ IVA 23%'], ['13', '+ IVA 13%'], ['6', '+ IVA 6%'], ['0', 'Sem IVA']].map(function (o) {
                return '<option value="' + o[0] + '"' + (ed && String(ed.iva) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
            }).join('');
            var totalTxt = ed ? 'Total: ' + fmt(total(ed)) + (ed.iva ? ' (IVA ' + fmt(ivaDe(ed)) + ')' : '') : 'Total: ' + fmt(0);

            return '<form class="dash-card dash-stack" data-f="movimento" novalidate style="margin-bottom:14px">' +
                '<div class="dash-form-row" style="justify-content:space-between">' +
                    (ed
                        ? '<p class="dash-card-title" style="margin:0">Editar ' + (entrada ? 'entrada' : 'saída') + '</p>'
                        : '<div class="dash-seg" role="group" aria-label="Entrada ou saída">' +
                            '<button type="button" data-e="novoTipo" data-v="in" aria-pressed="' + entrada + '"' + (entrada ? ' class="is-active"' : '') + '>Entrada</button>' +
                            '<button type="button" data-e="novoTipo" data-v="out" aria-pressed="' + !entrada + '"' + (!entrada ? ' class="is-active"' : '') + '>Saída</button>' +
                          '</div>') +
                    (entrada
                        ? '<span class="dash-muted">Fatura n.º <strong>' + (ed ? esc(ed.fatura) : proximaFatura()) + '</strong>' + (ed ? '' : ' (automático)') + '</span>'
                        : '') +
                '</div>' +
                '<div class="dash-form-row">' +
                    '<input class="dash-grow" id="e-desc" maxlength="50" aria-label="Descrição" value="' + val('desc', '') + '" placeholder="' +
                        (entrada ? 'O quê? (ex.: Venda de produtos, Prestação de serviço)' : 'O quê? (ex.: Compra de stock, Eletricidade)') + '">' +
                    '<input class="dash-grow" id="e-quem" list="e-quem-lista" maxlength="40" value="' + val('quem', '') + '" aria-label="' + (entrada ? 'Cliente' : 'Fornecedor') + '" placeholder="' +
                        (entrada ? 'Cliente (opcional)' : 'Fornecedor (opcional)') + '">' +
                    '<datalist id="e-quem-lista">' + conhecidos.map(function (q) { return '<option value="' + esc(q) + '">'; }).join('') + '</datalist>' +
                '</div>' +
                '<div class="dash-form-row">' +
                    '<input id="e-base" inputmode="decimal" aria-label="Valor sem IVA" placeholder="Valor sem IVA" style="width:140px" value="' + (ed ? String(ed.base).replace('.', ',') : '') + '">' +
                    '<select id="e-iva" aria-label="Taxa de IVA">' + opIva + '</select>' +
                    '<span class="dash-muted" id="e-total">' + totalTxt + '</span>' +
                    '<input type="date" id="e-data" aria-label="Data" value="' + (ed ? ed.data : dataParaTexto(HOJE)) + '" style="margin-left:auto">' +
                '</div>' +
                '<div class="dash-form-row">' +
                    '<label class="dash-check"><input type="checkbox" id="e-pago"' + (ed && ed.pago ? ' checked' : '') + '> ' + (entrada ? 'Já recebi' : 'Já paguei') + '</label>' +
                    (entrada ? '' : '<label class="dash-check"><input type="checkbox" id="e-repete"' + (ed && ed.repete ? ' checked' : '') + '> Repetir todos os meses</label>') +
                    '<span style="margin-left:auto"></span>' +
                    (ed ? '<button type="button" class="dash-btn dash-btn-muted" data-e="cancelarEdicao">Cancelar</button>' : '') +
                    '<button class="dash-btn"><i class="ti ti-check" aria-hidden="true"></i>' + (ed ? 'Guardar alterações' : 'Guardar') + '</button>' +
                '</div>' +
                '<p class="dash-msg is-expense" role="alert"></p>' +
                '</form>';
        }

        // ---------- Exportar o mês para o contabilista (CSV) ----------

        function mesesComMovimentos() {
            var chaves = [dataParaTexto(HOJE).slice(0, 7)];
            E.lista.forEach(function (m) {
                var k = m.data.slice(0, 7);
                if (chaves.indexOf(k) === -1) chaves.push(k);
            });
            return chaves.sort().reverse();
        }

        function nomeMes(chave) {
            var p = chave.split('-');
            return MESES_L[+p[1] - 1] + ' de ' + p[0];
        }

        function painelExportar() {
            return '<div class="dash-card dash-stack" style="margin-bottom:14px">' +
                '<p class="dash-card-title" style="margin:0">Exportar para o contabilista</p>' +
                '<p class="dash-muted">Um ficheiro CSV com os movimentos do mês (abre no Excel), com o IVA de cada linha e os totais no fim.</p>' +
                '<div class="dash-form-row">' +
                    '<select id="e-mes" aria-label="Mês a exportar">' + mesesComMovimentos().map(function (k) {
                        return '<option value="' + k + '"' + (k === dataParaTexto(HOJE).slice(0, 7) ? ' selected' : '') + '>' + nomeMes(k) + '</option>';
                    }).join('') + '</select>' +
                    '<button type="button" class="dash-btn" data-e="descarregar"><i class="ti ti-download" aria-hidden="true"></i>Descarregar CSV</button>' +
                    '<button type="button" class="dash-btn dash-btn-muted" data-e="exportar">Fechar</button>' +
                '</div>' +
                '</div>';
        }

        function descarregarCSV(chave) {

            var n2 = function (v) { return r2(v).toFixed(2).replace('.', ','); };
            var cel = function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; };

            var doMes = E.lista.filter(function (m) { return m.data.slice(0, 7) === chave; })
                .sort(function (a, b) { return dataDe(a) - dataDe(b); });

            var linhas = [['Data', 'Tipo', 'Descrição', 'Cliente / Fornecedor', 'N.º fatura', 'Valor sem IVA', 'Taxa IVA', 'IVA', 'Total', 'Estado']];
            var entradas = 0, saidas = 0, ivaC = 0, ivaP = 0;

            doMes.forEach(function (m) {
                var entrada = m.tipo === 'in';
                if (entrada) { entradas += total(m); ivaC += ivaDe(m); } else { saidas += total(m); ivaP += ivaDe(m); }
                linhas.push([
                    m.data.split('-').reverse().join('/'), entrada ? 'Entrada' : 'Saída', m.desc, m.quem, m.fatura,
                    n2(m.base), m.iva + '%', n2(ivaDe(m)), n2(total(m)),
                    m.pago ? (entrada ? 'Recebido' : 'Pago') : (atrasado(m) ? 'Atrasado' : 'Pendente')
                ]);
            });

            linhas.push([]);
            linhas.push(['Total de entradas', '', '', '', '', '', '', '', n2(entradas)]);
            linhas.push(['Total de saídas', '', '', '', '', '', '', '', n2(saidas)]);
            linhas.push(['IVA cobrado', '', '', '', '', '', '', n2(ivaC)]);
            linhas.push(['IVA pago', '', '', '', '', '', '', n2(ivaP)]);
            linhas.push(['IVA a entregar (estimativa)', '', '', '', '', '', '', n2(ivaC - ivaP)]);

            // ";" e vírgula decimal: é o que o Excel em português espera. O BOM garante os acentos.
            var csv = '\ufeff' + linhas.map(function (l) { return l.map(cel).join(';'); }).join('\r\n');
            var nomeFicheiro = 'ordinare-' + (E.nome || 'empresa').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + chave + '.csv';

            var a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
            a.download = nomeFicheiro;
            document.body.appendChild(a);
            a.click();
            window.setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);

            return { ficheiro: nomeFicheiro, n: doMes.length };
        }

        // ---------- Nova empresa ----------

        function formularioEmpresa() {
            return '<form class="dash-card dash-stack" data-f="empresa-nova" novalidate style="margin-bottom:14px">' +
                '<p class="dash-card-title" style="margin:0">Nova empresa</p>' +
                '<div class="dash-form-row">' +
                    '<input class="dash-grow" id="n-empresa" maxlength="50" aria-label="Nome da empresa" placeholder="Nome da empresa">' +
                    '<input id="n-saldo" inputmode="decimal" aria-label="Saldo atual em conta" placeholder="Saldo atual (opcional)" style="width:180px">' +
                    '<button type="button" class="dash-btn dash-btn-muted" data-e="cancelarEmpresa">Cancelar</button>' +
                    '<button class="dash-btn"><i class="ti ti-plus" aria-hidden="true"></i>Criar empresa</button>' +
                '</div>' +
                '<p class="dash-muted">Começa vazia: regista as entradas e saídas dessa empresa à parte. A numeração das faturas também é separada.</p>' +
                '<p class="dash-msg is-expense" role="alert"></p>' +
                '</form>';
        }

        function vistaLista() {

            var base = E.lista.filter(function (m) {
                return (!estado.cliente || m.quem === estado.cliente) && (estado.tipo === 'todos' || m.tipo === estado.tipo);
            });

            var visiveis = base.filter(function (m) { return passaFiltro(m, estado.filtro); })
                .sort(function (a, b) {
                    if (a.pago !== b.pago) return a.pago ? 1 : -1;
                    return a.pago ? dataDe(b) - dataDe(a) : dataDe(a) - dataDe(b);
                });

            var contar = function (f) { return base.filter(function (m) { return passaFiltro(m, f); }).length; };

            var seg = function (attr, atual, ops) {
                return '<div class="dash-seg" role="group">' + ops.map(function (o) {
                    return '<button type="button" data-e="' + attr + '" data-v="' + o[0] + '" aria-pressed="' + (o[0] === atual) + '"' +
                        (o[0] === atual ? ' class="is-active"' : '') + '>' + o[1] + '</button>';
                }).join('') + '</div>';
            };

            viewBox.innerHTML =
                '<div class="dash-view">' +
                (estado.aviso ? '<div class="dash-toast">' + estado.aviso + '</div>' : '') +
                '<div class="dash-form-row" style="justify-content:space-between;margin-bottom:14px">' +
                    '<p class="dash-muted">Tudo o que entra e sai. <strong>Pendente</strong> é o que já está combinado mas ainda não foi pago.</p>' +
                    '<div class="dash-form-row">' +
                        '<button type="button" class="dash-btn dash-btn-muted" data-e="exportar"><i class="ti ti-file-spreadsheet" aria-hidden="true"></i>Exportar mês</button>' +
                        '<button type="button" class="dash-btn' + (estado.formAberto ? ' dash-btn-soft' : '') + '" data-e="form">' +
                            (estado.formAberto ? 'Fechar' : '<i class="ti ti-plus" aria-hidden="true"></i>Registar') + '</button>' +
                    '</div>' +
                '</div>' +
                (estado.exportar ? painelExportar() : '') +
                (estado.formAberto ? formulario() : '') +
                '<section class="dash-card dash-card-list">' +
                    '<div class="dash-form-row" style="justify-content:space-between;margin-bottom:6px">' +
                        seg('filtro', estado.filtro, [
                            ['pendentes', 'Pendentes (' + contar('pendentes') + ')'],
                            ['atrasados', 'Atrasados (' + contar('atrasados') + ')'],
                            ['pagos', 'Pagos (' + contar('pagos') + ')'],
                            ['tudo', 'Tudo (' + contar('tudo') + ')']
                        ]) +
                        seg('tipo', estado.tipo, [['todos', 'Todos'], ['in', 'Entradas'], ['out', 'Saídas']]) +
                    '</div>' +
                    (estado.cliente
                        ? '<div class="dash-form-row"><span class="dash-pill">Só ' + esc(estado.cliente) + '</span><button type="button" class="dash-link-btn" data-e="semCliente">Mostrar todos</button></div>'
                        : '') +
                    (visiveis.map(function (m) { return linha(m, false); }).join('') || '<p class="dash-muted" style="padding:12px 0">Nada para mostrar aqui.</p>') +
                '</section>' +
                '</div>';
        }


        // ---------- Vista: Clientes ----------

        function vistaClientes() {

            var c = {}, nomes = [];

            E.lista.forEach(function (m) {
                if (m.tipo !== 'in' || !m.quem) return;
                if (!c[m.quem]) { c[m.quem] = { total: 0, deve: 0, atraso: 0 }; nomes.push(m.quem); }
                c[m.quem].total += total(m);
                if (!m.pago) c[m.quem].deve += total(m);
                if (atrasado(m)) c[m.quem].atraso += total(m);
            });

            nomes.sort(function (a, b) { return c[b].total - c[a].total; });

            var soma = nomes.reduce(function (s, n) { return s + c[n].total; }, 0) || 1;
            var maior = nomes.length ? c[nomes[0]].total : 1;

            viewBox.innerHTML =
                '<div class="dash-view">' +
                '<p class="dash-muted" style="margin-bottom:14px">Quanto cada cliente te pagou e quanto ainda te deve.</p>' +
                '<section class="dash-card dash-card-list">' +
                    (nomes.length ? nomes.map(function (n) {
                        var x = c[n];
                        return '<div class="dash-client">' +
                            '<strong class="dash-client-name">' + esc(n) + '</strong>' +
                            '<div class="dash-client-bar"><div class="dash-track"><div class="dash-bar" style="width:' + Math.round(x.total / maior * 100) + '%;background:var(--chart)"></div></div>' +
                                '<span class="dash-muted">' + Math.round(x.total / soma * 100) + '%</span></div>' +
                            '<span class="dash-client-num"><span class="dash-muted">Faturado</span> ' + fmt(x.total) + '</span>' +
                            '<span class="dash-client-num' + (x.atraso ? ' is-expense' : '') + '"><span class="dash-muted">Deve</span> ' + (x.deve ? fmt(x.deve) : 'nada') + '</span>' +
                            '<button type="button" class="dash-link-btn" data-e="verCliente" data-v="' + esc(n) + '">Ver movimentos</button>' +
                            '</div>';
                    }).join('') : '<p class="dash-muted" style="padding:6px 0 10px">Ainda não há entradas com cliente. Indica o cliente quando registares uma entrada.</p>') +
                '</section>' +
                (nomes.length > 1 && c[nomes[0]].total / soma > 0.4
                    ? '<p class="dash-muted is-warning" style="margin-top:10px">' + esc(nomes[0]) + ' vale ' + Math.round(c[nomes[0]].total / soma * 100) +
                      '% do que faturaste. Se este cliente falhar, a empresa sente muito.</p>'
                    : '') +
                '</div>';
        }


        // ---------- Render ----------

        function render() {

            var nAtraso = E.lista.filter(atrasado).length;

            var itens = [
                ['inicio', 'Início', 'ti-layout-dashboard'],
                ['lista', 'Entradas e saídas', 'ti-arrows-exchange'],
                ['clientes', 'Clientes', 'ti-users']
            ];

            document.getElementById('dash-nav').innerHTML = itens.map(function (i) {
                return '<button type="button" class="dash-nav-item' + (i[0] === estado.vista ? ' is-active' : '') + '" data-view="' + i[0] + '" aria-label="' + i[1] + '">' +
                    '<i class="ti ' + i[2] + '" aria-hidden="true"></i><span class="dash-nav-label">' + i[1] + '</span>' +
                    (i[0] === 'lista' && nAtraso ? '<span class="dash-badge">' + nAtraso + '</span>' : '') +
                    '</button>';
            }).join('');

            var u = lerUtilizador();
            var primeiro = u.nome ? u.nome.trim().split(/\s+/)[0] : '';

            document.getElementById('dash-title').textContent =
                estado.vista === 'inicio' ? (primeiro ? 'Olá, ' + primeiro : 'Início')
                    : estado.vista === 'lista' ? 'Entradas e saídas' : 'Clientes';

            document.getElementById('dash-sub').textContent = (E.nome || 'A tua empresa') + ' · ' + HOJE.getDate() + ' de ' + MESES_L[HOJE.getMonth()] + ' de ' + HOJE.getFullYear();

            // Escolher a empresa
            var caixaEmpresas = document.getElementById('dash-empresas');
            if (caixaEmpresas) {
                caixaEmpresas.innerHTML =
                    (dados.empresas.length > 1
                        ? '<select id="e-empresa" aria-label="Empresa">' + dados.empresas.map(function (x) {
                            return '<option value="' + x.id + '"' + (x.id === E.id ? ' selected' : '') + '>' + esc(x.nome) + '</option>';
                          }).join('') + '</select>'
                        : '') +
                    '<button type="button" class="dash-btn dash-btn-muted" data-e="novaEmpresa"><i class="ti ti-building-plus" aria-hidden="true"></i>Nova empresa</button>';
            }

            if (observador) { observador.disconnect(); observador = null; }

            ({ inicio: vistaInicio, lista: vistaLista, clientes: vistaClientes })[estado.vista]();

            if (estado.novaEmpresa) viewBox.insertAdjacentHTML('afterbegin', formularioEmpresa());

            estado.destaque = null;
            estado.aviso = '';

            guardar();
        }


        // ---------- Eventos ----------

        function achar(id) {
            return E.lista.filter(function (m) { return m.id === id; })[0];
        }

        dashApp.addEventListener('click', function (ev) {

            var nav = ev.target.closest('[data-view]');

            if (nav) {
                estado.vista = nav.getAttribute('data-view');
                estado.formAberto = false;
                estado.cliente = '';
                render();
                return;
            }

            var t = ev.target.closest('[data-e]');
            if (!t) return;

            var a = t.getAttribute('data-e'), v = t.getAttribute('data-v');

            if (a === 'filtro') { estado.filtro = v; render(); return; }
            if (a === 'tipo') { estado.tipo = v; render(); return; }
            if (a === 'semCliente') { estado.cliente = ''; render(); return; }

            if (a === 'verCliente') {
                estado.vista = 'lista'; estado.cliente = v; estado.filtro = 'tudo'; estado.tipo = 'todos';
                render();
                return;
            }

            if (a === 'novaEmpresa') { estado.novaEmpresa = true; render(); document.getElementById('n-empresa').focus(); return; }
            if (a === 'cancelarEmpresa') { estado.novaEmpresa = false; render(); return; }

            if (a === 'exportar') { estado.exportar = !estado.exportar; render(); return; }

            if (a === 'descarregar') {
                var r = descarregarCSV(document.getElementById('e-mes').value);
                estado.aviso = 'Ficheiro <strong>' + esc(r.ficheiro) + '</strong> descarregado (' + r.n + (r.n === 1 ? ' movimento' : ' movimentos') + ').';
                estado.exportar = false;
                render();
                return;
            }

            if (a === 'cancelarEdicao') { estado.editarId = null; estado.formAberto = false; render(); return; }

            if (a === 'editar') {
                estado.editarId = +t.getAttribute('data-id');
                estado.formAberto = true;
                render();
                document.getElementById('e-desc').focus();
                window.scrollTo({ top: 0, behavior: 'smooth' });
                return;
            }

            if (a === 'form') {
                estado.editarId = null;
                estado.formAberto = !estado.formAberto;
                render();
                if (estado.formAberto) document.getElementById('e-desc').focus();
                return;
            }

            if (a === 'novoTipo') {
                estado.novoTipo = v;
                render();
                document.getElementById('e-desc').focus();
                return;
            }

            var m = achar(+t.getAttribute('data-id'));
            if (!m) return;

            if (a === 'pagar') {
                if (m.repete) {
                    // Despesa fixa: regista o pagamento deste mês e passa a próxima para o mês seguinte
                    var pago = Object.assign({}, m, { id: novoId(dados), pago: true, repete: false, data: dataParaTexto(HOJE) });
                    E.lista.push(pago);
                    m.data = dataParaTexto(mesSeguinte(dataDe(m), 1));
                    estado.aviso = '<strong>' + esc(m.desc) + '</strong> · pago. A próxima vez fica para ' + fmtD(dataDe(m)) + '.';
                    estado.destaque = pago.id;
                } else {
                    m.pago = true;
                    m.data = dataParaTexto(HOJE);
                    estado.aviso = '<strong>' + esc(m.desc) + '</strong> · ' + (m.tipo === 'in' ? 'recebido' : 'pago') + '. Tens agora ' + fmt(saldo()) + '.';
                    estado.destaque = m.id;
                }
                render();
                return;
            }

            if (a === 'anular') {
                m.pago = false;
                estado.aviso = '<strong>' + esc(m.desc) + '</strong> voltou a pendente.';
                estado.destaque = m.id;
                render();
                return;
            }

            if (a === 'apagar') {
                E.lista = E.lista.filter(function (x) { return x !== m; });
                estado.aviso = '<strong>' + esc(m.desc) + '</strong> foi apagado da lista.';
                render();
            }
        });

        // Total com IVA enquanto se escreve
        dashApp.addEventListener('input', function (ev) {
            if (ev.target.id !== 'e-base' && ev.target.id !== 'e-iva') return;
            var b = num(document.getElementById('e-base').value), tx = +document.getElementById('e-iva').value;
            document.getElementById('e-total').textContent = 'Total: ' + fmt(b * (1 + tx / 100)) + (tx ? ' (IVA ' + fmt(b * tx / 100) + ')' : '');
        });

        dashApp.addEventListener('change', function (ev) {
            if (ev.target.id === 'e-iva') ev.target.dispatchEvent(new Event('input', { bubbles: true }));
            if (ev.target.id === 'e-empresa') {
                dados.empresaAtiva = +ev.target.value;
                E = empresaAtiva();
                estado.cliente = '';
                estado.formAberto = false;
                estado.editarId = null;
                estado.exportar = false;
                render();
            }
        });

        dashApp.addEventListener('submit', function (ev) {

            var fe = ev.target.closest('form[data-f="empresa-nova"]');

            if (fe) {
                ev.preventDefault();
                var nomeEmp = document.getElementById('n-empresa').value.trim();
                if (!nomeEmp) {
                    fe.querySelector('.dash-msg').textContent = 'Dá um nome à empresa.';
                    document.getElementById('n-empresa').focus();
                    return;
                }
                var nova = empresaNova(novoId(dados), nomeEmp, r2(num(document.getElementById('n-saldo').value)));
                dados.empresas.push(nova);
                dados.empresaAtiva = nova.id;
                E = nova;
                estado.novaEmpresa = false;
                estado.vista = 'inicio';
                estado.aviso = 'Empresa <strong>' + esc(nomeEmp) + '</strong> criada. Podes trocar de empresa no canto superior direito.';
                render();
                return;
            }

            var f = ev.target.closest('form[data-f="movimento"]');
            if (!f) return;
            ev.preventDefault();

            var msg = f.querySelector('.dash-msg');
            var erro = function (texto, campo) {
                msg.textContent = texto;
                if (campo) document.getElementById(campo).focus();
            };

            var desc = document.getElementById('e-desc').value.trim();
            var base = num(document.getElementById('e-base').value);
            var data = document.getElementById('e-data').value;

            if (!desc) return erro('Escreve o que é (ex.: Venda de produtos, Eletricidade).', 'e-desc');
            if (!(base > 0)) return erro('Indica o valor sem IVA.', 'e-base');
            if (!data) return erro('Indica a data.', 'e-data');

            var ed = estado.editarId ? achar(estado.editarId) : null;
            var entrada = (ed ? ed.tipo : estado.novoTipo) === 'in';
            var repete = !entrada && document.getElementById('e-repete').checked;
            var pago = document.getElementById('e-pago').checked;

            // Editar: atualiza o movimento (o tipo e o número da fatura não mudam)
            if (ed) {
                ed.desc = desc;
                ed.quem = document.getElementById('e-quem').value.trim();
                ed.base = r2(base);
                ed.iva = +document.getElementById('e-iva').value;
                ed.data = data;
                ed.pago = pago && !repete;
                ed.repete = repete;
                if (repete && pago) {
                    E.lista.push(Object.assign({}, ed, { id: novoId(dados), repete: false, pago: true }));
                    ed.data = dataParaTexto(mesSeguinte(textoParaData(data), 1));
                }
                estado.editarId = null;
                estado.formAberto = false;
                estado.destaque = ed.id;
                estado.aviso = '<strong>' + esc(desc) + '</strong> · alterações guardadas.';
                render();
                return;
            }

            var novo = {
                id: novoId(dados),
                tipo: estado.novoTipo,
                desc: desc,
                quem: document.getElementById('e-quem').value.trim(),
                base: r2(base),
                iva: +document.getElementById('e-iva').value,
                data: data,
                pago: pago,
                repete: repete,
                fatura: ''
            };

            if (entrada) {
                novo.fatura = proximaFatura();
                E.seqFatura = { ano: HOJE.getFullYear(), n: (E.seqFatura.ano === HOJE.getFullYear() ? E.seqFatura.n : 0) + 1 };
            }

            // Despesa fixa já paga: fica o pagamento deste mês e a próxima vez pendente
            if (repete && pago) {
                E.lista.push(Object.assign({}, novo, { id: novoId(dados), repete: false }));
                novo.pago = false;
                novo.data = dataParaTexto(mesSeguinte(textoParaData(data), 1));
            }

            E.lista.push(novo);

            estado.formAberto = false;
            estado.filtro = novo.pago ? 'pagos' : 'pendentes';
            estado.destaque = novo.id;
            estado.aviso = '<strong>' + esc(desc) + '</strong> · registado' + (novo.pago ? '' : ' como pendente') +
                (novo.fatura ? ' com a fatura ' + novo.fatura : '') + '.' + (novo.repete ? ' Repete todos os meses.' : '') + ' Já conta para a previsão.';

            render();
        });

        render();
    }

})();
