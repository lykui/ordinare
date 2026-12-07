<?php
// Dados de acesso à base de dados. Os valores abaixo são os de origem do
// XAMPP / Laragon. Se os teus forem diferentes, cria src/config/config.local.php
// (não vai para o Git) a devolver só o que muda, por exemplo:
//   <?php return ['password' => 'a-tua-password'];

$config = [
    'dsn'      => 'mysql:host=127.0.0.1;port=3306;dbname=ordinare;charset=utf8mb4',
    'user'     => 'root',
    'password' => '',
];

if (is_file(__DIR__ . '/config.local.php')) {
    $config = array_merge($config, require __DIR__ . '/config.local.php');
}

return $config;
