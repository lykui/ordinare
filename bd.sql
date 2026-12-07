-- ============================================================
-- Ordinare — base de dados (versão simulada)
-- MySQL 8.0.16+ ou MariaDB 10.4+  (antes disso os CHECK são ignorados)
--
-- Importar: HeidiSQL / phpMyAdmin -> executar este ficheiro
--       ou: mysql -u root -p < bd.sql
--
-- Segue o modelo "Grupo" (revisão de 29/11) com os ENUM da revisão de 03/12.
-- Acrescentos deste ficheiro: utilizador.foto, utilizador.limite_saldo_baixo,
-- grupo.codigo, orcamento.grupo_id, registado_por_id, tentativa_acesso
-- e o tipo de notificação 'saldo_baixo'.
--
-- Não apaga nada: para recomeçar do zero, faz primeiro  DROP DATABASE ordinare;
-- ============================================================

CREATE DATABASE IF NOT EXISTS ordinare
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ordinare;

-- A Conta Individual
CREATE TABLE utilizador (
  id                  INT AUTO_INCREMENT PRIMARY KEY,
  nome                VARCHAR(120)  NOT NULL,
  username            VARCHAR(20)   NOT NULL,            -- sem @; nunca se altera
  email               VARCHAR(254)  NOT NULL,
  password_hash       VARCHAR(255)  NOT NULL,            -- bcrypt
  foto                VARCHAR(60)   NULL,                -- ficheiro em assets/uploads/avatares/
  saldo_inicial       DECIMAL(12,2) NOT NULL DEFAULT 0,
  limite_saldo_baixo  DECIMAL(12,2) NOT NULL DEFAULT 20, -- 0 = não avisar
  tema                ENUM('claro','escuro') NOT NULL DEFAULT 'claro',
  criado_em           DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_utilizador_username (username),
  UNIQUE KEY uq_utilizador_email (email),
  CONSTRAINT ck_utilizador_username CHECK (CHAR_LENGTH(username) BETWEEN 3 AND 20),
  CONSTRAINT ck_utilizador_limite CHECK (limite_saldo_baixo >= 0)
) ENGINE=InnoDB;

