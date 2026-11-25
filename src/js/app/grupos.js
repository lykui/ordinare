// ====================================
// GRUPOS: regras e contas (sem HTML)
// Criar um grupo, quem deve a quem, quotas da caixa comum, quem pode sair.
// Precisa de: utils.js, dados.js
// ====================================

'use strict';

// Tipos de grupo:
//  'dividir' -> cada um paga despesas e calcula-se quem deve a quem (colegas de casa, viagens)
//  'caixa'   -> cada um mete uma quota mensal e as despesas saem da caixa (casal, família)
var TIPOS_GRUPO = {
    dividir: 'Dividir despesas',
    caixa: 'Caixa comum'
};


var CATEGORIAS_GRUPO = {
    income: ['Contribuição', 'Outros'],
    expense: ['Habitação', 'Alimentação', 'Contas', 'Subscrições', 'Lazer', 'Outras']
};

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


// ---------- Responsável e acertos ----------

function souResponsavel(d) {
    return meuNome() === d.responsavel;
}

// "Valores fixos": cada membro paga um valor fixo (€) ou uma percentagem (%) de cada despesa
function unidadeDe(d, m) {
    return d.regra.unid[m] === 'pct' ? 'pct' : 'eur';
}

// Quanto cabe a cada pessoa de uma despesa (só entre as pessoas escolhidas nela).
//  - Partes iguais: valor / número de pessoas.
//  - Valores fixos: primeiro os valores fixos em €; o que sobra é dividido pelas
//    percentagens de quem escolheu %. Se ninguém escolheu %, o que sobra é dividido
//    em partes iguais. Se os fixos passarem o valor da despesa, são reduzidos na proporção.
function partesDespesa(d, valor, parts) {

    var parte = {};

    if (d.regra.mode !== 'fixo') {
        parts.forEach(function (p) { parte[p] = valor / parts.length; });
        return parte;
    }

    var fixos = parts.filter(function (p) { return unidadeDe(d, p) === 'eur'; });
    var percs = parts.filter(function (p) { return unidadeDe(d, p) === 'pct'; });

    var somaFixos = fixos.reduce(function (s, p) { return s + Math.max(0, num(d.regra.fixo[p])); }, 0);
    var escala = somaFixos > valor ? valor / somaFixos : 1;

    parts.forEach(function (p) { parte[p] = 0; });
    fixos.forEach(function (p) { parte[p] = Math.max(0, num(d.regra.fixo[p])) * escala; });

    var resto = valor - somaFixos * escala;
    if (resto < .005) return parte;

    if (percs.length) {
        var somaPct = percs.reduce(function (s, p) { return s + Math.max(0, num(d.regra.pct[p])); }, 0);
        percs.forEach(function (p) {
            parte[p] += somaPct > 0 ? resto * Math.max(0, num(d.regra.pct[p])) / somaPct : resto / percs.length;
        });
    } else {
        parts.forEach(function (p) { parte[p] += resto / parts.length; });
    }

    return parte;
}

// Dividir despesas: quanto cada um pagou, a sua parte, o saldo e quem paga a quem
function calcAcertos(d) {

    var pago = {}, parte = {}, saldo = {};

    d.members.forEach(function (m) { pago[m] = 0; parte[m] = 0; });

    d.tx.forEach(function (t) {

        if (t.type !== 'expense') return;

        var parts = (t.parts || d.members).filter(function (p) { return p in parte; });
        if (!parts.length) return;

        var desta = partesDespesa(d, t.amount, parts);

        parts.forEach(function (p) { parte[p] += desta[p]; });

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
