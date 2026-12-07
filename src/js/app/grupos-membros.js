// ====================================
// GRUPO: ABA "MEMBROS E ACERTOS" / "MEMBROS E CAIXA"
// Membros, convites, código, regra de divisão, quem deve a quem ou quotas,
// e o cartão "Grupo" (mudar o nome, sair, apagar).
// As contas são todas feitas no servidor: aqui só se mostra e se pede.
// Precisa de: dashboard.js, transacoes.js, pesquisa.js
// ====================================

'use strict';

function souResponsavel(g) {
    return g.eu === g.responsavel;
}

function controloSeg(attr, atual, opcoes, bloqueado) {
    return '<div class="dash-seg" role="group">' + opcoes.map(function (o) {
        return '<button type="button" ' + attr + '="' + o[0] + '" aria-pressed="' + (o[0] === atual) + '"' +
            (o[0] === atual ? ' class="is-active"' : '') + (bloqueado ? ' disabled' : '') + '>' + o[1] + '</button>';
    }).join('') + '</div>';
}

function cartaoMembros(g) {

    var gere = souResponsavel(g);

    var linhas = g.members.map(function (m) {

        var p = g.pessoas[m];

        return '<div class="dash-tx">' +
            avatarHtml(p) +
            '<span class="dash-tx-body">' + esc(p.nome) + (m === g.eu ? ' <span class="dash-muted">(tu)</span>' : '') +
                '<br><span class="dash-muted">@' + esc(p.username) + '</span></span>' +
            (m === g.responsavel
                ? '<span class="dash-pill">Responsável</span>'
                : gere
                    ? '<button type="button" class="dash-link-btn" data-resp="' + m + '">Tornar responsável</button>' +
                      '<button type="button" class="dash-link-btn ' + (p.bloqueio ? 'is-off' : 'is-danger') + '" data-rem="' + m + '" title="' + esc(p.bloqueio || 'Remover do grupo') + '">Remover</button>'
                    : '') +
            '</div>';
    }).join('');

    var pendentes = g.convites.map(function (c) {
        return '<div class="dash-tx">' + avatarHtml(c) +
            '<span class="dash-tx-body">' + esc(c.nome) + '<br><span class="dash-muted">@' + esc(c.username) + ' · convite por responder</span></span>' +
            '<button type="button" class="dash-link-btn" data-cancelar-convite="' + c.id + '">Cancelar</button></div>';
    }).join('');

    return '<section class="dash-card dash-card-list">' +
        '<div class="dash-card-head"><p class="dash-card-title">Membros</p>' +
            '<span class="dash-muted">' + (gere ? 'És o responsável' : 'Só ' + esc(nomeMembro(g, g.responsavel)) + ' pode gerir membros') + '</span></div>' +
        linhas + pendentes +
        (gere ? '<p class="dash-muted" style="margin:12px 0 6px">Convidar alguém</p><div id="convidar-pessoa" style="margin-bottom:10px"></div>' : '') +
        '</section>';
}

function cartaoCodigo(g) {
    if (!souResponsavel(g)) return '';

    return '<section class="dash-card dash-stack">' +
        '<p class="dash-card-title" style="margin:0">Código do grupo</p>' +
        '<p class="codigo-grande">' + esc(g.codigo) + '</p>' +
        '<p class="dash-muted">Quem tiver este código entra no grupo, em “Os meus grupos → Entrar com código”.</p>' +
        '<div class="dash-form-row">' +
            '<button type="button" class="dash-btn dash-btn-soft" data-copiar="' + esc(g.codigo) + '"><i class="ti ti-copy" aria-hidden="true"></i>Copiar</button>' +
            '<button type="button" class="dash-btn dash-btn-muted" data-g="codigo-novo">Gerar outro</button>' +
        '</div></section>';
}