CREATE TABLE preferencia_notificacao (
  utilizador_id     INT     NOT NULL PRIMARY KEY,
  orcamento         BOOLEAN NOT NULL DEFAULT TRUE,
  meta_risco        BOOLEAN NOT NULL DEFAULT TRUE,
  gastos_fixos      BOOLEAN NOT NULL DEFAULT TRUE,
  grupo             BOOLEAN NOT NULL DEFAULT TRUE,
  seguranca         BOOLEAN NOT NULL DEFAULT TRUE,
  lembrete_registo  BOOLEAN NOT NULL DEFAULT FALSE,
  resumos           BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT fk_pref_utilizador FOREIGN KEY (utilizador_id) REFERENCES utilizador (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Espaço "Em conjunto"
CREATE TABLE grupo (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  nome          VARCHAR(80) NOT NULL,
  tipo          ENUM('dividir','caixa') NOT NULL,
  modo_divisao  ENUM('iguais','fixos') NULL,
  codigo        CHAR(5)     NOT NULL,                    -- código para entrar (ex.: Q3RS5)
  criado_em     DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_grupo_codigo (codigo),
  CONSTRAINT ck_grupo_modo CHECK ((tipo = 'dividir' AND modo_divisao IS NOT NULL) OR (tipo = 'caixa' AND modo_divisao IS NULL))
) ENGINE=InnoDB;

CREATE TABLE membro_grupo (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  grupo_id         INT           NOT NULL,
  utilizador_id    INT           NOT NULL,
  papel            ENUM('responsavel','membro') NOT NULL DEFAULT 'membro',
  divisao_unidade  ENUM('eur','pct') NULL,               -- NULL = parte igual
  divisao_valor    DECIMAL(12,2) NULL,
  quota_mensal     DECIMAL(12,2) NULL,                   -- só caixa comum
  entrou_em        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  saiu_em          DATETIME      NULL,
  resp_chave       INT GENERATED ALWAYS AS (CASE WHEN papel = 'responsavel' THEN grupo_id END) STORED,
  UNIQUE KEY uq_membro (grupo_id, utilizador_id),
  UNIQUE KEY uq_membro_grupo (id, grupo_id),
  UNIQUE KEY uq_responsavel (resp_chave),
  CONSTRAINT fk_membro_grupo FOREIGN KEY (grupo_id) REFERENCES grupo (id),
  CONSTRAINT fk_membro_utilizador FOREIGN KEY (utilizador_id) REFERENCES utilizador (id),
  CONSTRAINT ck_membro_divisao CHECK ((divisao_unidade IS NULL AND divisao_valor IS NULL) OR (divisao_unidade IS NOT NULL AND divisao_valor IS NOT NULL AND divisao_valor >= 0)),
  CONSTRAINT ck_membro_quota CHECK (quota_mensal IS NULL OR quota_mensal >= 0),
  CONSTRAINT ck_membro_resp CHECK (papel = 'membro' OR saiu_em IS NULL)
) ENGINE=InnoDB;

CREATE TABLE categoria (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  utilizador_id  INT         NULL,                        -- NULL = predefinida
  nome           VARCHAR(60) NOT NULL,
  tipo           ENUM('rendimento','despesa') NOT NULL,
  dono_chave     INT GENERATED ALWAYS AS (COALESCE(utilizador_id, 0)) STORED,
  UNIQUE KEY uq_categoria (dono_chave, tipo, nome),
  CONSTRAINT fk_categoria_utilizador FOREIGN KEY (utilizador_id) REFERENCES utilizador (id)
) ENGINE=InnoDB;

-- Modelo de gasto/rendimento fixo (ainda sem ecrã na aplicação)
CREATE TABLE transacao_fixa (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  utilizador_id  INT           NOT NULL,
  grupo_id       INT           NULL,
  categoria_id   INT           NOT NULL,
  valor          DECIMAL(12,2) NOT NULL,
  descricao      VARCHAR(200)  NULL,
  periodicidade  ENUM('semanal','mensal','anual') NOT NULL,
  data_inicio    DATE          NOT NULL,
  data_fim       DATE          NULL,
  CONSTRAINT fk_fixa_utilizador FOREIGN KEY (utilizador_id) REFERENCES utilizador (id),
  CONSTRAINT fk_fixa_grupo FOREIGN KEY (grupo_id) REFERENCES grupo (id),
  CONSTRAINT fk_fixa_categoria FOREIGN KEY (categoria_id) REFERENCES categoria (id),
  CONSTRAINT ck_fixa_valor CHECK (valor > 0)
) ENGINE=InnoDB;

CREATE TABLE transacao (
  id                 INT AUTO_INCREMENT PRIMARY KEY,
  utilizador_id      INT           NOT NULL,             -- dono / quem pagou
  registado_por_id   INT           NOT NULL,
  grupo_id           INT           NULL,
  categoria_id       INT           NOT NULL,             -- o tipo vem da categoria
  transacao_fixa_id  INT           NULL,
  valor              DECIMAL(12,2) NOT NULL,
  data               DATE          NOT NULL,
  descricao          VARCHAR(200)  NULL,
  criado_em          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_transacao_grupo (id, grupo_id),
  UNIQUE KEY uq_ocorrencia (transacao_fixa_id, data),
  KEY ix_transacao_utilizador (utilizador_id, data),
  KEY ix_transacao_grupo (grupo_id, data),
  CONSTRAINT fk_tx_utilizador FOREIGN KEY (utilizador_id) REFERENCES utilizador (id),
  CONSTRAINT fk_tx_registou FOREIGN KEY (registado_por_id) REFERENCES utilizador (id),
  CONSTRAINT fk_tx_grupo FOREIGN KEY (grupo_id) REFERENCES grupo (id),
  CONSTRAINT fk_tx_categoria FOREIGN KEY (categoria_id) REFERENCES categoria (id),
  CONSTRAINT fk_tx_fixa FOREIGN KEY (transacao_fixa_id) REFERENCES transacao_fixa (id) ON DELETE SET NULL,
  CONSTRAINT ck_tx_valor CHECK (valor > 0)
) ENGINE=InnoDB;

-- Quanto cabe a cada membro numa despesa (fica congelado)
CREATE TABLE despesa_parte (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  transacao_id     INT           NOT NULL,
  grupo_id         INT           NOT NULL,
  membro_grupo_id  INT           NOT NULL,
  unidade          ENUM('eur','pct') NULL,
  valor_regra      DECIMAL(12,2) NULL,
  valor_parte      DECIMAL(12,2) NOT NULL,
  UNIQUE KEY uq_parte (transacao_id, membro_grupo_id),
  CONSTRAINT fk_parte_tx FOREIGN KEY (transacao_id, grupo_id) REFERENCES transacao (id, grupo_id) ON DELETE CASCADE,
  CONSTRAINT fk_parte_membro FOREIGN KEY (membro_grupo_id, grupo_id) REFERENCES membro_grupo (id, grupo_id),
  CONSTRAINT ck_parte_valor CHECK (valor_parte >= 0)
) ENGINE=InnoDB;

-- Entrada na caixa comum
CREATE TABLE quota_pagamento (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  membro_grupo_id  INT           NOT NULL,
  mes              DATE          NOT NULL,               -- sempre dia 1
  valor            DECIMAL(12,2) NOT NULL,
  data             DATE          NOT NULL,
  UNIQUE KEY uq_quota_mes (membro_grupo_id, mes),
  CONSTRAINT fk_quota_membro FOREIGN KEY (membro_grupo_id) REFERENCES membro_grupo (id),
  CONSTRAINT ck_quota_valor CHECK (valor > 0)
) ENGINE=InnoDB;

CREATE TABLE acerto (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  grupo_id          INT           NOT NULL,
  de_membro_id      INT           NOT NULL,
  para_membro_id    INT           NOT NULL,
  registado_por_id  INT           NOT NULL,
  valor             DECIMAL(12,2) NOT NULL,
  data              DATE          NOT NULL,
  CONSTRAINT fk_acerto_de FOREIGN KEY (de_membro_id, grupo_id) REFERENCES membro_grupo (id, grupo_id),
  CONSTRAINT fk_acerto_para FOREIGN KEY (para_membro_id, grupo_id) REFERENCES membro_grupo (id, grupo_id),
  CONSTRAINT fk_acerto_registou FOREIGN KEY (registado_por_id) REFERENCES utilizador (id),
  CONSTRAINT ck_acerto CHECK (valor > 0 AND de_membro_id <> para_membro_id)
) ENGINE=InnoDB;

-- Limite mensal (pessoal OU de um grupo); 0 = sem limite
CREATE TABLE orcamento (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  utilizador_id  INT           NULL,
  grupo_id       INT           NULL,
  categoria_id   INT           NOT NULL,
  mes            DATE          NOT NULL,
  limite         DECIMAL(12,2) NOT NULL,
  dono_chave     VARCHAR(24) GENERATED ALWAYS AS (CASE WHEN grupo_id IS NULL THEN CONCAT('u', utilizador_id) ELSE CONCAT('g', grupo_id) END) STORED,
  UNIQUE KEY uq_orcamento (dono_chave, categoria_id, mes),
  CONSTRAINT fk_orc_utilizador FOREIGN KEY (utilizador_id) REFERENCES utilizador (id),
  CONSTRAINT fk_orc_grupo FOREIGN KEY (grupo_id) REFERENCES grupo (id),
  CONSTRAINT fk_orc_categoria FOREIGN KEY (categoria_id) REFERENCES categoria (id),
  CONSTRAINT ck_orc_dono CHECK ((utilizador_id IS NULL) <> (grupo_id IS NULL)),
  CONSTRAINT ck_orc_limite CHECK (limite >= 0)
) ENGINE=InnoDB;

-- Objetivo: pessoal OU partilhado
CREATE TABLE meta (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  utilizador_id    INT           NULL,
  grupo_id         INT           NULL,
  nome             VARCHAR(120)  NOT NULL,
  valor_alvo       DECIMAL(12,2) NOT NULL,
  valor_acumulado  DECIMAL(12,2) NOT NULL DEFAULT 0,
  reserva_mensal   DECIMAL(12,2) NULL,
  prazo            DATE          NULL,
  atingida_em      DATETIME      NULL,
  criado_em        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_meta_utilizador FOREIGN KEY (utilizador_id) REFERENCES utilizador (id),
  CONSTRAINT fk_meta_grupo FOREIGN KEY (grupo_id) REFERENCES grupo (id),
  CONSTRAINT ck_meta_dono CHECK ((utilizador_id IS NULL) <> (grupo_id IS NULL)),
  CONSTRAINT ck_meta_alvo CHECK (valor_alvo > 0)
) ENGINE=InnoDB;

CREATE TABLE contribuicao (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  meta_id        INT           NOT NULL,
  utilizador_id  INT           NOT NULL,
  valor          DECIMAL(12,2) NOT NULL,
  data           DATE          NOT NULL,
  CONSTRAINT fk_contrib_meta FOREIGN KEY (meta_id) REFERENCES meta (id) ON DELETE CASCADE,
  CONSTRAINT fk_contrib_utilizador FOREIGN KEY (utilizador_id) REFERENCES utilizador (id),
  CONSTRAINT ck_contrib_valor CHECK (valor > 0)
) ENGINE=InnoDB;

CREATE TABLE convite (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  grupo_id        INT      NOT NULL,
  convidador_id   INT      NOT NULL,
  convidado_id    INT      NOT NULL,
  estado          ENUM('pendente','aceite','recusado') NOT NULL DEFAULT 'pendente',
  respondido_em   DATETIME NULL,
  criado_em       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  pendente_chave  INT GENERATED ALWAYS AS (CASE WHEN estado = 'pendente' THEN convidado_id END) STORED,
  UNIQUE KEY uq_convite_pendente (grupo_id, pendente_chave),
  CONSTRAINT fk_convite_grupo FOREIGN KEY (grupo_id) REFERENCES grupo (id),
  CONSTRAINT fk_convite_convidador FOREIGN KEY (convidador_id) REFERENCES utilizador (id),
  CONSTRAINT fk_convite_convidado FOREIGN KEY (convidado_id) REFERENCES utilizador (id)
) ENGINE=InnoDB;

CREATE TABLE notificacao (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  utilizador_id  INT          NOT NULL,
  tipo           ENUM('orcamento','meta_risco','gastos_fixos','lembrete_registo','grupo','resumos','seguranca','saldo_baixo') NOT NULL,
  mensagem       VARCHAR(255) NOT NULL,
  lida           BOOLEAN      NOT NULL DEFAULT FALSE,
  criado_em      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_notificacao (utilizador_id, lida),
  CONSTRAINT fk_notificacao_utilizador FOREIGN KEY (utilizador_id) REFERENCES utilizador (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Travão contra tentativas repetidas (palavra-passe e código de grupo)
CREATE TABLE tentativa_acesso (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  chave      CHAR(64) NOT NULL,
  criado_em  DATETIME NOT NULL,
  KEY ix_tentativa (chave, criado_em)
) ENGINE=InnoDB;

-- Categorias de origem (iguais para todos)
INSERT INTO categoria (utilizador_id, nome, tipo) VALUES
  (NULL, 'Supermercado', 'despesa'),
  (NULL, 'Transportes', 'despesa'),
  (NULL, 'Restaurantes', 'despesa'),
  (NULL, 'Saúde', 'despesa'),
  (NULL, 'Casa', 'despesa'),
  (NULL, 'Outras despesas', 'despesa'),
  (NULL, 'Salário', 'rendimento'),
  (NULL, 'Outros rendimentos', 'rendimento');
