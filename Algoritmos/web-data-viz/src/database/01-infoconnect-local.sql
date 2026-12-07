-- Instalação nova em MySQL 8. Execute apenas este script como administrador.
-- Dados demonstrativos fictícios; não execute sobre o banco já instalado.
SET NAMES utf8mb4;
CREATE DATABASE infoconnect CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE infoconnect;


CREATE TABLE gestor (
    idGestor INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(100),
    cpf CHAR(11),
    email VARCHAR(150),
    telefoneContato CHAR(11)
);

CREATE TABLE endereco (
    idEndereco INT PRIMARY KEY AUTO_INCREMENT,
    uf CHAR(2),
    cidade VARCHAR(100),
    logradouro VARCHAR(200),
    numero VARCHAR(20),
    cep CHAR(8)
);

CREATE TABLE supermercado (
    idSupermercado INT PRIMARY KEY AUTO_INCREMENT,
    nomeFantasia VARCHAR(120),
    cnpj CHAR(14) NOT NULL UNIQUE,
    fkGestor INT NOT NULL,
    fkEndereco INT NOT NULL UNIQUE,

    CONSTRAINT fk_supermercado_gestor
        FOREIGN KEY (fkGestor)
        REFERENCES gestor(idGestor),

    CONSTRAINT fk_supermercado_endereco
        FOREIGN KEY (fkEndereco)
        REFERENCES endereco(idEndereco)
);

CREATE TABLE usuario (
    idUsuario INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(100),
    email VARCHAR(150) NOT NULL UNIQUE,
    senha VARCHAR(100)
);

CREATE TABLE acesso (
    idAcesso INT PRIMARY KEY AUTO_INCREMENT,
    fkUsuario INT NOT NULL,
    fkSupermercado INT NOT NULL,
    administrador TINYINT NOT NULL DEFAULT 0,

    CONSTRAINT uq_acesso_usuario_supermercado
        UNIQUE (fkUsuario, fkSupermercado),

    CONSTRAINT fk_acesso_usuario
        FOREIGN KEY (fkUsuario)
        REFERENCES usuario(idUsuario),

    CONSTRAINT fk_acesso_supermercado
        FOREIGN KEY (fkSupermercado)
        REFERENCES supermercado(idSupermercado)
);

CREATE TABLE setor (
    idSetor INT PRIMARY KEY AUTO_INCREMENT,
    nomeSetor VARCHAR(80),
    fkSupermercado INT NOT NULL,

    CONSTRAINT fk_setor_supermercado
        FOREIGN KEY (fkSupermercado)
        REFERENCES supermercado(idSupermercado)
);

CREATE TABLE sensor (
    idSensor INT PRIMARY KEY AUTO_INCREMENT,
    tipoSensor VARCHAR(30),
    status ENUM('Ativo', 'Inativo', 'Manutencao') NOT NULL DEFAULT 'Ativo',
    fkSetor INT NOT NULL,

    CONSTRAINT fk_sensor_setor
        FOREIGN KEY (fkSetor)
        REFERENCES setor(idSetor)
);

CREATE TABLE registro (
    idRegistro BIGINT PRIMARY KEY AUTO_INCREMENT,
    dataHora DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    simulado TINYINT NOT NULL DEFAULT 0,
    distanciaCm DECIMAL(6,2) NOT NULL,
    fkSensor INT NOT NULL,

    CONSTRAINT fk_registro_sensor
        FOREIGN KEY (fkSensor)
        REFERENCES sensor(idSensor)
);


CREATE INDEX ix_registro_sensor_data ON registro (fkSensor, dataHora, distanciaCm);

CREATE VIEW vw_sensor_local AS
SELECT
    sensor.idSensor,
    sensor.status,
    setor.idSetor,
    setor.nomeSetor,
    setor.fkSupermercado
FROM sensor
JOIN setor
    ON setor.idSetor = sensor.fkSetor;

START TRANSACTION;
INSERT INTO gestor (nome, cpf, email, telefoneContato) VALUES
    ('Ana Souza',  '12345678901', 'ana@example.com',   '11988880001'),
    ('Pedro Lima', '23456789012', 'pedro@example.com', '11988880002');

INSERT INTO endereco (uf, cidade, logradouro, numero, cep) VALUES
    ('SP', 'São Paulo', 'Rua das Flores',    '120', '04101000'),
    ('SP', 'São Paulo', 'Avenida do Parque', '350', '04002000');

INSERT INTO supermercado (nomeFantasia, cnpj, fkGestor, fkEndereco) VALUES
    ('Mercado Aurora',  '12345678000190', 1, 1),
    ('Mercado Central', '98765432000110', 2, 2);