// Cartão "Grupo": mudar o nome, sair, apagar
function cartaoGrupo(g) {

    var gere = souResponsavel(g);
    var podeSair = g.pessoas[g.eu].bloqueio;

    if (gere) podeSair = g.members.length === 1
        ? 'És a única pessoa no grupo.'
        : 'Para saíres, passa primeiro o papel de responsável a outra pessoa.';

    return '<section class="dash-card dash-stack">' +
        '<p class="dash-card-title">Grupo</p>' +
        (gere
            ? '<form class="dash-form-row" data-f="grupo-nome" novalidate>' +
                '<input class="dash-grow" id="g-nome" maxlength="80" aria-label="Nome do grupo" value="' + esc(g.name) + '">' +
                '<button class="dash-btn dash-btn-soft">Mudar o nome</button></form>'
            : '') +
        (estado.confirmarApagar
            ? '<div class="dash-confirm"><p><strong>Apagar "' + esc(g.name) + '"?</strong> Não dá para desfazer. Um grupo com movimentos não pode ser apagado.</p>' +
                '<div class="dash-form-row"><button type="button" class="dash-btn dash-btn-danger" data-g="apagar-sim">Sim, apagar o grupo</button>' +
                '<button type="button" class="dash-btn dash-btn-muted" data-g="apagar-nao">Cancelar</button></div></div>'
            : '<div class="dash-form-row">' +
                '<button type="button" class="dash-btn dash-btn-muted" data-g="sair">Sair do grupo</button>' +
                (gere ? '<button type="button" class="dash-link-btn is-danger" data-g="apagar">Apagar grupo</button>' : '') +
              '</div>') +
        '<p class="dash-muted">' + esc(podeSair) + '</p>' +
        '</section>';
}

function vistaMembros() {
    var g = conta();
    if (g.tipo === 'caixa') vistaCaixa(g); else vistaAcertos(g);

    if (souResponsavel(g)) {
        criarPesquisa(document.getElementById('convidar-pessoa'), {
            grupoId: g.id,
            rotulo: 'Convidar alguém para o grupo',
            aoEscolher: function (p) {
                executar('convidar', { grupo_id: g.id, utilizador: p.id }, 'Convite enviado a @' + p.username + '.');
            }
        });
    }
}

// ---- Dividir despesas ----

function cartaoRegra(g) {

    var gere = souResponsavel(g), dis = gere ? '' : ' disabled';
    var modo = estado.rascunhoModo || g.modo;

    var linhas = modo !== 'fixos' ? '' : g.members.map(function (m) {
        var p = g.pessoas[m];
        return '<div class="dash-pct-row" data-regra-membro="' + m + '"><span>' + esc(p.nome) + '</span>' +
            '<input inputmode="decimal" value="' + (p.valor === null ? '' : String(p.valor).replace('.', ',')) + '"' + dis + ' aria-label="Valor de ' + esc(p.nome) + '">' +
            '<select' + dis + ' aria-label="Como paga ' + esc(p.nome) + '">' +
                '<option value="">parte do resto</option>' +
                '<option value="eur"' + (p.unidade === 'eur' ? ' selected' : '') + '>€ fixos</option>' +
                '<option value="pct"' + (p.unidade === 'pct' ? ' selected' : '') + '>% do resto</option>' +
            '</select></div>';
    }).join('');

    return '<form class="dash-card dash-stack" data-f="regra" novalidate>' +
        '<div class="dash-card-head" style="margin:0"><p class="dash-card-title">Como dividem as despesas</p>' +
            (gere ? '' : '<span class="dash-muted">Só ' + esc(nomeMembro(g, g.responsavel)) + ' pode alterar</span>') + '</div>' +
        controloSeg('data-modo-regra', modo, [['iguais', 'Partes iguais'], ['fixos', 'Valores fixos']], !gere) +
        linhas +
        '<p class="dash-muted">' + (modo === 'fixos'
            ? 'Primeiro pagam-se os valores em €; do que sobra, cada um paga a sua %, e o resto divide-se por quem não tem regra. A regra só vale para despesas novas.'
            : 'Cada despesa é dividida em partes iguais pelas pessoas escolhidas nela.') + '</p>' +
        (gere ? '<div><button class="dash-btn">Guardar regra</button></div>' : '') +
        '</form>';
}

