<?php
// Conta: registo, login, perfil, foto e pesquisa de pessoas por @.

const PASTA_AVATARES = __DIR__ . '/../../assets/uploads/avatares/';

function urlFoto(?string $foto): ?string
{
    return $foto ? 'assets/uploads/avatares/' . $foto : null;
}

// O que o próprio utilizador pode ver sobre si (nunca o password_hash)
function perfil(int $uid): array
{
    $u = linha('SELECT * FROM utilizador WHERE id = ?', [$uid]);
    if (!$u) throw new Erro('Sessão terminada.', 401);

    return [
        'id'       => (int) $u['id'],
        'nome'     => $u['nome'],
        'username' => $u['username'],
        'email'    => $u['email'],
        'foto'     => urlFoto($u['foto']),
        'saldoInicial'     => (float) $u['saldo_inicial'],
        'limiteSaldoBaixo' => (float) $u['limite_saldo_baixo'],
    ];
}

function validarEmail(string $email, int $exceto = 0): string
{
    $email = mb_strtolower($email);
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new Erro('Indica um e-mail válido.');
    if (valor('SELECT id FROM utilizador WHERE email = ? AND id <> ?', [$email, $exceto])) {
        throw new Erro('Esse e-mail já está registado.', 409);
    }
    return $email;
}

function validarPassword(string $p): void
{
    if (strlen($p) < 8) throw new Erro('A palavra-passe deve ter pelo menos 8 caracteres.');
    // O bcrypt ignora tudo o que passa dos 72 bytes
    if (strlen($p) > 72) throw new Erro('A palavra-passe é demasiado longa (máximo 72).');
}

function registar(array $d): int
{
    $nome = texto($d, 'nome', 120, 'Escreve o teu nome.');
    $username = strtolower(ltrim(texto($d, 'username', 40), '@'));

    if (!preg_match('/^[a-z0-9._]{3,20}$/', $username)) {
        throw new Erro('O nome de utilizador deve ter 3 a 20 caracteres: letras, números, ponto ou _.');
    }
    if (valor('SELECT id FROM utilizador WHERE username = ?', [$username])) {
        throw new Erro('Esse nome de utilizador já está ocupado.', 409);
    }

    $email = validarEmail(texto($d, 'email', 254));
    $password = (string) ($d['password'] ?? '');
    validarPassword($password);

    return transacaoBd(function () use ($nome, $username, $email, $password) {
        $id = inserir('INSERT INTO utilizador (nome, username, email, password_hash) VALUES (?, ?, ?, ?)',
            [$nome, $username, $email, password_hash($password, PASSWORD_BCRYPT)]);
        consulta('INSERT INTO preferencia_notificacao (utilizador_id) VALUES (?)', [$id]);
        return $id;
    });
}

// Login por @username ou e-mail
function autenticar(array $d, string $ip): int
{
    $login = mb_strtolower(texto($d, 'login', 254, 'Escreve o teu @utilizador ou e-mail.'));
    $password = (string) ($d['password'] ?? '');
    $chave = "login|$ip|" . ltrim($login, '@');

    verificarTentativas($chave, 10);

    $coluna = strpos($login, '@') > 0 ? 'email' : 'username';   // lista branca: só estas duas
    $u = linha("SELECT id, password_hash FROM utilizador WHERE $coluna = ?",
        [$coluna === 'email' ? $login : ltrim($login, '@')]);

    if (!$u || !password_verify($password, $u['password_hash'])) {
        registarFalha($chave);
        throw new Erro('Utilizador ou palavra-passe errados.', 401);
    }

    return (int) $u['id'];
}

// O @username nunca se altera. Mudar o e-mail pede a palavra-passe atual.
function atualizarPerfil(int $uid, array $d): void
{
    $u = linha('SELECT email, password_hash FROM utilizador WHERE id = ?', [$uid]);
    $nome = texto($d, 'nome', 120, 'Escreve o teu nome.');
    $email = validarEmail(texto($d, 'email', 254), $uid);

    if ($email !== $u['email'] && !password_verify((string) ($d['password'] ?? ''), $u['password_hash'])) {
        throw new Erro('Para mudar o e-mail, escreve a palavra-passe atual.');
    }

    $inicial = $d['saldo_inicial'] ?? 0;
    if (!is_numeric($inicial) || abs((float) $inicial) > 99999999) throw new Erro('Saldo inicial inválido.');
    $limite = valorPositivo($d, 'limite_saldo_baixo', true);

    consulta('UPDATE utilizador SET nome = ?, email = ?, saldo_inicial = ?, limite_saldo_baixo = ? WHERE id = ?',
        [$nome, $email, decimal(centimos($inicial)), decimal($limite), $uid]);
}

