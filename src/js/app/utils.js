// ====================================
// UTILITÁRIOS (usados em todas as páginas com dashboard)
// Formatar dinheiro, escapar texto para HTML, ler valores escritos à portuguesa e datas.
// Carregar antes de todos os outros ficheiros de src/js/app/.
// ====================================

'use strict';

// ---------- Dinheiro e texto ----------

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


// ---------- Valores escritos pelo utilizador ----------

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


// ---------- Datas (guardadas como texto AAAA-MM-DD) ----------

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

// Data de hoje em texto (AAAA-MM-DD)
function hoje() {
    return dataParaTexto(hojeData());
}

var MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
var MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

// "8 nov"
function dataCurta(texto) {
    var d = textoParaData(texto);
    return d.getDate() + ' ' + MESES_CURTOS[d.getMonth()];
}

function eDesteMes(texto) {
    var d = textoParaData(texto), h = hojeData();
    return d.getFullYear() === h.getFullYear() && d.getMonth() === h.getMonth();
}

// A mesma data k meses depois (dia 31 passa a ser o último dia do mês, se for preciso)
function mesSeguinte(d, k) {
    var ultimo = new Date(d.getFullYear(), d.getMonth() + k + 1, 0).getDate();
    return new Date(d.getFullYear(), d.getMonth() + k, Math.min(d.getDate(), ultimo));
}