function vistaAcertos(g) {

    var pagamentos = g.pagamentos.length
        ? g.pagamentos.map(function (p, i) {
            var posso = souResponsavel(g) || p.from === g.eu || p.to === g.eu;
            return '<div class="dash-settle"><span><strong>' + esc(nomeMembro(g, p.from)) + '</strong> paga <strong class="dash-accent">' + fmt(p.v) +
                '</strong> a <strong>' + esc(nomeMembro(g, p.to)) + '</strong></span>' +
                (posso ? '<button type="button" class="dash-btn" data-pagar="' + i + '">Registar pagamento</button>' : '') + '</div>';
        }).join('')
        : '<div class="dash-settle"><span class="is-income"><strong>' +
            (g.tx.length ? 'Está tudo acertado. Ninguém deve nada a ninguém.' : 'Ainda não há despesas.') +
          '</strong></span></div>';

    var cartoes = g.members.map(function (m) {

        var p = g.pessoas[m], s = p.saldo;
        var coberto = p.parte - Math.max(0, -s);
        var cls = s < 0 ? 'is-expense' : s > 0 ? 'is-income' : 'dash-accent';
        var cor = s < 0 ? 'var(--expense)' : s > 0 ? 'var(--income)' : 'var(--chart)';

        return '<div class="dash-card dash-member-card">' +
            '<div class="dash-card-head"><span class="pessoa-linha">' + avatarHtml(p) + '<strong>' + esc(p.nome) + '</strong></span>' +
                (m === g.responsavel ? '<span class="dash-pill">Responsável</span>' : '') + '</div>' +
            '<p class="dash-muted">Pagou ' + fmt(p.pago) + ' · parte ' + fmt(p.parte) + '</p>' +
            barra(p.parte > 0 ? Math.round(coberto / p.parte * 100) : 100, cor) +
            '<p class="dash-member-status ' + cls + '">' + (s < 0 ? 'Deve ' + fmt(-s) : s > 0 ? 'Recebe ' + fmt(s) : 'Quite') + '</p>' +
            '</div>';
    }).join('');

    var despesas = g.tx.slice().sort(maisRecente).map(function (t) {
        var quem = t.parts.length === g.members.length
            ? 'todos'
            : t.parts.map(function (m) { return esc(nomeMembro(g, m)); }).join(', ');
        return '<div class="dash-tx"><div class="dash-tx-body"><p class="dash-tx-desc">' + esc(t.desc) + '</p>' +
            '<p class="dash-tx-meta">Pago por ' + esc(nomeMembro(g, t.by)) + ' · ' + dataCurta(t.data) + ' · dividido por ' + quem + '</p></div>' +
            '<span class="dash-tx-amount">' + fmt(t.amount) + '</span>' +
            (t.apagar ? '<button type="button" class="dash-link-btn is-danger" data-del="' + t.id + '" aria-label="Apagar ' + esc(t.desc) + '">Apagar</button>' : '') +
            '</div>';
    }).join('') || '<p class="dash-muted" style="padding:6px 0 10px">Ainda não há despesas.</p>';

    var historico = g.acertos.slice().reverse().map(function (a) {
        var posso = souResponsavel(g) || a.from === g.eu || a.to === g.eu;
        return '<div class="dash-tx"><span class="dash-tx-body">' + esc(nomeMembro(g, a.from)) + ' pagou <strong>' + fmt(a.amount) + '</strong> a ' + esc(nomeMembro(g, a.to)) +
            '<br><span class="dash-tx-meta">' + dataCurta(a.data) + '</span></span>' +
            (posso ? '<button type="button" class="dash-link-btn" data-undo-acerto="' + a.id + '">Anular</button>' : '') + '</div>';
    }).join('') || '<p class="dash-muted" style="padding:6px 0 10px">Ainda não há pagamentos registados.</p>';

    viewBox.innerHTML =
        '<div class="dash-view">' +

        '<section class="dash-card dash-banner dash-banner-col">' +
            '<div class="dash-card-head"><p class="dash-card-title">Para ficarem quites</p><span class="dash-muted">' +
                (g.pagamentos.length === 1 ? '1 pagamento resolve tudo' : g.pagamentos.length > 1 ? g.pagamentos.length + ' pagamentos resolvem tudo' : '') +
            '</span></div>' + pagamentos +
        '</section>' +

        '<div class="dash-grid">' + cartoes + '</div>' +

        '<div class="dash-grid dash-grid-wide">' +
            '<div class="dash-stack">' +
                '<section class="dash-card dash-card-list">' +
                    '<div class="dash-card-head"><p class="dash-card-title">Despesas</p>' +
                        '<button type="button" class="dash-btn" data-view="tx"><i class="ti ti-plus" aria-hidden="true"></i>Adicionar despesa</button></div>' +
                    despesas +
                '</section>' +
                '<section class="dash-card dash-card-list"><p class="dash-card-title">Histórico de acertos</p>' + historico + '</section>' +
            '</div>' +
            '<div class="dash-stack">' +
                cartaoMembros(g) +
                cartaoCodigo(g) +
                cartaoRegra(g) +
                cartaoGrupo(g) +
            '</div>' +
        '</div>' +
        '</div>';
}

