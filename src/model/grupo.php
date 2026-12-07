<?php
// Grupos: criar, código de entrada, convites, membros, divisão, caixa e acertos.

// Sem 0/O nem 1/I, para não haver confusão ao ditar o código
const LETRAS_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function novoCodigo(): string
{
    do {
        $c = '';
        for ($i = 0; $i < 5; $i++) $c .= LETRAS_CODIGO[random_int(0, strlen(LETRAS_CODIGO) - 1)];
    } while (valor('SELECT id FROM grupo WHERE codigo = ?', [$c]));
    return $c;
}

// Anti-IDOR: só membros ativos veem o grupo (fora disso, 404)
function exigirMembro(int $uid, int $grupoId): array
{
    $m = linha('SELECT m.*, g.nome AS grupo_nome, g.tipo, g.modo_divisao
                FROM membro_grupo m JOIN grupo g ON g.id = m.grupo_id
                WHERE m.grupo_id = ? AND m.utilizador_id = ? AND m.saiu_em IS NULL', [$grupoId, $uid]);
    if (!$m) throw new Erro('Grupo não encontrado.', 404);
    return $m;
}

function exigirResponsavel(int $uid, int $grupoId): array
{
    $m = exigirMembro($uid, $grupoId);
    if ($m['papel'] !== 'responsavel') throw new Erro('Só o responsável do grupo pode fazer isso.', 403);
    return $m;
}

function membroAtivo(int $grupoId, int $membroId): array
{
    $m = linha('SELECT m.*, u.nome FROM membro_grupo m JOIN utilizador u ON u.id = m.utilizador_id
                WHERE m.id = ? AND m.grupo_id = ? AND m.saiu_em IS NULL', [$membroId, $grupoId]);
    if (!$m) throw new Erro('Esse membro não pertence ao grupo.', 404);
    return $m;
}

// Faz esperar outros pedidos que mexam no mesmo grupo (dentro de uma transação)
function bloquearGrupo(int $grupoId): void
{
    if (bd()->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql') {
        consulta('SELECT id FROM grupo WHERE id = ? FOR UPDATE', [$grupoId]);
    }
}

function criarGrupo(int $uid, array $d): array
{
    $nome = texto($d, 'nome', 80, 'Dá um nome ao grupo.');
    $tipo = ($d['tipo'] ?? '') === 'caixa' ? 'caixa' : 'dividir';
    $convidados = array_unique(array_map('intval', is_array($d['convidados'] ?? null) ? $d['convidados'] : []));
    if (count($convidados) > 30) throw new Erro('Convida no máximo 30 pessoas de cada vez.');

    return transacaoBd(function () use ($uid, $nome, $tipo, $convidados) {
        $codigo = novoCodigo();
        $id = inserir('INSERT INTO grupo (nome, tipo, modo_divisao, codigo) VALUES (?, ?, ?, ?)',
            [$nome, $tipo, $tipo === 'dividir' ? 'iguais' : null, $codigo]);
        consulta("INSERT INTO membro_grupo (grupo_id, utilizador_id, papel, entrou_em) VALUES (?, ?, 'responsavel', ?)",
            [$id, $uid, agora()]);

        foreach ($convidados as $c) {
            if ($c !== $uid) convidar($uid, $id, $c);
        }
        return ['id' => $id, 'codigo' => $codigo];
    });
}

function convidar(int $uid, int $grupoId, int $convidadoId): void
{
    $m = exigirResponsavel($uid, $grupoId);

    if (!valor('SELECT id FROM utilizador WHERE id = ?', [$convidadoId])) throw new Erro('Utilizador não encontrado.', 404);
    if (valor('SELECT id FROM membro_grupo WHERE grupo_id = ? AND utilizador_id = ? AND saiu_em IS NULL', [$grupoId, $convidadoId])) {
        throw new Erro('Essa pessoa já faz parte do grupo.', 409);
    }
    if (valor("SELECT id FROM convite WHERE grupo_id = ? AND convidado_id = ? AND estado = 'pendente'", [$grupoId, $convidadoId])) {
        throw new Erro('Essa pessoa já tem um convite por responder.', 409);
    }

    consulta('INSERT INTO convite (grupo_id, convidador_id, convidado_id, criado_em) VALUES (?, ?, ?, ?)',
        [$grupoId, $uid, $convidadoId, agora()]);
}

function cancelarConvite(int $uid, int $conviteId): void
{
    $grupoId = (int) valor("SELECT grupo_id FROM convite WHERE id = ? AND estado = 'pendente'", [$conviteId]);
    exigirResponsavel($uid, $grupoId);
    consulta('DELETE FROM convite WHERE id = ?', [$conviteId]);
}

// Cria a ligação ao grupo, ou reativa a antiga (quem saiu e volta)
function juntarAoGrupo(int $uid, int $grupoId): void
{
    $m = linha('SELECT id, saiu_em FROM membro_grupo WHERE grupo_id = ? AND utilizador_id = ?', [$grupoId, $uid]);

    if (!$m) {
        consulta('INSERT INTO membro_grupo (grupo_id, utilizador_id, entrou_em) VALUES (?, ?, ?)', [$grupoId, $uid, agora()]);
    } elseif ($m['saiu_em'] !== null) {
        consulta('UPDATE membro_grupo SET saiu_em = NULL, divisao_unidade = NULL, divisao_valor = NULL,
                  quota_mensal = NULL, entrou_em = ? WHERE id = ?', [agora(), $m['id']]);
    }

    consulta("UPDATE convite SET estado = 'aceite', respondido_em = ?
              WHERE grupo_id = ? AND convidado_id = ? AND estado = 'pendente'", [agora(), $grupoId, $uid]);

    $nome = valor('SELECT nome FROM utilizador WHERE id = ?', [$uid]);
    $r = linha("SELECT m.utilizador_id, g.nome FROM membro_grupo m JOIN grupo g ON g.id = m.grupo_id
                WHERE m.grupo_id = ? AND m.papel = 'responsavel'", [$grupoId]);
    if ((int) $r['utilizador_id'] !== $uid) {
        notificar((int) $r['utilizador_id'], 'grupo', "$nome entrou no grupo \"{$r['nome']}\".");
    }
}

function responderConvite(int $uid, int $conviteId, bool $aceitar): int
{
    return transacaoBd(function () use ($uid, $conviteId, $aceitar) {
        $c = linha("SELECT * FROM convite WHERE id = ? AND convidado_id = ? AND estado = 'pendente'", [$conviteId, $uid]);
        if (!$c) throw new Erro('Esse convite já não está disponível.', 404);

        if ($aceitar) {
            juntarAoGrupo($uid, (int) $c['grupo_id']);
        } else {
            consulta("UPDATE convite SET estado = 'recusado', respondido_em = ? WHERE id = ?", [agora(), $conviteId]);
        }
        return (int) $c['grupo_id'];
    });
}

function entrarComCodigo(int $uid, array $d): int
{
    $codigo = strtoupper(preg_replace('/\s+/', '', texto($d, 'codigo', 20, 'Escreve o código do grupo.')));
    $chave = "codigo|$uid";

    verificarTentativas($chave, 10);

    $grupoId = (int) valor('SELECT id FROM grupo WHERE codigo = ?', [$codigo]);
    if (!$grupoId) {
        registarFalha($chave);
        throw new Erro('Não há nenhum grupo com esse código.', 404);
    }
    if (valor('SELECT id FROM membro_grupo WHERE grupo_id = ? AND utilizador_id = ? AND saiu_em IS NULL', [$grupoId, $uid])) {
        throw new Erro('Já fazes parte desse grupo.', 409);
    }

    transacaoBd(fn () => juntarAoGrupo($uid, $grupoId));
    return $grupoId;
}

function renovarCodigo(int $uid, int $grupoId): string
{
    exigirResponsavel($uid, $grupoId);
    $c = novoCodigo();
    consulta('UPDATE grupo SET codigo = ? WHERE id = ?', [$c, $grupoId]);
    return $c;
}

function renomearGrupo(int $uid, int $grupoId, array $d): void
{
    exigirResponsavel($uid, $grupoId);
    consulta('UPDATE grupo SET nome = ? WHERE id = ?', [texto($d, 'nome', 80, 'O grupo precisa de um nome.'), $grupoId]);
}

function transferirResponsavel(int $uid, int $grupoId, int $membroId): void
{
    transacaoBd(function () use ($uid, $grupoId, $membroId) {
        bloquearGrupo($grupoId);
        $eu = exigirResponsavel($uid, $grupoId);
        membroAtivo($grupoId, $membroId);
        if ((int) $eu['id'] === $membroId) return;
        // Primeiro deixa de ser, só depois passa a ser: nunca há dois responsáveis
        consulta("UPDATE membro_grupo SET papel = 'membro' WHERE id = ?", [$eu['id']]);
        consulta("UPDATE membro_grupo SET papel = 'responsavel' WHERE id = ?", [$membroId]);
    });
}

// Saldo de cada membro em cêntimos: pago - partes + acertos pagos - acertos recebidos
function saldosGrupo(int $grupoId): array
{
    $s = [];
    foreach (linhas('SELECT id, utilizador_id FROM membro_grupo WHERE grupo_id = ?', [$grupoId]) as $m) {
        $s[(int) $m['id']] = ['pago' => 0, 'parte' => 0, 'saldo' => 0, 'uid' => (int) $m['utilizador_id']];
    }
    $porUid = [];
    foreach ($s as $id => $m) $porUid[$m['uid']] = $id;

    // Só contam as despesas que foram divididas
    foreach (linhas('SELECT t.utilizador_id, t.valor FROM transacao t WHERE t.grupo_id = ?
                     AND EXISTS (SELECT 1 FROM despesa_parte p WHERE p.transacao_id = t.id)', [$grupoId]) as $t) {
        $s[$porUid[(int) $t['utilizador_id']]]['pago'] += centimos($t['valor']);
    }
    foreach (linhas('SELECT membro_grupo_id, valor_parte FROM despesa_parte WHERE grupo_id = ?', [$grupoId]) as $p) {
        $s[(int) $p['membro_grupo_id']]['parte'] += centimos($p['valor_parte']);
    }
    foreach ($s as &$m) $m['saldo'] = $m['pago'] - $m['parte'];
    unset($m);

    foreach (linhas('SELECT de_membro_id, para_membro_id, valor FROM acerto WHERE grupo_id = ?', [$grupoId]) as $a) {
        $s[(int) $a['de_membro_id']]['saldo'] += centimos($a['valor']);
        $s[(int) $a['para_membro_id']]['saldo'] -= centimos($a['valor']);
    }
    return $s;
}

// O maior devedor paga ao maior credor, até ficar tudo a zero
function sugerirPagamentos(array $saldos): array
{
    $v = array_map(fn ($m) => $m['saldo'], $saldos);
    $r = [];
    while ($v) {
        $min = min($v);
        $max = max($v);
        if ($min >= 0 || $max <= 0) break;
        $de = array_search($min, $v, true);
        $para = array_search($max, $v, true);
        $c = min(-$min, $max);
        $r[] = ['from' => $de, 'to' => $para, 'v' => euros($c)];
        $v[$de] += $c;
        $v[$para] -= $c;
    }
    return $r;
}

// Porque é que um membro não pode sair do grupo ('' = pode)
function bloqueioSaida(array $g, array $membro, array $saldos): string
{
    if ($membro['papel'] === 'responsavel') return 'É o responsável: tem de passar primeiro o papel a outra pessoa.';

    $mes = mesAtual();

    if ($g['tipo'] === 'dividir') {
        if ($saldos[(int) $membro['id']]['saldo'] !== 0) return 'Ainda há contas por acertar.';
        $n = valor('SELECT COUNT(*) FROM despesa_parte p JOIN transacao t ON t.id = p.transacao_id
                    WHERE p.membro_grupo_id = ? AND t.data >= ?', [$membro['id'], $mes]);
        return $n ? 'Faz parte de despesas deste mês: é preciso esperar pelo fim do mês.' : '';
    }

    $n = (int) valor('SELECT COUNT(*) FROM quota_pagamento WHERE membro_grupo_id = ? AND mes = ?', [$membro['id'], $mes])
       + (int) valor('SELECT COUNT(*) FROM transacao WHERE grupo_id = ? AND registado_por_id = ? AND data >= ?',
                     [$membro['grupo_id'], $membro['utilizador_id'], $mes]);
    return $n ? 'Tem movimentos na caixa este mês: é preciso esperar pelo fim do mês.' : '';
}

function marcarSaida(int $grupoId, int $membroId): void
{
    $m = membroAtivo($grupoId, $membroId);
    $g = linha('SELECT * FROM grupo WHERE id = ?', [$grupoId]);
    $porque = bloqueioSaida($g, $m, saldosGrupo($grupoId));
    if ($porque !== '') throw new Erro($porque);
    consulta('UPDATE membro_grupo SET saiu_em = ? WHERE id = ?', [agora(), $membroId]);
}

function sairDoGrupo(int $uid, int $grupoId): void
{
    transacaoBd(function () use ($uid, $grupoId) {
        bloquearGrupo($grupoId);
        marcarSaida($grupoId, (int) exigirMembro($uid, $grupoId)['id']);
    });
}

function removerMembro(int $uid, int $grupoId, int $membroId): void
{
    transacaoBd(function () use ($uid, $grupoId, $membroId) {
        bloquearGrupo($grupoId);
        exigirResponsavel($uid, $grupoId);
        marcarSaida($grupoId, $membroId);
    });
}

// Só se apaga um grupo sem despesas, quotas, acertos nem contribuições
function apagarGrupo(int $uid, int $grupoId): void
{
    transacaoBd(function () use ($uid, $grupoId) {
        bloquearGrupo($grupoId);
        exigirResponsavel($uid, $grupoId);

        $historico = (int) valor('SELECT COUNT(*) FROM transacao WHERE grupo_id = ?', [$grupoId])
            + (int) valor('SELECT COUNT(*) FROM acerto WHERE grupo_id = ?', [$grupoId])
            + (int) valor('SELECT COUNT(*) FROM quota_pagamento q JOIN membro_grupo m ON m.id = q.membro_grupo_id WHERE m.grupo_id = ?', [$grupoId])
            + (int) valor('SELECT COUNT(*) FROM contribuicao c JOIN meta mt ON mt.id = c.meta_id WHERE mt.grupo_id = ?', [$grupoId]);

        if ($historico) throw new Erro('Este grupo já tem histórico (despesas, quotas, acertos ou contribuições) e não pode ser apagado.');

        foreach (['convite', 'meta', 'orcamento', 'membro_grupo'] as $tabela) {
            consulta("DELETE FROM $tabela WHERE grupo_id = ?", [$grupoId]);
        }
        consulta('DELETE FROM grupo WHERE id = ?', [$grupoId]);
    });
}

// ---------- Divisão das despesas ----------

/*
 * Divide $total (cêntimos) pelos membros. $regras: [id => [unidade|null, valor]],
 * por ordem de entrada no grupo. unidade: 'eur', 'pct' ou null (parte igual do que sobrar).
 */
function dividir(int $total, array $regras): array
{
    if (!$regras) throw new Erro('Escolhe pelo menos uma pessoa para dividir.');

    $fixos = [];
    $pcts = [];
    $iguais = [];
    foreach ($regras as $id => [$unidade, $v]) {
        if ($unidade === 'eur') $fixos[$id] = centimos($v);
        elseif ($unidade === 'pct') $pcts[$id] = (float) $v;
        else $iguais[] = $id;
    }

    $somaPct = array_sum($pcts);
    if ($somaPct > 100.001) throw new Erro('As percentagens passam dos 100%.');

    $partes = array_fill_keys(array_keys($regras), 0.0);
    $somaFixos = array_sum($fixos);

    if ($somaFixos >= $total && $somaFixos > 0) {
        foreach ($fixos as $id => $v) $partes[$id] = $v * $total / $somaFixos;
    } else {
        foreach ($fixos as $id => $v) $partes[$id] = $v;
        $resto = $total - $somaFixos;
        $dosPct = 0;
        foreach ($pcts as $id => $p) {
            $partes[$id] = $resto * $p / 100;
            $dosPct += $partes[$id];
        }
        $sobra = $resto - $dosPct;
        if ($iguais) {
            foreach ($iguais as $id) $partes[$id] = $sobra / count($iguais);
        } elseif ($sobra > 0.5) {
            throw new Erro($pcts ? 'As percentagens não chegam aos 100%.' : 'Os valores fixos não chegam para pagar a despesa.');
        }
    }

    // Arredonda ao cêntimo; a diferença vai para a maior parte (empate: quem entrou primeiro)
    $r = array_map(fn ($v) => (int) round($v), $partes);
    $maior = array_search(max($r), $r, true);
    $r[$maior] += $total - array_sum($r);

    return $r;
}

// Modo de divisão e regra habitual de cada membro (só o responsável)
function guardarRegra(int $uid, int $grupoId, array $d): void
{
    $g = exigirResponsavel($uid, $grupoId);
    if ($g['tipo'] !== 'dividir') throw new Erro('Este grupo não divide despesas.');

    transacaoBd(function () use ($grupoId, $d) {
        $modo = ($d['modo'] ?? '') === 'fixos' ? 'fixos' : 'iguais';
        consulta('UPDATE grupo SET modo_divisao = ? WHERE id = ?', [$modo, $grupoId]);

        foreach ((is_array($d['membros'] ?? null) ? $d['membros'] : []) as $m) {
            if (!is_array($m)) continue;
            $membro = membroAtivo($grupoId, inteiro($m, 'id'));
            $unidade = in_array($m['unidade'] ?? null, ['eur', 'pct'], true) ? $m['unidade'] : null;
            $v = $unidade ? valorPositivo($m, 'valor', true) : null;
            if ($unidade === 'pct' && $v > 10000) throw new Erro('A percentagem não pode passar dos 100.');
            consulta('UPDATE membro_grupo SET divisao_unidade = ?, divisao_valor = ? WHERE id = ?',
                [$unidade, $v === null ? null : decimal($v), $membro['id']]);
        }
    });
}

// ---------- Caixa comum ----------

function saldoCaixa(int $grupoId): int
{
    return centimos(valor('SELECT COALESCE(SUM(q.valor), 0) FROM quota_pagamento q
                           JOIN membro_grupo m ON m.id = q.membro_grupo_id WHERE m.grupo_id = ?', [$grupoId]))
         - centimos(valor('SELECT COALESCE(SUM(valor), 0) FROM transacao WHERE grupo_id = ?', [$grupoId]));
}

// Total mensal repartido em partes iguais ou pelas percentagens do responsável
function guardarQuotas(int $uid, int $grupoId, array $d): void
{
    $g = exigirResponsavel($uid, $grupoId);
    if ($g['tipo'] !== 'caixa') throw new Erro('Este grupo não tem caixa comum.');

    $total = valorPositivo($d, 'total', true);
    $ids = array_map('intval', array_column(linhas(
        'SELECT id FROM membro_grupo WHERE grupo_id = ? AND saiu_em IS NULL ORDER BY entrou_em, id', [$grupoId]), 'id'));

    $regras = [];
    $prop = ($d['modo'] ?? '') === 'prop';
    foreach ($ids as $id) {
        $regras[$id] = $prop ? ['pct', (float) ($d['pct'][$id] ?? 0)] : [null, null];
        if ($regras[$id][1] < 0) throw new Erro('As percentagens não podem ser negativas.');
    }
    $quotas = $total > 0 ? dividir($total, $regras) : array_fill_keys($ids, 0);

    transacaoBd(function () use ($quotas) {
        foreach ($quotas as $id => $c) {
            consulta('UPDATE membro_grupo SET quota_mensal = ? WHERE id = ?', [decimal($c), $id]);
        }
    });
}

// Uma quota por membro e por mês; cada um paga a sua (o responsável pode registar a de outros)
function pagarQuota(int $uid, int $grupoId, array $d): void
{
    $eu = exigirMembro($uid, $grupoId);
    if ($eu['tipo'] !== 'caixa') throw new Erro('Este grupo não tem caixa comum.');

    $m = membroAtivo($grupoId, inteiro($d, 'membro'));
    if ((int) $m['utilizador_id'] !== $uid && $eu['papel'] !== 'responsavel') {
        throw new Erro('Só podes registar a tua própria quota.', 403);
    }
    $v = valorPositivo($d);

    if (valor('SELECT id FROM quota_pagamento WHERE membro_grupo_id = ? AND mes = ?', [$m['id'], mesAtual()])) {
        throw new Erro('A quota deste mês já está registada.', 409);
    }
    consulta('INSERT INTO quota_pagamento (membro_grupo_id, mes, valor, data) VALUES (?, ?, ?, ?)',
        [$m['id'], mesAtual(), decimal($v), hoje()]);
}

function anularQuota(int $uid, int $quotaId): void
{
    $q = linha('SELECT q.*, m.grupo_id, m.utilizador_id FROM quota_pagamento q
                JOIN membro_grupo m ON m.id = q.membro_grupo_id WHERE q.id = ?', [$quotaId]);
    if (!$q) throw new Erro('Quota não encontrada.', 404);

    transacaoBd(function () use ($uid, $q) {
        bloquearGrupo((int) $q['grupo_id']);
        $eu = exigirMembro($uid, (int) $q['grupo_id']);
        if ((int) $q['utilizador_id'] !== $uid && $eu['papel'] !== 'responsavel') throw new Erro('Não podes anular essa quota.', 403);
        if (saldoCaixa((int) $q['grupo_id']) < centimos($q['valor'])) throw new Erro('Esse dinheiro já foi gasto: a caixa ficava negativa.');
        consulta('DELETE FROM quota_pagamento WHERE id = ?', [$q['id']]);
    });
}

// ---------- Acertos ----------

function registarAcerto(int $uid, int $grupoId, array $d): void
{
    transacaoBd(function () use ($uid, $grupoId, $d) {
        bloquearGrupo($grupoId);
        $eu = exigirMembro($uid, $grupoId);
        $de = membroAtivo($grupoId, inteiro($d, 'de'));
        $para = membroAtivo($grupoId, inteiro($d, 'para'));
        $v = valorPositivo($d);

        if ($de['id'] === $para['id']) throw new Erro('Um acerto é entre duas pessoas diferentes.');
        if (!in_array((int) $eu['id'], [(int) $de['id'], (int) $para['id']], true) && $eu['papel'] !== 'responsavel') {
            throw new Erro('Só quem paga, quem recebe ou o responsável pode registar este pagamento.', 403);
        }

        $s = saldosGrupo($grupoId);
        if ($v > -$s[(int) $de['id']]['saldo'] || $v > $s[(int) $para['id']]['saldo']) {
            throw new Erro('Esse valor é maior do que o que está em dívida.');
        }

        consulta('INSERT INTO acerto (grupo_id, de_membro_id, para_membro_id, registado_por_id, valor, data) VALUES (?, ?, ?, ?, ?, ?)',
            [$grupoId, $de['id'], $para['id'], $uid, decimal($v), hoje()]);
    });
}

function anularAcerto(int $uid, int $acertoId): void
{
    $a = linha('SELECT a.*, d.utilizador_id AS de_uid, p.utilizador_id AS para_uid FROM acerto a
                JOIN membro_grupo d ON d.id = a.de_membro_id JOIN membro_grupo p ON p.id = a.para_membro_id
                WHERE a.id = ?', [$acertoId]);
    if (!$a) throw new Erro('Acerto não encontrado.', 404);

    $eu = exigirMembro($uid, (int) $a['grupo_id']);
    $envolvido = in_array($uid, [(int) $a['de_uid'], (int) $a['para_uid'], (int) $a['registado_por_id']], true);
    if (!$envolvido && $eu['papel'] !== 'responsavel') throw new Erro('Não podes anular esse pagamento.', 403);

    consulta('DELETE FROM acerto WHERE id = ?', [$acertoId]);
}
