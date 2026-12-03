CREATE DATABASE IF NOT EXISTS infoConnect;
USE infoConnect;

-- 1. Gestor
CREATE TABLE gestor (
    idGestor INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(100),
    cpf CHAR(11),
    email VARCHAR(150),
    telefoneContato CHAR(11)
);

-- 2. Endereco
CREATE TABLE endereco (
    idEndereco INT PRIMARY KEY AUTO_INCREMENT,
    uf CHAR(2),
    cidade VARCHAR(100),
    logradouro VARCHAR(200),
    numero VARCHAR(20),
    cep CHAR(8)
);

-- 3. Supermercado
CREATE TABLE supermercado (
    idSupermercado INT PRIMARY KEY AUTO_INCREMENT,
    nomeFantasia VARCHAR(120),
    cnpj CHAR(14) NOT NULL UNIQUE,
    fkGestor INT,
    fkEndereco INT,
    FOREIGN KEY (fkGestor)
        REFERENCES gestor(idGestor),
    FOREIGN KEY (fkEndereco)
        REFERENCES endereco(idEndereco)
);

-- 4. Usuario
CREATE TABLE usuario (
    idUsuario INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(100),
    email VARCHAR(150) NOT NULL UNIQUE,
    senha VARCHAR(100),
    cargo VARCHAR(50),
    administrador TINYINT NOT NULL DEFAULT 0,
    fkSupermercado INT,
    FOREIGN KEY (fkSupermercado)
        REFERENCES supermercado(idSupermercado)
);

-- 5. Setor
CREATE TABLE setor (
    idSetor INT PRIMARY KEY AUTO_INCREMENT,
    nomeSetor VARCHAR(80),
    gondola VARCHAR(80),
    fkSupermercado INT,
    FOREIGN KEY (fkSupermercado)
        REFERENCES supermercado(idSupermercado)
);

-- 6. Sensor
CREATE TABLE sensor (
    idSensor INT PRIMARY KEY AUTO_INCREMENT,
    tipoSensor VARCHAR(30),
    dtInstalacao DATE,
    status ENUM('Ativo', 'Inativo', 'Manutencao'),
    ultimaManutencao DATE,
    fkSetor INT,
    FOREIGN KEY (fkSetor)
        REFERENCES setor(idSetor)
);

-- 7. Registro
CREATE TABLE registro (
    idRegistro BIGINT PRIMARY KEY AUTO_INCREMENT,
    dataHora DATETIME(3),
    distanciaCm DECIMAL(6,2),
    fkSensor INT,
    FOREIGN KEY (fkSensor)
        REFERENCES sensor(idSensor)
);

-- Dados de teste para as tabelas recém-criadas.
-- Os IDs são gerados pelo AUTO_INCREMENT, começando em 1.

-- Gestores responsáveis pelos dois supermercados
INSERT INTO gestor (nome, cpf, email, telefoneContato) VALUES
    ('Ana Souza',  '12345678901', 'ana@example.com',   '11988880001'),
    ('Pedro Lima', '23456789012', 'pedro@example.com', '11988880002');

-- Endereços dos supermercados
INSERT INTO endereco (uf, cidade, logradouro, numero, cep) VALUES
    ('SP', 'São Paulo', 'Rua das Flores',    '120', '04101000'),
    ('SP', 'São Paulo', 'Avenida do Parque', '350', '04002000');

-- Mercado Aurora: gestor 1 e endereço 1
-- Mercado Central: gestor 2 e endereço 2
INSERT INTO supermercado (nomeFantasia, cnpj, fkGestor, fkEndereco) VALUES
    ('Mercado Aurora',  '12345678000190', 1, 1),
    ('Mercado Central', '98765432000110', 2, 2);

-- Cada supermercado tem um gerente e um funcionário para testar o login
INSERT INTO usuario (nome, email, senha, cargo, administrador, fkSupermercado) VALUES
    ('Ana Souza',    'ana@example.com',   'TesteAurora01',  'Gerente', 1,     1),
    ('Bruno Santos', 'bruno@example.com', 'TesteAurora02',  'Funcionario', 0, 1),
    ('Pedro Lima',   'pedro@example.com', 'TesteCentral01', 'Gerente', 1,     2),
    ('Julia Costa',  'julia@example.com', 'TesteCentral02', 'Funcionario', 0, 2);

-- Setores monitorados em cada supermercado
INSERT INTO setor (nomeSetor, gondola, fkSupermercado) VALUES
    ('Bebidas', 'Gôndola A1', 1),
    ('Limpeza', 'Gôndola A2', 1),
    ('Bebidas', 'Gôndola B1', 2),
    ('Limpeza', 'Gôndola B2', 2);

-- Um sensor por setor
INSERT INTO sensor (tipoSensor, dtInstalacao, status, ultimaManutencao, fkSetor) VALUES
    ('HC-SR04', '2026-11-01', 'Ativo', '2026-11-16', 1),
    ('HC-SR04', '2026-11-01', 'Ativo', '2026-11-16', 2),
    ('HC-SR04', '2026-11-03', 'Ativo', '2026-11-17', 3),
    ('HC-SR04', '2026-11-03', 'Ativo', '2026-11-17', 4);

-- Duas leituras de distância, em centímetros, para cada sensor
INSERT INTO registro (dataHora, distanciaCm, fkSensor) VALUES
    (TIMESTAMP(CURDATE(), '10:00:00.125'), 145.30, 1),
    (TIMESTAMP(CURDATE(), '10:00:01.125'),  62.80, 1),
    (TIMESTAMP(CURDATE(), '10:01:00.250'), 118.40, 2),
    (TIMESTAMP(CURDATE(), '10:01:01.250'),  75.20, 2),
    (TIMESTAMP(CURDATE(), '10:02:00.375'), 132.10, 3),
    (TIMESTAMP(CURDATE(), '10:02:01.375'),  48.60, 3),
    (TIMESTAMP(CURDATE(), '10:03:00.500'), 106.70, 4),
    (TIMESTAMP(CURDATE(), '10:03:01.500'),  83.90, 4);