<?php
// Ligação à base de dados (PDO) e atalhos para consultas com parâmetros.

function bd(): PDO
{
    static $pdo = null;

    if ($pdo === null) {
        $c = require __DIR__ . '/config.php';
        $pdo = new PDO($c['dsn'], $c['user'], $c['password'], [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);

        // Dentro de uma transação, ler sempre o que já foi gravado pelos outros
        if ($pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql') {
            $pdo->exec('SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED');
        }
    }

    return $pdo;
}

// Todas as consultas usam "?" : os valores nunca são colados no SQL
function consulta(string $sql, array $p = []): PDOStatement
{
    $s = bd()->prepare($sql);
    $s->execute($p);
    return $s;
}

function linhas(string $sql, array $p = []): array
{
    return consulta($sql, $p)->fetchAll();
}

function linha(string $sql, array $p = []): ?array
{
    $r = consulta($sql, $p)->fetch();
    return $r === false ? null : $r;
}

function valor(string $sql, array $p = [])
{
    $r = consulta($sql, $p)->fetchColumn();
    return $r === false ? null : $r;
}

function inserir(string $sql, array $p = []): int
{
    consulta($sql, $p);
    return (int) bd()->lastInsertId();
}

// Várias escritas que só fazem sentido juntas
function transacaoBd(callable $f)
{
    bd()->beginTransaction();
    try {
        $r = $f();
        bd()->commit();
        return $r;
    } catch (Throwable $e) {
        bd()->rollBack();
        throw $e;
    }
}
