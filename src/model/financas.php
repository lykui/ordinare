<?php
// Transações, orçamentos, objetivos, saldo, avisos e o "estado" que o dashboard desenha.

function categorias(int $uid): array
{
    return linhas('SELECT id, nome, tipo FROM categoria WHERE utilizador_id IS NULL OR utilizador_id = ? ORDER BY id', [$uid]);
}

function categoria(int $uid, int $id): array
{
    $c = linha('SELECT * FROM categoria WHERE id = ? AND (utilizador_id IS NULL OR utilizador_id = ?)', [$id, $uid]);
    if (!$c) throw new Erro('Escolhe uma categoria.');
    return $c;
}

// Saldo pessoal em cêntimos. As contribuições para objetivos não mexem no saldo.
function saldoPessoal(int $uid): int
{
    $s = centimos(valor('SELECT saldo_inicial FROM utilizador WHERE id = ?', [$uid]));

    $s += centimos(valor("SELECT COALESCE(SUM(t.valor), 0) FROM transacao t JOIN categoria c ON c.id = t.categoria_id
                          WHERE t.utilizador_id = ? AND t.grupo_id IS NULL AND c.tipo = 'rendimento'", [$uid]));
    $s -= centimos(valor("SELECT COALESCE(SUM(t.valor), 0) FROM transacao t JOIN categoria c ON c.id = t.categoria_id
                          WHERE t.utilizador_id = ? AND t.grupo_id IS NULL AND c.tipo = 'despesa'", [$uid]));
    // Despesas de grupo que paguei do meu bolso (as da caixa comum não contam)
    $s -= centimos(valor("SELECT COALESCE(SUM(t.valor), 0) FROM transacao t JOIN grupo g ON g.id = t.grupo_id
                          WHERE t.utilizador_id = ? AND g.tipo = 'dividir'", [$uid]));
    $s -= centimos(valor('SELECT COALESCE(SUM(q.valor), 0) FROM quota_pagamento q
                          JOIN membro_grupo m ON m.id = q.membro_grupo_id WHERE m.utilizador_id = ?', [$uid]));
    $s += centimos(valor('SELECT COALESCE(SUM(a.valor), 0) FROM acerto a
                          JOIN membro_grupo m ON m.id = a.para_membro_id WHERE m.utilizador_id = ?', [$uid]));
    $s -= centimos(valor('SELECT COALESCE(SUM(a.valor), 0) FROM acerto a
                          JOIN membro_grupo m ON m.id = a.de_membro_id WHERE m.utilizador_id = ?', [$uid]));
    return $s;
}

// Aviso "saldo quase a zero". Guarda no máximo uma notificação por dia na inbox.
function verificarSaldoBaixo(int $uid): ?array
{
    $limite = centimos(valor('SELECT limite_saldo_baixo FROM utilizador WHERE id = ?', [$uid]));
    if ($limite <= 0) return null;

    // Uma conta acabada de criar (ainda sem dinheiro nenhum) não é avisada
    $usada = centimos(valor('SELECT saldo_inicial FROM utilizador WHERE id = ?', [$uid])) !== 0
        || valor('SELECT id FROM transacao WHERE utilizador_id = ? LIMIT 1', [$uid])
        || valor('SELECT q.id FROM quota_pagamento q JOIN membro_grupo m ON m.id = q.membro_grupo_id WHERE m.utilizador_id = ? LIMIT 1', [$uid]);
    if (!$usada) return null;

    $saldo = saldoPessoal($uid);
    if ($saldo > $limite) return null;

    $fmt = fn (int $c) => number_format($c / 100, 2, ',', ' ') . ' €';
    $mensagem = $saldo <= 0
        ? 'Ficaste sem saldo (' . $fmt($saldo) . ').'
        : 'Saldo baixo: só tens ' . $fmt($saldo) . ' disponíveis.';

    if (!valor("SELECT id FROM notificacao WHERE utilizador_id = ? AND tipo = 'saldo_baixo' AND criado_em >= ?", [$uid, hoje() . ' 00:00:00'])) {
        notificar($uid, 'saldo_baixo', $mensagem);
    }

    return ['saldo' => euros($saldo), 'limite' => euros($limite), 'mensagem' => $mensagem];
}

// ---------- Transações ----------

function guardarTransacao(int $uid, array $d): void
{
    transacaoBd(function () use ($uid, $d) {
        $id = inteiro($d, 'id');
        $antiga = null;

        if ($id) {
            $antiga = linha('SELECT * FROM transacao WHERE id = ?', [$id]);
            if (!$antiga || !in_array($uid, [(int) $antiga['utilizador_id'], (int) $antiga['registado_por_id']], true)) {
                throw new Erro('Só quem registou ou pagou pode alterar esta transação.', 404);
            }
        }

        // O grupo de uma transação existente nunca muda
        $grupoId = $antiga ? (int) $antiga['grupo_id'] : inteiro($d, 'grupo_id');
        $cat = categoria($uid, inteiro($d, 'categoria_id'));
        $v = valorPositivo($d);
        $descricao = texto($d, 'descricao', 200, 'Escreve uma descrição.');
        $data = texto($d, 'data', 10);
        $dt = DateTime::createFromFormat('!Y-m-d', $data);
        if (!$dt || $dt->format('Y-m-d') !== $data) throw new Erro('Indica uma data válida.');

        $pagador = $uid;
        $partes = [];

        if ($grupoId) {
            bloquearGrupo($grupoId);
            $g = exigirMembro($uid, $grupoId);
            if ($cat['tipo'] !== 'despesa') throw new Erro('Num grupo só se registam despesas.');

            if ($g['tipo'] === 'caixa') {
                $disponivel = saldoCaixa($grupoId) + ($antiga ? centimos($antiga['valor']) : 0);
                if ($v > $disponivel) {
                    throw new Erro('A caixa só tem ' . number_format($disponivel / 100, 2, ',', ' ') . ' €. Registem primeiro as quotas em falta.');
                }
            } else {
                $m = membroAtivo($grupoId, inteiro($d, 'pagador') ?: (int) $g['id']);
                $pagador = (int) $m['utilizador_id'];

                $escolhidos = array_map('intval', is_array($d['partes'] ?? null) ? $d['partes'] : []);
                $regras = [];
                $ativos = linhas('SELECT * FROM membro_grupo WHERE grupo_id = ? AND saiu_em IS NULL ORDER BY entrou_em, id', [$grupoId]);
                foreach ($ativos as $a) {
                    if (!in_array((int) $a['id'], $escolhidos, true)) continue;
                    $regras[(int) $a['id']] = $g['modo_divisao'] === 'fixos'
                        ? [$a['divisao_unidade'], $a['divisao_valor']]
                        : [null, null];
                }
                foreach (dividir($v, $regras) as $membroId => $c) {
                    $partes[] = [$membroId, $regras[$membroId][0], $regras[$membroId][1], $c];
                }
            }
        }

        if ($antiga) {
            consulta('DELETE FROM despesa_parte WHERE transacao_id = ?', [$id]);
            consulta('UPDATE transacao SET utilizador_id = ?, categoria_id = ?, valor = ?, data = ?, descricao = ? WHERE id = ?',
                [$pagador, $cat['id'], decimal($v), $data, $descricao, $id]);
        } else {
            $id = inserir('INSERT INTO transacao (utilizador_id, registado_por_id, grupo_id, categoria_id, valor, data, descricao)
                           VALUES (?, ?, ?, ?, ?, ?, ?)', [$pagador, $uid, $grupoId ?: null, $cat['id'], decimal($v), $data, $descricao]);
        }

        foreach ($partes as [$membroId, $unidade, $regra, $c]) {
            consulta('INSERT INTO despesa_parte (transacao_id, grupo_id, membro_grupo_id, unidade, valor_regra, valor_parte)
                      VALUES (?, ?, ?, ?, ?, ?)', [$id, $grupoId, $membroId, $unidade, $regra, decimal($c)]);
        }
    });
}

function apagarTransacao(int $uid, int $id): void
{
    $t = linha('SELECT * FROM transacao WHERE id = ?', [$id]);
    if (!$t) throw new Erro('Transação não encontrada.', 404);

    $dono = in_array($uid, [(int) $t['utilizador_id'], (int) $t['registado_por_id']], true);
    if ($t['grupo_id']) {
        $eu = exigirMembro($uid, (int) $t['grupo_id']);
        $dono = $dono || $eu['papel'] === 'responsavel';
    }
    if (!$dono) throw new Erro('Não podes apagar essa transação.', 404);

    transacaoBd(function () use ($id) {
        consulta('DELETE FROM despesa_parte WHERE transacao_id = ?', [$id]);
        consulta('DELETE FROM transacao WHERE id = ?', [$id]);
    });
}

// ---------- Orçamentos ----------

function definirOrcamento(int $uid, array $d): void
{
    $grupoId = inteiro($d, 'grupo_id');
    if ($grupoId) exigirMembro($uid, $grupoId);

    $cat = categoria($uid, inteiro($d, 'categoria_id'));
    if ($cat['tipo'] !== 'despesa') throw new Erro('Só há orçamentos para despesas.');
    $limite = decimal(valorPositivo($d, 'limite', true));
    $coluna = $grupoId ? 'grupo_id' : 'utilizador_id';
    $dono = $grupoId ?: $uid;

    $id = valor("SELECT id FROM orcamento WHERE $coluna = ? AND categoria_id = ? AND mes = ?", [$dono, $cat['id'], mesAtual()]);
    if ($id) {
        consulta('UPDATE orcamento SET limite = ? WHERE id = ?', [$limite, $id]);
    } else {
        consulta("INSERT INTO orcamento ($coluna, categoria_id, mes, limite) VALUES (?, ?, ?, ?)", [$dono, $cat['id'], mesAtual(), $limite]);
    }
}

// O limite em vigor é o mais recente (passa de um mês para o seguinte)
function orcamentos(string $coluna, int $dono): array
{
    $r = [];
    foreach (linhas("SELECT categoria_id, limite FROM orcamento WHERE $coluna = ? AND mes <= ? ORDER BY mes", [$dono, mesAtual()]) as $o) {
        $r[(int) $o['categoria_id']] = (float) $o['limite'];
    }
    return $r;
}

// ---------- Objetivos ----------

function criarMeta(int $uid, array $d): void
{
    $grupoId = inteiro($d, 'grupo_id');
    if ($grupoId) exigirMembro($uid, $grupoId);

    consulta('INSERT INTO meta (utilizador_id, grupo_id, nome, valor_alvo) VALUES (?, ?, ?, ?)', [
        $grupoId ? null : $uid, $grupoId ?: null,
        texto($d, 'nome', 120, 'Dá um nome ao objetivo.'), decimal(valorPositivo($d, 'alvo')),
    ]);
}

function contribuir(int $uid, array $d): void
{
    transacaoBd(function () use ($uid, $d) {
        $m = linha('SELECT * FROM meta WHERE id = ?', [inteiro($d, 'meta_id')]);
        if (!$m || (!$m['grupo_id'] && (int) $m['utilizador_id'] !== $uid)) throw new Erro('Objetivo não encontrado.', 404);
        if ($m['grupo_id']) {
            bloquearGrupo((int) $m['grupo_id']);
            exigirMembro($uid, (int) $m['grupo_id']);
            $m = linha('SELECT * FROM meta WHERE id = ?', [$m['id']]);
        }

        $falta = centimos($m['valor_alvo']) - centimos($m['valor_acumulado']);
        if ($falta <= 0) throw new Erro('Este objetivo já foi atingido.');
        $v = min(valorPositivo($d), $falta);

        consulta('INSERT INTO contribuicao (meta_id, utilizador_id, valor, data) VALUES (?, ?, ?, ?)', [$m['id'], $uid, decimal($v), hoje()]);
        consulta('UPDATE meta SET valor_acumulado = ?, atingida_em = ? WHERE id = ?',
            [decimal(centimos($m['valor_acumulado']) + $v), $v === $falta ? agora() : null, $m['id']]);
    });
}

function metas(string $coluna, int $dono): array
{
    return array_map(fn ($m) => [
        'id' => (int) $m['id'], 'name' => $m['nome'],
        'target' => (float) $m['valor_alvo'], 'saved' => (float) $m['valor_acumulado'],
    ], linhas("SELECT * FROM meta WHERE $coluna = ? ORDER BY id", [$dono]));
}

// ---------- Estado do dashboard ----------

function linhaTx(array $t, array $extra = []): array
{
    return array_merge([
        'id'    => (int) $t['id'],
        'type'  => $t['tipo'] === 'rendimento' ? 'income' : 'expense',
        'desc'  => $t['descricao'],
        'catId' => (int) $t['categoria_id'],
        'cat'   => $t['categoria'],
        'amount'=> (float) $t['valor'],
        'data'  => $t['data'],
    ], $extra);
}

function contaPessoal(int $uid): array
{
    $tx = array_map('linhaTx', linhas(
        'SELECT t.*, c.nome AS categoria, c.tipo FROM transacao t JOIN categoria c ON c.id = t.categoria_id
         WHERE t.utilizador_id = ? AND t.grupo_id IS NULL', [$uid]));

    // As minhas despesas incluem a minha parte nos grupos e as quotas que paguei (só leitura)
    foreach (linhas('SELECT t.id, t.categoria_id, t.data, t.descricao, p.valor_parte AS valor, c.nome AS categoria, c.tipo, g.nome AS grupo
                     FROM despesa_parte p
                     JOIN membro_grupo m ON m.id = p.membro_grupo_id
                     JOIN transacao t ON t.id = p.transacao_id
                     JOIN categoria c ON c.id = t.categoria_id
                     JOIN grupo g ON g.id = t.grupo_id
                     WHERE m.utilizador_id = ? AND p.valor_parte > 0', [$uid]) as $t) {
        $tx[] = linhaTx($t, ['id' => 'p' . $t['id'], 'desc' => $t['descricao'] . ' · ' . $t['grupo'], 'ro' => true]);
    }

    $outras = linha("SELECT id, nome FROM categoria WHERE utilizador_id IS NULL AND nome = 'Outras despesas'");
    foreach (linhas('SELECT q.id, q.valor, q.data, g.nome AS grupo FROM quota_pagamento q
                     JOIN membro_grupo m ON m.id = q.membro_grupo_id JOIN grupo g ON g.id = m.grupo_id
                     WHERE m.utilizador_id = ?', [$uid]) as $q) {
        $tx[] = ['id' => 'q' . $q['id'], 'type' => 'expense', 'desc' => 'Quota · ' . $q['grupo'], 'catId' => (int) $outras['id'],
                 'cat' => $outras['nome'], 'amount' => (float) $q['valor'], 'data' => $q['data'], 'ro' => true];
    }

    return [
        'name'    => 'Conta pessoal',
        'balance' => euros(saldoPessoal($uid)),
        'tx'      => $tx,
        'bud'     => (object) orcamentos('utilizador_id', $uid),
        'goals'   => metas('utilizador_id', $uid),
    ];
}

function estadoGrupo(int $uid, array $g): array
{
    $id = (int) $g['id'];
    $saldos = saldosGrupo($id);

    $pessoas = [];
    $ativos = [];
    $eu = 0;
    $responsavel = 0;
    $porUid = [];

    foreach (linhas('SELECT m.*, u.nome, u.username, u.foto FROM membro_grupo m JOIN utilizador u ON u.id = m.utilizador_id
                     WHERE m.grupo_id = ? ORDER BY m.entrou_em, m.id', [$id]) as $m) {
        $mid = (int) $m['id'];
        $porUid[(int) $m['utilizador_id']] = $mid;
        $s = $saldos[$mid];
        $pessoas[$mid] = [
            'nome' => $m['nome'], 'username' => $m['username'], 'foto' => urlFoto($m['foto']),
            'unidade' => $m['divisao_unidade'], 'valor' => $m['divisao_valor'] === null ? null : (float) $m['divisao_valor'],
            'quota' => (float) $m['quota_mensal'],
            'pago' => euros($s['pago']), 'parte' => euros($s['parte']), 'saldo' => euros($s['saldo']),
            'bloqueio' => '',
        ];
        if ($m['saiu_em'] === null) {
            $ativos[] = $mid;
            $pessoas[$mid]['bloqueio'] = bloqueioSaida($g, $m, $saldos);
            if ((int) $m['utilizador_id'] === $uid) $eu = $mid;
            if ($m['papel'] === 'responsavel') $responsavel = $mid;
        }
    }

    $tx = [];
    foreach (linhas('SELECT t.*, c.nome AS categoria, c.tipo FROM transacao t JOIN categoria c ON c.id = t.categoria_id
                     WHERE t.grupo_id = ?', [$id]) as $t) {
        $meu = in_array($uid, [(int) $t['utilizador_id'], (int) $t['registado_por_id']], true);
        $tx[] = linhaTx($t, [
            'by' => $g['tipo'] === 'dividir' ? $porUid[(int) $t['utilizador_id']] : null,
            'parts' => array_map('intval', array_column(linhas('SELECT membro_grupo_id FROM despesa_parte WHERE transacao_id = ?', [$t['id']]), 'membro_grupo_id')),
            'editar' => $meu,
            'apagar' => $meu || $eu === $responsavel,
        ]);
    }

    $quotas = [];
    foreach (linhas('SELECT q.* FROM quota_pagamento q JOIN membro_grupo m ON m.id = q.membro_grupo_id WHERE m.grupo_id = ? ORDER BY q.data, q.id', [$id]) as $q) {
        $mid = (int) $q['membro_grupo_id'];
        $quotas[] = ['id' => (int) $q['id'], 'membro' => $mid, 'valor' => (float) $q['valor'], 'data' => $q['data'], 'mesAtual' => $q['mes'] === mesAtual()];
        // Na caixa comum, as quotas são as entradas de dinheiro
        $tx[] = ['id' => 'q' . $q['id'], 'type' => 'income', 'desc' => 'Quota de ' . $pessoas[$mid]['nome'], 'catId' => 0, 'cat' => 'Quota',
                 'amount' => (float) $q['valor'], 'data' => $q['data'], 'ro' => true];
    }

    $acertos = array_map(fn ($a) => [
        'id' => (int) $a['id'], 'from' => (int) $a['de_membro_id'], 'to' => (int) $a['para_membro_id'],
        'amount' => (float) $a['valor'], 'data' => $a['data'],
    ], linhas('SELECT * FROM acerto WHERE grupo_id = ? ORDER BY id', [$id]));

    $sou = $eu === $responsavel;

    return [
        'id' => $id,
        'name' => $g['nome'],
        'tipo' => $g['tipo'],
        'modo' => $g['modo_divisao'],
        'codigo' => $sou ? $g['codigo'] : null,      // só o responsável convida
        'eu' => $eu,
        'responsavel' => $responsavel,
        'members' => $ativos,
        'pessoas' => $pessoas,
        'balance' => $g['tipo'] === 'caixa' ? euros(saldoCaixa($id)) : null,
        'tx' => $tx,
        'quotas' => $quotas,
        'acertos' => $acertos,
        'pagamentos' => sugerirPagamentos($saldos),
        'bud' => (object) orcamentos('grupo_id', $id),
        'goals' => metas('grupo_id', $id),
        'convites' => $sou ? array_map(fn ($c) => [
            'id' => (int) $c['id'], 'nome' => $c['nome'], 'username' => $c['username'], 'foto' => urlFoto($c['foto']),
        ], linhas("SELECT c.id, u.nome, u.username, u.foto FROM convite c JOIN utilizador u ON u.id = c.convidado_id
                   WHERE c.grupo_id = ? AND c.estado = 'pendente' ORDER BY c.id", [$id])) : [],
    ];
}

function contadores(int $uid): array
{
    return [
        'convites' => (int) valor("SELECT COUNT(*) FROM convite WHERE convidado_id = ? AND estado = 'pendente'", [$uid]),
        'avisos'   => (int) valor('SELECT COUNT(*) FROM notificacao WHERE utilizador_id = ? AND lida = 0', [$uid]),
    ];
}

function estado(int $uid): array
{
    $aviso = verificarSaldoBaixo($uid);

    $grupos = linhas('SELECT g.* FROM grupo g JOIN membro_grupo m ON m.grupo_id = g.id
                      WHERE m.utilizador_id = ? AND m.saiu_em IS NULL ORDER BY g.id', [$uid]);

    return [
        'utilizador' => perfil($uid),
        'categorias' => array_map(fn ($c) => [
            'id' => (int) $c['id'], 'nome' => $c['nome'], 'tipo' => $c['tipo'] === 'rendimento' ? 'income' : 'expense',
        ], categorias($uid)),
        'single'     => contaPessoal($uid),
        'grupos'     => array_map(fn ($g) => estadoGrupo($uid, $g), $grupos),
        'contadores' => contadores($uid),
        'saldoBaixo' => $aviso,
    ];
}

function inbox(int $uid): array
{
    return [
        'convites' => array_map(fn ($c) => [
            'id' => (int) $c['id'], 'grupo' => $c['grupo'], 'tipo' => $c['tipo'], 'nome' => $c['nome'],
            'username' => $c['username'], 'foto' => urlFoto($c['foto']), 'data' => $c['criado_em'],
        ], linhas("SELECT c.id, c.criado_em, g.nome AS grupo, g.tipo, u.nome, u.username, u.foto
                   FROM convite c JOIN grupo g ON g.id = c.grupo_id JOIN utilizador u ON u.id = c.convidador_id
                   WHERE c.convidado_id = ? AND c.estado = 'pendente' ORDER BY c.id DESC", [$uid])),
        'avisos' => array_map(fn ($n) => [
            'tipo' => $n['tipo'], 'mensagem' => $n['mensagem'], 'lida' => (bool) $n['lida'], 'data' => $n['criado_em'],
        ], linhas('SELECT * FROM notificacao WHERE utilizador_id = ? ORDER BY id DESC LIMIT 30', [$uid])),
    ];
}

function marcarAvisosLidos(int $uid): void
{
    consulta('UPDATE notificacao SET lida = 1 WHERE utilizador_id = ?', [$uid]);
}
