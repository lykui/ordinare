// ====================================
// EMPRESA: ENTRADAS E SAÍDAS
// Lista, filtros, registar / editar / pagar / apagar, n.º de fatura automático e IVA,
// e exportar o mês em CSV para o contabilista.
// Precisa de: empresa.js
// ====================================

'use strict';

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


// ---------- Lista ----------

function passaFiltro(m, f) {
    return f === 'tudo' || (f === 'pendentes' ? !m.pago : f === 'atrasados' ? atrasado(m) : m.pago);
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


// ---------- Formulário (novo / editar) ----------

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


// ---------- Eventos ----------

function achar(id) {
    return E.lista.filter(function (m) { return m.id === id; })[0];
}

// Botões [data-e] que não são de navegação nem da empresa (ver empresa.js)
function cliqueMovimento(t, a, v) {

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
}

// Total com IVA enquanto se escreve
function escreverMovimento(ev) {
    if (ev.target.id !== 'e-base' && ev.target.id !== 'e-iva') return;
    var b = num(document.getElementById('e-base').value), tx = +document.getElementById('e-iva').value;
    document.getElementById('e-total').textContent = 'Total: ' + fmt(b * (1 + tx / 100)) + (tx ? ' (IVA ' + fmt(b * tx / 100) + ')' : '');
}

function submeterMovimento(ev) {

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
}