// ---- Caixa comum ----

function cartaoQuotas(g) {

    var gere = souResponsavel(g), dis = gere ? '' : ' disabled';
    var total = r2(g.members.reduce(function (s, m) { return s + g.pessoas[m].quota; }, 0));
    var iguais = g.members.every(function (m) { return Math.abs(g.pessoas[m].quota - total / g.members.length) < .02; });
    var modo = estado.rascunhoModo || (iguais ? 'iguais' : 'prop');

    var linhas = modo !== 'prop' ? '' : g.members.map(function (m) {
        var p = total > 0 ? Math.round(g.pessoas[m].quota / total * 10000) / 100 : 0;
        return '<label class="dash-pct-row"><span>' + esc(nomeMembro(g, m)) + '</span>' +
            '<input inputmode="decimal" data-pct="' + m + '" value="' + String(p).replace('.', ',') + '"' + dis + '><span class="dash-muted">%</span></label>';
    }).join('');

    return '<form class="dash-card dash-stack" data-f="quotas" novalidate>' +
        '<div class="dash-card-head" style="margin:0"><p class="dash-card-title">Regras da caixa</p>' +
            '<span class="dash-muted">' + (gere ? 'Podes alterar: és o responsável' : 'Só ' + esc(nomeMembro(g, g.responsavel)) + ' pode alterar') + '</span></div>' +
        '<label class="dash-pct-row"><span>Quota mensal do grupo</span>' +
            '<input inputmode="decimal" id="q-total" value="' + String(total).replace('.', ',') + '"' + dis + ' style="width:110px"><span class="dash-muted">€</span></label>' +
        controloSeg('data-modo-regra', modo, [['iguais', 'Partes iguais'], ['prop', 'Por percentagem']], !gere) +
        linhas +
        '<p class="dash-muted">As despesas saem da caixa, por isso não há dívidas entre membros. Cada um paga a sua quota uma vez por mês.</p>' +
        (gere ? '<div><button class="dash-btn">Guardar quotas</button></div>' : '') +
        '</form>';
}