INSERT INTO endereco (uf, cidade, logradouro, numero, cep) VALUES
    ('SP', 'São Paulo', 'Rua Bela Vista', '800', '01310000'),
    ('SP', 'São Paulo', 'Avenida Primavera', '1500', '04501000'),
    ('SP', 'Campinas', 'Rua do Horizonte', '45', '13010000'),
    ('SP', 'Santos', 'Avenida Santa Luzia', '210', '11010000'),
    ('SP', 'São Paulo', 'Rua dos Jardins', '77', '01401000');
INSERT INTO supermercado (nomeFantasia, cnpj, fkGestor, fkEndereco) VALUES
    ('Mercado Bela Vista', '11222333000144', 1, 3),
    ('Mercado Primavera', '22333444000155', 1, 4),
    ('Mercado Horizonte', '33444555000166', 1, 5),
    ('Mercado Santa Luzia', '44555666000177', 1, 6),
    ('Mercado Jardim', '55666777000188', 1, 7);

INSERT INTO usuario (nome, email, senha) VALUES
    ('Ana Souza', 'ana@example.com', 'TesteAurora01'),
    ('Bruno Santos', 'bruno@example.com', 'TesteAurora02'),
    ('Pedro Lima', 'pedro@example.com', 'TesteCentral01'),
    ('Julia Costa', 'julia@example.com', 'TesteCentral02'),
    ('Rafael Moreira', 'rafael@example.com', 'TesteRede01');

INSERT INTO acesso (fkUsuario, fkSupermercado, administrador) VALUES
    (1, 1, 1),
    (2, 1, 0),
    (3, 2, 1),
    (4, 2, 0),
    (5, 1, 0),
    (5, 2, 0),
    (1, 3, 1),
    (1, 4, 1),
    (1, 5, 1),
    (1, 6, 1),
    (1, 7, 1);

INSERT INTO setor (nomeSetor, fkSupermercado) VALUES
    ('Bebidas', 1),
    ('Limpeza', 1),
    ('Bebidas', 2),
    ('Limpeza', 2),
    ('Hortifruti', 1),
    ('Padaria', 1),
    ('Frios', 1),
    ('Higiene', 1),
    ('Bebidas', 3),
    ('Hortifruti', 3),
    ('Padaria', 3),
    ('Limpeza', 3),
    ('Bebidas', 4),
    ('Hortifruti', 4),
    ('Padaria', 4),
    ('Açougue', 4),
    ('Limpeza', 4),
    ('Bebidas', 5),
    ('Mercearia', 5),
    ('Frios', 5),
    ('Bebidas', 6),
    ('Hortifruti', 6),
    ('Padaria', 6),
    ('Frios', 6),
    ('Higiene', 6),
    ('Limpeza', 6),
    ('Hortifruti', 7),
    ('Padaria', 7),
    ('Mercearia', 7),
    ('Higiene', 7);

INSERT INTO sensor (tipoSensor, status, fkSetor) SELECT 'HC-SR04', 'Ativo', idSetor FROM setor ORDER BY idSetor;

SET time_zone = '-03:00';
SET @inicio = DATE_SUB(DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY), INTERVAL 8 WEEK);
-- Historico ficticio: as duas tabelas temporarias servem somente para gerar datas e horas.
CREATE TEMPORARY TABLE dias_demo (dia INT);
CREATE TEMPORARY TABLE horas_demo (hora INT);
INSERT INTO dias_demo VALUES (0), (1), (2), (3), (4), (5), (6), (7), (8), (9), (10), (11), (12), (13), (14), (15), (16), (17), (18), (19), (20), (21), (22), (23), (24), (25), (26), (27), (28), (29), (30), (31), (32), (33), (34), (35), (36), (37), (38), (39), (40), (41), (42), (43), (44), (45), (46), (47), (48), (49), (50), (51), (52), (53), (54), (55), (56), (57), (58), (59), (60), (61), (62);
INSERT INTO horas_demo VALUES (8), (9), (10), (11), (12), (13), (14), (15), (16), (17), (18), (19), (20), (21);

INSERT INTO registro (dataHora, distanciaCm, fkSensor, simulado)
SELECT TIMESTAMP(DATE_ADD(@inicio, INTERVAL dia DAY), MAKETIME(hora, 4, 10)), 65, idSensor, 1
FROM sensor JOIN dias_demo ON 1 = 1 JOIN horas_demo ON 1 = 1
WHERE DATE_ADD(@inicio, INTERVAL dia DAY) < CURDATE();

INSERT INTO registro (dataHora, distanciaCm, fkSensor, simulado)
SELECT TIMESTAMP(DATE_ADD(@inicio, INTERVAL dia DAY), MAKETIME(hora, 4, 11)), 60, idSensor, 1
FROM sensor JOIN dias_demo ON 1 = 1 JOIN horas_demo ON 1 = 1
WHERE DATE_ADD(@inicio, INTERVAL dia DAY) < CURDATE() AND MOD(idSensor + dia + hora, 3) != 0;

