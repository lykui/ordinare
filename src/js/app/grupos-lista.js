// ====================================
// TAB "EM CONJUNTO": LISTA DE GRUPOS, NOVO GRUPO E ENTRAR COM CÓDIGO
// Precisa de: dashboard.js, pesquisa.js
// ====================================

'use strict';

var novosConvidados = [];

function formularioGrupo() {
    return '<form class="dash-card dash-stack" data-f="novo-grupo" novalidate style="margin-bottom:14px">' +
        '<p class="dash-card-title" style="margin:0">Novo grupo</p>' +
        '<div class="dash-form-row">' +
            '<input id="ng-name" class="dash-grow" placeholder="Nome do grupo (ex.: Casa da Graça)" maxlength="80" aria-label="Nome do grupo">' +
            '<select id="ng-tipo" aria-label="Tipo de grupo">' +
                '<option value="dividir">Dividir despesas</option>' +
                '<option value="caixa">Caixa comum</option>' +
            '</select>' +
        '</div>' +
        '<div><p class="dash-muted" style="margin-bottom:6px">Convidar pessoas (opcional)</p><div id="ng-pessoas"></div></div>' +
        '<p class="dash-muted"><strong>Dividir despesas:</strong> cada um paga coisas e o Ordinare diz quem deve a quem (colegas de casa, viagens). ' +
            '<strong>Caixa comum:</strong> cada um mete uma quota por mês e as despesas saem daí (casal, família). Ficas como responsável do grupo.</p>' +
        '<div class="dash-form-row">' +
            '<button class="dash-btn"><i class="ti ti-plus" aria-hidden="true"></i>Criar grupo</button>' +
            '<button type="button" class="dash-btn dash-btn-muted" id="ng-cancel">Cancelar</button>' +
        '</div>' +
        '</form>';
}

function cartaoCodigoEntrada() {
    return '<form class="dash-card entrar-codigo" data-f="codigo" novalidate>' +
        '<div><p class="dash-card-title">Entrar com código</p>' +
        '<p class="dash-muted">Pede o código de 5 caracteres ao responsável do grupo.</p></div>' +
        '<div class="dash-form-row">' +
            '<input id="codigo" class="codigo-input" maxlength="5" placeholder="Q3RS5" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Código do grupo">' +
            '<button class="dash-btn">Entrar</button>' +
        '</div></form>';
}

function vistaGrupos() {

    var grupos = dados.grupos;
    var html = '<div class="dash-view">' + cartaoCodigoEntrada();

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

            var avatares = g.members.slice(0, 4).map(function (m) {
                return avatarHtml(g.pessoas[m]);
            }).join('') + (g.members.length > 4 ? '<span class="avatar">+' + (g.members.length - 4) + '</span>' : '');

            var meu = g.pessoas[g.eu].saldo;
            var saldo = g.tipo === 'caixa' ? 'Na caixa ' + fmt(g.balance)
                : meu < 0 ? 'Deves ' + fmt(-meu) : meu > 0 ? 'Tens a receber ' + fmt(meu) : 'Estás quite';

            return '<button type="button" class="dash-card dash-group-card" data-grupo="' + g.id + '">' +
                '<span class="dash-group-name">' + esc(g.name) + '</span>' +
                '<span class="dash-pill">' + TIPOS_GRUPO[g.tipo] + '</span>' +
                '<span class="dash-avatars">' + avatares + '</span>' +
                '<span class="dash-muted">' + g.members.length + (g.members.length === 1 ? ' membro' : ' membros') +
                    ' · Responsável: ' + esc(nomeMembro(g, g.responsavel)) + '</span>' +
                '<span class="dash-group-balance">' + saldo + '</span>' +
                '</button>';

        }).join('') +
        (estado.aCriarGrupo ? '' :
            '<button type="button" class="dash-card dash-group-card dash-group-new" data-novo-grupo>' +
                '<i class="ti ti-plus" aria-hidden="true"></i><span>Criar novo grupo</span>' +
            '</button>') +
        '</div>';
    }

    viewBox.innerHTML = html + '</div>';

    if (estado.aCriarGrupo) {
        escolherPessoas(document.getElementById('ng-pessoas'), novosConvidados);
        document.getElementById('ng-name').focus();
    }
}

function abrirGrupo(id) {
    limparEstado();
    estado.modo = 'conjunto';
    estado.grupoId = id;
    render();
}


// ---------- Eventos ----------

function cliqueListaGrupos(T) {

    var grupo = T.closest('[data-grupo]');

    if (grupo) { abrirGrupo(+grupo.getAttribute('data-grupo')); return true; }

    if (T.closest('[data-novo-grupo]')) { novosConvidados = []; estado.aCriarGrupo = true; render(); return true; }

    if (T.closest('#ng-cancel')) { estado.aCriarGrupo = false; render(); return true; }

    return false;
}

function submeterNovoGrupo() {
    var nome = document.getElementById('ng-name').value.trim();
    if (!nome) return toast.error('Dá um nome ao grupo.');

    executar('grupo_criar', {
        nome: nome,
        tipo: document.getElementById('ng-tipo').value,
        convidados: novosConvidados.map(function (p) { return p.id; })
    }, novosConvidados.length ? 'Grupo criado e convites enviados.' : 'Grupo criado.').then(function (g) {
        if (g) abrirGrupo(g.id);
    });
}

function submeterCodigo() {
    var codigo = document.getElementById('codigo').value.trim();
    if (codigo.length !== 5) return toast.error('O código tem 5 caracteres.');

    executar('entrar_codigo', { codigo: codigo }, 'Entraste no grupo.').then(function (r) {
        if (r) abrirGrupo(r.grupo_id);
    });
}