function vistaCaixa(g) {

    var gere = souResponsavel(g), s = totais(g, true);

    var quotas = g.members.map(function (m) {

        var p = g.pessoas[m];
        var paga = g.quotas.filter(function (q) { return q.mesAtual && q.membro === m; })[0];
        var posso = gere || m === g.eu;

        return '<div class="dash-quota">' +
            avatarHtml(p) +
            '<div class="dash-quota-body">' +
                '<div class="dash-card-head" style="margin:0"><strong>' + esc(p.nome) + '</strong>' +
                    '<span class="dash-muted">Quota ' + fmt(p.quota) + '</span></div>' +
                '<p class="dash-member-status ' + (paga ? 'is-income' : 'is-warning') + '">' +
                    (paga ? 'Pagou ' + fmt(paga.valor) + ' este mês' : 'Ainda não pagou este mês') + '</p>' +
            '</div>' +
            (!posso ? '' : paga
                ? '<button type="button" class="dash-link-btn" data-anular-quota="' + paga.id + '">Anular</button>'
                : '<form class="dash-form-row" data-f="contrib" data-m="' + m + '" novalidate>' +
                    '<input name="v" inputmode="decimal" style="width:90px" value="' + (p.quota ? String(p.quota).replace('.', ',') : '') + '" placeholder="0,00" aria-label="Quota de ' + esc(p.nome) + '">' +
                    '<button class="dash-btn">Registar quota</button></form>') +
            '</div>';
    }).join('');

    var movimentos = g.tx.slice().sort(maisRecente).map(function (t) { return linhaTransacao(t, true); }).join('')
        || '<p class="dash-muted" style="padding:6px 0 10px">Ainda não há movimentos.</p>';

    viewBox.innerHTML =
        '<div class="dash-view">' +

        '<div class="dash-grid dash-grid-4">' +
            '<div class="dash-card dash-kpi-primary"><p class="dash-muted">Saldo da caixa</p><p class="dash-kpi-value">' + fmt(g.balance) + '</p></div>' +
            '<div class="dash-card"><p class="dash-muted">Entrou este mês</p><p class="dash-kpi-value">' + fmt(s.i) + '</p></div>' +
            '<div class="dash-card"><p class="dash-muted">Saiu este mês</p><p class="dash-kpi-value">' + fmt(s.e) + '</p></div>' +
        '</div>' +

        '<section class="dash-card dash-stack" style="margin-bottom:14px">' +
            '<p class="dash-card-title">Quotas de ' + MESES_LONGOS[hojeData().getMonth()] + '</p>' + quotas +
        '</section>' +

        '<div class="dash-grid dash-grid-wide">' +
            '<section class="dash-card dash-card-list">' +
                '<div class="dash-card-head"><p class="dash-card-title">Movimentos da caixa</p>' +
                    '<button type="button" class="dash-btn" data-view="tx">Pagar com a caixa</button></div>' +
                movimentos +
            '</section>' +
            '<div class="dash-stack">' +
                cartaoQuotas(g) +
                cartaoMembros(g) +
                cartaoCodigo(g) +
                cartaoGrupo(g) +
            '</div>' +
        '</div>' +
        '</div>';
}


// ---------- Eventos ----------