INSERT INTO registro (dataHora, distanciaCm, fkSensor, simulado)
SELECT TIMESTAMP(DATE_ADD(@inicio, INTERVAL dia DAY), MAKETIME(hora, 4, 12)), 55, idSensor, 1
FROM sensor JOIN dias_demo ON 1 = 1 JOIN horas_demo ON 1 = 1
WHERE DATE_ADD(@inicio, INTERVAL dia DAY) < CURDATE() AND MOD(idSensor + dia + hora, 3) != 0;

INSERT INTO registro (dataHora, distanciaCm, fkSensor, simulado)
SELECT TIMESTAMP(DATE_ADD(@inicio, INTERVAL dia DAY), MAKETIME(hora, 22, 10)), 70, idSensor, 1
FROM sensor JOIN dias_demo ON 1 = 1 JOIN horas_demo ON 1 = 1
WHERE DATE_ADD(@inicio, INTERVAL dia DAY) < CURDATE();

INSERT INTO registro (dataHora, distanciaCm, fkSensor, simulado)
SELECT TIMESTAMP(DATE_ADD(@inicio, INTERVAL dia DAY), MAKETIME(hora, 22, 11)), 65, idSensor, 1
FROM sensor JOIN dias_demo ON 1 = 1 JOIN horas_demo ON 1 = 1
WHERE DATE_ADD(@inicio, INTERVAL dia DAY) < CURDATE() AND MOD(idSensor + FLOOR(dia / 7) + hora, 4) = 0;

INSERT INTO registro (dataHora, distanciaCm, fkSensor, simulado)
SELECT TIMESTAMP(DATE_ADD(@inicio, INTERVAL dia DAY), MAKETIME(hora, 22, 12)), 60, idSensor, 1
FROM sensor JOIN dias_demo ON 1 = 1 JOIN horas_demo ON 1 = 1
WHERE DATE_ADD(@inicio, INTERVAL dia DAY) < CURDATE() AND MOD(idSensor + FLOOR(dia / 7) + hora, 4) = 0;

INSERT INTO registro (dataHora, distanciaCm, fkSensor, simulado)
SELECT TIMESTAMP(DATE_ADD(@inicio, INTERVAL dia DAY), MAKETIME(hora, 40, 10)), 75, idSensor, 1
FROM sensor JOIN dias_demo ON 1 = 1 JOIN horas_demo ON 1 = 1
WHERE DATE_ADD(@inicio, INTERVAL dia DAY) < CURDATE() AND MOD(idSensor + dia + hora, 4) != 0;

INSERT INTO registro (dataHora, distanciaCm, fkSensor, simulado)
SELECT TIMESTAMP(DATE_ADD(@inicio, INTERVAL dia DAY), MAKETIME(hora, 48, 10)), 70, idSensor, 1
FROM sensor JOIN dias_demo ON 1 = 1 JOIN horas_demo ON 1 = 1
WHERE DATE_ADD(@inicio, INTERVAL dia DAY) < CURDATE() AND MOD(idSensor + FLOOR(dia / 7) + hora, 3) = 0;

INSERT INTO registro (dataHora, distanciaCm, fkSensor, simulado)
SELECT TIMESTAMP(DATE_ADD(@inicio, INTERVAL dia DAY), MAKETIME(hora, 59, 0)), 160, idSensor, 1
FROM sensor JOIN dias_demo ON 1 = 1 JOIN horas_demo ON 1 = 1
WHERE DATE_ADD(@inicio, INTERVAL dia DAY) < CURDATE();

DROP TEMPORARY TABLE dias_demo, horas_demo;


SELECT idSupermercado, nomeFantasia FROM supermercado ORDER BY idSupermercado;
SELECT usuario.nome, supermercado.nomeFantasia, acesso.administrador
FROM acesso JOIN usuario ON usuario.idUsuario = acesso.fkUsuario
JOIN supermercado ON supermercado.idSupermercado = acesso.fkSupermercado;
SELECT simulado, COUNT(*) AS leituras FROM registro GROUP BY simulado;

COMMIT;

CREATE USER IF NOT EXISTS 'infoconnect_app'@'localhost' IDENTIFIED BY 'InfoConnectDemo_2026!';
ALTER USER 'infoconnect_app'@'localhost' IDENTIFIED BY 'InfoConnectDemo_2026!';
GRANT SELECT, INSERT, UPDATE, DELETE ON infoconnect.* TO 'infoconnect_app'@'localhost';
CREATE USER IF NOT EXISTS 'infoconnect_app'@'127.0.0.1' IDENTIFIED BY 'InfoConnectDemo_2026!';
ALTER USER 'infoconnect_app'@'127.0.0.1' IDENTIFIED BY 'InfoConnectDemo_2026!';
GRANT SELECT, INSERT, UPDATE, DELETE ON infoconnect.* TO 'infoconnect_app'@'127.0.0.1';
