<?php
// Controller: único ponto de entrada da API.
//   GET/POST  src/controller/controller.php?acao=<nome>
// Resposta:  {"success": true, "data": ...}  ou  {"success": false, "error": {"mensagem": ...}}

require_once __DIR__ . '/../model/model.php';

ini_set('display_errors', '0');
date_default_timezone_set('Europe/Lisbon');

const TRINTA_DIAS = 2592000;

function iniciarSessao(): void
{
    // Pasta própria, fora do site, para "Manter sessão" durar mesmo 30 dias
    $pasta = sys_get_temp_dir() . '/ordinare_sessoes';
    if (!is_dir($pasta)) @mkdir($pasta, 0700, true);
    if (is_dir($pasta)) session_save_path($pasta);

    ini_set('session.gc_maxlifetime', (string) TRINTA_DIAS);
    ini_set('session.use_strict_mode', '1');
    session_name('ordinare');
    session_set_cookie_params(opcoesCookie(0));
    session_start();
}

function opcoesCookie(int $duracao): array
{
    return [
        'lifetime' => $duracao,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => !empty($_SERVER['HTTPS']),
    ];
}

function abrirSessao(int $uid, bool $manter): void
{
    session_regenerate_id(true);
    $_SESSION = ['uid' => $uid, 'hash' => impressao($uid)];

    if ($manter) {
        $o = opcoesCookie(0);
        unset($o['lifetime']);
        setcookie(session_name(), session_id(), $o + ['expires' => time() + TRINTA_DIAS]);
    }
}

// Mudar a palavra-passe termina as sessões abertas noutros browsers
function impressao(int $uid): string
{
    return hash('sha256', (string) valor('SELECT password_hash FROM utilizador WHERE id = ?', [$uid]));
}

function sessaoAtual(): int
{
    $uid = (int) ($_SESSION['uid'] ?? 0);
    if ($uid && !hash_equals(impressao($uid), $_SESSION['hash'] ?? '')) {
        $_SESSION = [];
        return 0;
    }
    return $uid;
}

function responder(int $http, array $corpo): void
{
    http_response_code($http);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($corpo, JSON_UNESCAPED_UNICODE);
}

function tratar(string $acao, array $d)
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';

    // Ações que não precisam de sessão
    switch ($acao) {
        case 'sessao':
            $uid = sessaoAtual();
            return $uid ? ['utilizador' => perfil($uid), 'contadores' => contadores($uid)] : null;
        case 'registar':
            $uid = registar($d);
            abrirSessao($uid, false);
            return perfil($uid);
        case 'entrar':
            $uid = autenticar($d, $ip);
            abrirSessao($uid, !empty($d['manter']));
            return perfil($uid);
        case 'sair':
            $_SESSION = [];
            session_destroy();
            return true;
    }

    $uid = sessaoAtual();
    if (!$uid) throw new Erro('Precisas de iniciar sessão.', 401);

    $g = inteiro($d, 'grupo_id');

    return match ($acao) {
        'estado'            => estado($uid),
        'contadores'        => contadores($uid),
        'inbox'             => inbox($uid),
        'avisos_lidos'      => marcarAvisosLidos($uid),
        'procurar'          => procurarPessoas($uid, texto($d, 'q', 60), $g),

        'perfil_guardar'    => atualizarPerfil($uid, $d),
        'password_alterar'  => (function () use ($uid, $d) {
            alterarPassword($uid, $d);
            abrirSessao($uid, false);
        })(),
        'foto_enviar'       => guardarFoto($uid, $_FILES['foto'] ?? null),
        'foto_remover'      => removerFoto($uid),

        'tx_guardar'        => guardarTransacao($uid, $d),
        'tx_apagar'         => apagarTransacao($uid, inteiro($d, 'id')),
        'orcamento_definir' => definirOrcamento($uid, $d),
        'meta_criar'        => criarMeta($uid, $d),
        'meta_contribuir'   => contribuir($uid, $d),

        'grupo_criar'       => criarGrupo($uid, $d),
        'grupo_renomear'    => renomearGrupo($uid, $g, $d),
        'grupo_apagar'      => apagarGrupo($uid, $g),
        'grupo_sair'        => sairDoGrupo($uid, $g),
        'grupo_remover'     => removerMembro($uid, $g, inteiro($d, 'membro')),
        'grupo_transferir'  => transferirResponsavel($uid, $g, inteiro($d, 'membro')),
        'grupo_regra'       => guardarRegra($uid, $g, $d),
        'grupo_quotas'      => guardarQuotas($uid, $g, $d),
        'quota_pagar'       => pagarQuota($uid, $g, $d),
        'quota_anular'      => anularQuota($uid, inteiro($d, 'id')),
        'acerto_registar'   => registarAcerto($uid, $g, $d),
        'acerto_anular'     => anularAcerto($uid, inteiro($d, 'id')),

        'convidar'          => convidar($uid, $g, inteiro($d, 'utilizador')),
        'convite_cancelar'  => cancelarConvite($uid, inteiro($d, 'id')),
        'convite_responder' => ['grupo_id' => responderConvite($uid, inteiro($d, 'id'), !empty($d['aceitar']))],
        'entrar_codigo'     => ['grupo_id' => entrarComCodigo($uid, $d)],
        'codigo_novo'       => ['codigo' => renovarCodigo($uid, $g)],

        default             => throw new Erro('Pedido desconhecido.', 404),
    };
}

try {
    iniciarSessao();

    $acao = (string) ($_GET['acao'] ?? '');
    $leitura = ['sessao', 'estado', 'contadores', 'inbox', 'procurar'];

    if (in_array($acao, $leitura, true)) {
        $d = $_GET;
    } else {
        // Anti-CSRF: outro site não consegue enviar este cabeçalho
        if ($_SERVER['REQUEST_METHOD'] !== 'POST' || ($_SERVER['HTTP_X_ORDINARE'] ?? '') !== '1') {
            throw new Erro('Pedido recusado.', 403);
        }
        $d = str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')
            ? json_decode(file_get_contents('php://input'), true)
            : $_POST;
        if (!is_array($d)) $d = [];
    }

    responder(200, ['success' => true, 'data' => tratar($acao, $d)]);

} catch (Erro $e) {
    responder($e->http, ['success' => false, 'error' => ['mensagem' => $e->getMessage()]]);
} catch (PDOException $e) {
    error_log($e->getMessage());
    $duplicado = ($e->errorInfo[0] ?? '') === '23000';
    responder($duplicado ? 409 : 500, ['success' => false, 'error' => ['mensagem' => $duplicado
        ? 'Esse registo já existe ou está a ser usado.'
        : 'Erro na base de dados. Confirma que o MySQL está ligado e que importaste o bd.sql.']]);
} catch (Throwable $e) {
    error_log((string) $e);
    responder(500, ['success' => false, 'error' => ['mensagem' => 'Erro no servidor.']]);
}