function cliqueMembros(T) {

    var g = estado.modo === 'conjunto' ? grupoAtual() : null;
    if (!g) return false;

    var chip = T.closest('[data-chip]');
    if (chip) {
        // Atualiza só o botão, para não apagar o que já foi escrito no formulário
        var m = +chip.getAttribute('data-chip');
        var ligado = estado.chips.indexOf(m) === -1;
        estado.chips = ligado ? estado.chips.concat([m]) : estado.chips.filter(function (x) { return x !== m; });
        chip.setAttribute('aria-pressed', String(ligado));
        chip.textContent = (ligado ? '✓ ' : '') + nomeMembro(g, m);
        return true;
    }

    var pagar = T.closest('[data-pagar]');
    if (pagar) {
        var pg = g.pagamentos[+pagar.getAttribute('data-pagar')];
        executar('acerto_registar', { grupo_id: g.id, de: pg.from, para: pg.to, valor: pg.v }, 'Pagamento registado.');
        return true;
    }

    var undo = T.closest('[data-undo-acerto]');
    if (undo) { executar('acerto_anular', { id: +undo.getAttribute('data-undo-acerto') }, 'Pagamento anulado.'); return true; }

    var quota = T.closest('[data-anular-quota]');
    if (quota) { executar('quota_anular', { id: +quota.getAttribute('data-anular-quota') }, 'Quota anulada.'); return true; }

    var modo = T.closest('[data-modo-regra]');
    if (modo) { estado.rascunhoModo = modo.getAttribute('data-modo-regra'); render(); return true; }

    var cancelar = T.closest('[data-cancelar-convite]');
    if (cancelar) { executar('convite_cancelar', { id: +cancelar.getAttribute('data-cancelar-convite') }, 'Convite cancelado.'); return true; }

    var copiar = T.closest('[data-copiar]');
    if (copiar) {
        var codigo = copiar.getAttribute('data-copiar');
        (navigator.clipboard ? navigator.clipboard.writeText(codigo) : Promise.reject())
            .then(function () { toast.success('Código copiado.'); })
            .catch(function () { toast.info('Código do grupo: ' + codigo); });
        return true;
    }

    var acao = T.closest('[data-g]');
    if (acao) {
        var a = acao.getAttribute('data-g');
        if (a === 'codigo-novo') executar('codigo_novo', { grupo_id: g.id }, 'Código novo. O antigo deixou de funcionar.');
        if (a === 'apagar') { estado.confirmarApagar = true; render(); }
        if (a === 'apagar-nao') { estado.confirmarApagar = false; render(); }
        if (a === 'apagar-sim') {
            estado.confirmarApagar = false;
            executar('grupo_apagar', { grupo_id: g.id }, 'O grupo "' + g.name + '" foi apagado.').then(function (ok) { if (!ok) render(); });
        }
        if (a === 'sair') executar('grupo_sair', { grupo_id: g.id }, 'Saíste do grupo "' + g.name + '".');
        return true;
    }

    var resp = T.closest('[data-resp]');
    if (resp) {
        var novo = +resp.getAttribute('data-resp');
        executar('grupo_transferir', { grupo_id: g.id, membro: novo }, nomeMembro(g, novo) + ' passa a ser responsável do grupo.');
        return true;
    }

    var rem = T.closest('[data-rem]');
    if (rem) {
        var quem = +rem.getAttribute('data-rem');
        executar('grupo_remover', { grupo_id: g.id, membro: quem }, nomeMembro(g, quem) + ' saiu do grupo.');
        return true;
    }

    return false;
}

// Todos os formulários do dashboard (Enter também funciona)
function submeterFormulario(f) {

    var tipo = f.getAttribute('data-f');

    if (tipo === 'tx') return submeterTransacao();
    if (tipo === 'novo-grupo') return submeterNovoGrupo();
    if (tipo === 'codigo') return submeterCodigo();

    var g = grupoAtual();
    if (!g) return;

    if (tipo === 'grupo-nome') {
        executar('grupo_renomear', { grupo_id: g.id, nome: document.getElementById('g-nome').value }, 'Nome alterado.');
    }

    if (tipo === 'contrib') {
        executar('quota_pagar', { grupo_id: g.id, membro: +f.getAttribute('data-m'), valor: lerValor(f.elements.v.value) }, 'Quota registada.');
    }

    if (tipo === 'regra') {
        var membros = Array.prototype.map.call(f.querySelectorAll('[data-regra-membro]'), function (l) {
            return { id: +l.getAttribute('data-regra-membro'), unidade: l.querySelector('select').value, valor: lerValor(l.querySelector('input').value) };
        });
        var modo = estado.rascunhoModo || g.modo;
        estado.rascunhoModo = null;
        executar('grupo_regra', { grupo_id: g.id, modo: modo, membros: membros }, 'Regra guardada.');
    }

    if (tipo === 'quotas') {
        var pcts = {};
        var campos = f.querySelectorAll('[data-pct]');
        campos.forEach(function (c) { pcts[c.getAttribute('data-pct')] = lerValor(c.value); });
        estado.rascunhoModo = null;
        executar('grupo_quotas', {
            grupo_id: g.id,
            total: lerValor(document.getElementById('q-total').value),
            modo: campos.length ? 'prop' : 'iguais',
            pct: pcts
        }, 'Quotas guardadas.');
    }
}
