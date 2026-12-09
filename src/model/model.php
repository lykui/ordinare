<?php
// Model: regras de negócio e SQL. Este ficheiro junta os vários domínios
// e tem as funções comuns (erros, validação, dinheiro em cêntimos).

require_once __DIR__ . '/../config/ligacao.php';

// Erro de regra de negócio: a mensagem é mostrada ao utilizador
class Erro extends Exception
{
    public function __construct(string $mensagem, public int $http = 400)
    {
        parent::__construct($mensagem);
    }
}

function agora(): string
{
    return date('Y-m-d H:i:s');
}

function hoje(): string
{
    return date('Y-m-d');
}

function mesAtual(): string
{
    return date('Y-m-01');
}

function texto(array $d, string $campo, int $max, string $erroVazio = ''): string
{
    $v = trim(is_scalar($d[$campo] ?? '') ? (string) ($d[$campo] ?? '') : '');
    if ($v === '' && $erroVazio !== '') throw new Erro($erroVazio);
    if (mb_strlen($v) > $max) throw new Erro("Texto demasiado longo (máximo $max caracteres).");
    return $v;
}

function inteiro(array $d, string $campo): int
{
    return is_numeric($d[$campo] ?? null) ? (int) $d[$campo] : 0;
}

// Dinheiro: os cálculos fazem-se em cêntimos inteiros
function centimos($v): int
{
    return (int) round(((float) $v) * 100);
}

function decimal(int $c): string
{
    return number_format($c / 100, 2, '.', '');
}

function euros(int $c): float
{
    return round($c / 100, 2);
}

// Lê um valor enviado pelo browser (já convertido para número)
function valorPositivo(array $d, string $campo = 'valor', bool $aceitaZero = false): int
{
    $v = $d[$campo] ?? null;
    if (!is_numeric($v) || (float) $v > 99999999) throw new Erro('Indica um valor válido.');
    $c = centimos($v);
    if ($c < 0 || (!$aceitaZero && $c === 0)) throw new Erro('Indica um valor maior que zero.');
    return $c;
}

// Travão: no máximo $max falhas por chave em 15 minutos
function verificarTentativas(string $chave, int $max): void
{
    $desde = date('Y-m-d H:i:s', time() - 900);
    consulta('DELETE FROM tentativa_acesso WHERE criado_em < ?', [$desde]);
    if ((int) valor('SELECT COUNT(*) FROM tentativa_acesso WHERE chave = ?', [hash('sha256', $chave)]) >= $max) {
        throw new Erro('Demasiadas tentativas. Espera alguns minutos.', 429);
    }
}

function registarFalha(string $chave): void
{
    consulta('INSERT INTO tentativa_acesso (chave, criado_em) VALUES (?, ?)', [hash('sha256', $chave), agora()]);
}

function notificar(int $uid, string $tipo, string $mensagem): void
{
    consulta('INSERT INTO notificacao (utilizador_id, tipo, mensagem, criado_em) VALUES (?, ?, ?, ?)',
        [$uid, $tipo, mb_substr($mensagem, 0, 255), agora()]);
}

require_once __DIR__ . '/utilizador.php';
require_once __DIR__ . '/grupo.php';
require_once __DIR__ . '/financas.php';
