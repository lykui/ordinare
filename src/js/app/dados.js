// ====================================
// DADOS (localStorage)
// Sem backend: tudo fica guardado no browser.
// Para recomeçar, apagar as chaves 'ordinare-dados' e 'ordinare-utilizador'.
// Tudo passa por lerDados() / guardarDados(): quando houver PHP, só muda este ficheiro.
// Precisa de: utils.js
// ====================================

'use strict';

var CHAVE_DADOS = 'ordinare-dados';
var CHAVE_UTILIZADOR = 'ordinare-utilizador';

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


// ---------- Conta nova (tudo a zero) ----------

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


// ---------- Ler e guardar ----------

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


// ---------- Migrações de versões antigas ----------

// Garante que um grupo (mesmo guardado por uma versão antiga) tem todos os campos
function normalizarGrupo(g) {
    g.tipo = g.tipo === 'caixa' ? 'caixa' : 'dividir';
    g.acertos = g.acertos || [];
    g.regra = g.regra || { mode: 'iguais', pct: {} };
    g.regra.pct = g.regra.pct || {};
    g.regra.fixo = g.regra.fixo || {};   // valor fixo (€) de cada membro em cada despesa
    g.regra.unid = g.regra.unid || {};   // 'eur' (valor fixo) ou 'pct' (percentagem)
    // A opção "Percentagens" passou a "Valores fixos", onde cada um escolhe € ou %
    if (g.regra.mode === 'percent') {
        g.regra.mode = 'fixo';
        g.members.forEach(function (m) { if (!g.regra.unid[m]) g.regra.unid[m] = 'pct'; });
    }
    g.quota = g.quota || 0;
    return g;
}

// Dia n do mês atual, sem passar de hoje
function dataEsteMes(n) {
    var h = hojeData();
    return dataParaTexto(new Date(h.getFullYear(), h.getMonth(), Math.min(n, h.getDate())));
}

// Versões antigas guardavam só o dia do mês (d: 8). Passa a ser uma data completa.
function migrarDatas(lista) {
    (lista || []).forEach(function (x) {
        if (!x.data) x.data = dataEsteMes(x.d || 1);
        delete x.d;
    });
}


// ---------- Registo -> dashboard ----------

// Os dados do registo chegam no endereço (ver irParaDashboard em registo.js).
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

    // Conta nova começa tudo a zero
    guardarDados(dadosIniciais());

    ['registo', 'nome', 'username', 'conta', 'empresa'].forEach(function (k) { q.delete(k); });

    try {
        history.replaceState(null, '', window.location.pathname.split('/').pop() + (q.toString() ? '?' + q.toString() : ''));
    } catch (err) { /* file:// em alguns browsers */ }
}