function alterarPassword(int $uid, array $d): void
{
    $hash = valor('SELECT password_hash FROM utilizador WHERE id = ?', [$uid]);
    if (!password_verify((string) ($d['atual'] ?? ''), $hash)) throw new Erro('A palavra-passe atual está errada.');

    $nova = (string) ($d['nova'] ?? '');
    validarPassword($nova);

    consulta('UPDATE utilizador SET password_hash = ? WHERE id = ?', [password_hash($nova, PASSWORD_BCRYPT), $uid]);
    notificar($uid, 'seguranca', 'A tua palavra-passe foi alterada.');
}

// A imagem é sempre desenhada de novo (256x256 JPEG): o ficheiro original nunca é guardado
function guardarFoto(int $uid, ?array $f): void
{
    if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK) throw new Erro('Não foi possível receber a imagem (máximo 2 MB).');
    if ($f['size'] > 2 * 1024 * 1024) throw new Erro('A imagem não pode passar de 2 MB.');
    if (!function_exists('imagecreatetruecolor')) throw new Erro('Ativa a extensão "gd" do PHP para enviar fotos.', 500);

    $info = @getimagesize($f['tmp_name']);
    $leitores = [IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng', IMAGETYPE_WEBP => 'imagecreatefromwebp'];

    if (!$info || !isset($leitores[$info[2]])) throw new Erro('Usa uma imagem JPG, PNG ou WEBP.');
    if ($info[0] * $info[1] > 25000000) throw new Erro('A imagem tem demasiados píxeis.');

    $origem = @$leitores[$info[2]]($f['tmp_name']);
    if (!$origem) throw new Erro('A imagem está danificada.');

    $lado = min($info[0], $info[1]);
    $destino = imagecreatetruecolor(256, 256);
    imagefill($destino, 0, 0, imagecolorallocate($destino, 255, 255, 255));
    imagecopyresampled($destino, $origem, 0, 0, intdiv($info[0] - $lado, 2), intdiv($info[1] - $lado, 2), 256, 256, $lado, $lado);

    if (!is_dir(PASTA_AVATARES)) mkdir(PASTA_AVATARES, 0775, true);
    $nome = bin2hex(random_bytes(16)) . '.jpg';
    if (!imagejpeg($destino, PASTA_AVATARES . $nome, 85)) throw new Erro('Não foi possível guardar a imagem.', 500);

    removerFoto($uid);
    consulta('UPDATE utilizador SET foto = ? WHERE id = ?', [$nome, $uid]);
}

function removerFoto(int $uid): void
{
    $antiga = valor('SELECT foto FROM utilizador WHERE id = ?', [$uid]);
    if ($antiga && is_file(PASTA_AVATARES . basename($antiga))) unlink(PASTA_AVATARES . basename($antiga));
    consulta('UPDATE utilizador SET foto = NULL WHERE id = ?', [$uid]);
}

// Pesquisa tipo Instagram: por @username ou nome. Nunca devolve e-mails.
function procurarPessoas(int $uid, string $q, int $grupoId = 0): array
{
    $q = trim($q);
    $soUsername = str_starts_with($q, '@');
    $q = ltrim($q, '@');
    if (mb_strlen($q) < ($soUsername ? 1 : 2)) return [];

    if ($grupoId) exigirResponsavel($uid, $grupoId);

    $termo = str_replace(['!', '%', '_'], ['!!', '!%', '!_'], mb_substr($q, 0, 40));
    $onde = "username LIKE ? ESCAPE '!'";
    $p = [$uid, "$termo%"];

    if (!$soUsername) {
        $onde = "($onde OR nome LIKE ? ESCAPE '!')";
        $p[] = "%$termo%";
    }
    $p[] = "$termo%";

    $res = linhas("SELECT id, nome, username, foto FROM utilizador WHERE id <> ? AND $onde
                   ORDER BY CASE WHEN username LIKE ? ESCAPE '!' THEN 0 ELSE 1 END, username LIMIT 8", $p);

    return array_map(function ($u) use ($grupoId) {
        $estado = '';
        if ($grupoId) {
            if (valor('SELECT id FROM membro_grupo WHERE grupo_id = ? AND utilizador_id = ? AND saiu_em IS NULL', [$grupoId, $u['id']])) {
                $estado = 'membro';
            } elseif (valor("SELECT id FROM convite WHERE grupo_id = ? AND convidado_id = ? AND estado = 'pendente'", [$grupoId, $u['id']])) {
                $estado = 'convidado';
            }
        }
        return ['id' => (int) $u['id'], 'nome' => $u['nome'], 'username' => $u['username'], 'foto' => urlFoto($u['foto']), 'estado' => $estado];
    }, $res);
}
