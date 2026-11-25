// ====================================
// GRUPO: ABA "MEMBROS E ACERTOS" / "MEMBROS E CAIXA"
// Membros, regra de divisão, quem deve a quem (dividir despesas) ou quotas (caixa comum),
// e o cartão "Grupo" (mudar o nome, sair, apagar).
// Precisa de: dashboard.js, grupos.js
// ====================================

'use strict';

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

// Valores fixos: cada membro escolhe € (valor fixo em cada despesa) ou % (do que sobra)
function linhasValorFixo(d, bloqueado) {

    var dis = bloqueado ? ' disabled' : '';

    var linhas = d.members.map(function (m) {

        var u = unidadeDe(d, m);
        var valor = u === 'eur'
            ? (d.regra.fixo[m] == null ? '0' : d.regra.fixo[m])
            : (d.regra.pct[m] == null ? '0' : d.regra.pct[m]);

        return '<label class="dash-pct-row"><span>' + esc(m) + '</span>' +
            '<input inputmode="decimal" ' + (u === 'eur' ? 'data-fixo' : 'data-pct') + '="' + esc(m) + '" value="' + esc(valor) + '"' + dis +
                ' aria-label="' + (u === 'eur' ? 'Valor fixo de ' : 'Percentagem de ') + esc(m) + '">' +
            '<select data-unid="' + esc(m) + '"' + dis + ' aria-label="€ ou % para ' + esc(m) + '">' +
                '<option value="eur"' + (u === 'eur' ? ' selected' : '') + '>€</option>' +
                '<option value="pct"' + (u === 'pct' ? ' selected' : '') + '>%</option>' +
            '</select></label>';
    }).join('');

    var fixos = d.members.filter(function (m) { return unidadeDe(d, m) === 'eur'; });
    var percs = d.members.filter(function (m) { return unidadeDe(d, m) === 'pct'; });
    var somaFixos = fixos.reduce(function (s, m) { return s + Math.max(0, num(d.regra.fixo[m])); }, 0);
    var somaPct = percs.reduce(function (s, m) { return s + Math.max(0, num(d.regra.pct[m])); }, 0);

    var resumo = fixos.length
        ? 'Valores fixos: ' + fmt(somaFixos) + ' por despesa. '
        : '';

    resumo += percs.length
        ? 'O resto é dividido por ' + percs.map(esc).join(', ') + ' (' + String(r2(somaPct)).replace('.', ',') + '%' +
            (Math.abs(somaPct - 100) < .5 ? '' : '; devia dar 100%, é ajustado na proporção') + ').'
        : 'O que sobrar é dividido em partes iguais.';

    return linhas +
        '<p class="dash-msg ' + (!percs.length || Math.abs(somaPct - 100) < .5 ? 'is-income' : 'is-warning') + '">' + resumo + '</p>';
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
                    controloSeg('data-regra', d.regra.mode, [['iguais', 'Partes iguais'], ['fixo', 'Valores fixos']], !gere) +
                    (d.regra.mode === 'fixo' ? linhasValorFixo(d, !gere) : '') +
                    '<p class="dash-muted">' + (d.regra.mode === 'fixo'
                        ? 'Em cada despesa, quem tem € paga esse valor fixo e quem tem % paga essa parte do que sobra. Só conta quem foi escolhido na despesa.'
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


// ---------- Eventos ----------

function cliqueMembros(T) {

    var g = conta();

    var pagar = T.closest('[data-pagar]');
    if (pagar) {
        var pg = calcAcertos(g).pagamentos[+pagar.getAttribute('data-pagar')];
        if (pg) g.acertos.push({ from: pg.from, to: pg.to, amount: pg.v, by: meuNome(), data: hoje() });
        render();
        return true;
    }

    if (T.closest('[data-undo-acerto]')) { g.acertos.pop(); render(); return true; }

    var acaoGrupo = T.closest('[data-g]');
    if (acaoGrupo) {

        var ag = acaoGrupo.getAttribute('data-g');

        if (ag === 'sair') {
            if (acaoGrupo.getAttribute('aria-disabled') === 'true') {
                estado.msgGrupo = acaoGrupo.closest('.dash-card').querySelector('.dash-msg').textContent;
                render();
                return true;
            }
            dados.grupos = dados.grupos.filter(function (x) { return x !== g; });
            estado.grupoId = null;
            estado.avisoLista = 'Saíste do grupo "' + g.name + '".';
            render();
            return true;
        }

        if (ag === 'apagar' && souResponsavel(g)) { estado.confirmarApagar = true; estado.msgGrupo = ''; render(); return true; }
        if (ag === 'apagar-nao') { estado.confirmarApagar = false; render(); return true; }

        if (ag === 'apagar-sim' && souResponsavel(g)) {
            dados.grupos = dados.grupos.filter(function (x) { return x !== g; });
            estado.grupoId = null;
            estado.confirmarApagar = false;
            estado.avisoLista = 'O grupo "' + g.name + '" foi apagado.';
            render();
            return true;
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
        return true;
    }

    var regra = T.closest('[data-regra]');
    if (regra && souResponsavel(g)) { g.regra.mode = regra.getAttribute('data-regra'); render(); return true; }

    var resp = T.closest('[data-resp]');
    if (resp) {
        g.responsavel = resp.getAttribute('data-resp');
        estado.msgMembros = g.responsavel + ' passa a ser responsável do grupo. A partir de agora é quem gere os membros e as regras.';
        estado.msgMembrosOk = true;
        render();
        return true;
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
            delete g.regra.fixo[quem];
            delete g.regra.unid[quem];
            if (estado.chips) estado.chips = estado.chips.filter(function (x) { return x !== quem; });
            estado.msgMembros = quem + ' saiu do grupo.';
            estado.msgMembrosOk = true;
        }
        render();
        return true;
    }

    return false;
}

function mudancaMembros(T) {

    if (T.hasAttribute('data-pct')) {
        conta().regra.pct[T.getAttribute('data-pct')] = T.value.trim();
        renderDepoisDoClique();
        return true;
    }

    if (T.hasAttribute('data-fixo')) {
        conta().regra.fixo[T.getAttribute('data-fixo')] = T.value.trim();
        renderDepoisDoClique();
        return true;
    }

    if (T.hasAttribute('data-unid')) {
        conta().regra.unid[T.getAttribute('data-unid')] = T.value;
        renderDepoisDoClique();
        return true;
    }

    if (T.hasAttribute('data-quota')) {
        conta().quota = Math.max(0, r2(num(T.value)));
        renderDepoisDoClique();
        return true;
    }

    return false;
}

// Formulários da aba Membros (Enter também funciona)
function submeterMembros(e) {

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
}
