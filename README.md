# Ordinare

Gestor financeiro pessoal e partilhado. Projeto final do IEFP
"Técnico Especialista em Programação e Sistemas de Informação" (nível 5).
Equipa: Daniel, Gustavo, Miguel.

## Como correr (Laragon ou XAMPP)

1. Copiar a pasta `ordinare` para `C:\laragon\www\` (ou `C:\xampp\htdocs\`).
2. Ligar o Apache e o MySQL.
3. Importar o `bd.sql` (HeidiSQL ou phpMyAdmin).
4. Abrir `http://localhost/ordinare/`.

Requisitos: PHP 8.1+ (extensões `pdo_mysql`, `mbstring` e `gd` para as fotos),
MySQL 8.0.16+ ou MariaDB 10.4+. Se o MySQL tiver palavra-passe, criar
`src/config/config.local.php` com `<?php return ['password' => '...'];`.

Abrir os `.html` diretamente do disco (`file://`) deixou de funcionar.

## Estrutura do back-end

* `bd.sql`: base de dados
* `src/config/`: ligação à base de dados (PDO)
* `src/controller/controller.php`: API (`?acao=...`)
* `src/model/`: regras de negócio e SQL

## Documentação local

* Especificação (fonte de verdade): [`_context/especificacao/`](_context/especificacao/README.md)
* Guia passo a passo (Daniel): [`_context/GUIA-DANIEL.md`](_context/GUIA-DANIEL.md)
* Prompts para o Claude: [`_context/prompts-claude.md`](_context/prompts-claude.md)
* Arquitetura: [`_context/project-structure/`](_context/project-structure/)

## TXT's Online:
* Contexto: https://pad.riseup.net/p/ordinare-contexto-keep (delete code: 78150b5e5e6342bb665a1bd92158dcf3bd0e359377e6d2914693ce6bc66a4d73)
* Regras de Negócio: https://pad.riseup.net/p/ordinare-regras-negocio-keep (delete code: 042e06bf30664b86b385f5b76649309cf8191ff67b7192135fe15294f08e1d6f)
* Modelo Relacional (simulado): https://pad.riseup.net/p/ordinare-modelo-er-sim-keep (delete code: d5ae3e57158ac9d8fa9f0d19602db355c3fa293d1471f7ba3c1412e84d086349 | 9652a913148c60942597e4966156ad3228c6efce83f23dd9b45f423d6dfcf3fa)
* Modelo Relacional (completo): https://pad.riseup.net/p/ordinare-modelo-er-keep (delete code: f5bd99013a67e802ecccfbc0a6347f94b16583002babb993ad0b700cde203d9d)
* Atividade e Tarefas: https://pad.riseup.net/p/ordinare-atividade-tarefas-keep (delete code: 0d1d749d5c88212c05d8cc05b7117ab1d4f70428cfb06aacc8236045f992b36b)

