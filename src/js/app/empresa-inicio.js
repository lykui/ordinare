// ====================================
// EMPRESA: VISTA "INÍCIO"
// Resumo, previsão do saldo (gráfico SVG, sem bibliotecas) e o que está para pagar / receber.
// Precisa de: empresa.js
// ====================================

'use strict';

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
