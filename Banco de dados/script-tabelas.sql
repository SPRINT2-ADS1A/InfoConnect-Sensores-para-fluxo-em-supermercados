CREATE DATABASE infoconnect;

USE infoconnect;

-- ============================================
-- TABELAS
-- ============================================

-- CLIENTE
-- Um cliente pode possuir varios supermercados.

CREATE TABLE cliente (
    idcliente INT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(45),
    senha VARCHAR(45),
    nome VARCHAR(45),
    cpf CHAR(11)
);


-- ENDERECO
-- Armazena a localizacao dos supermercados.

CREATE TABLE endereco (
    idEndereco INT PRIMARY KEY AUTO_INCREMENT,
    uf CHAR(2),
    cidade VARCHAR(100),
    logradouro VARCHAR(200),
    numero VARCHAR(20),
    cep CHAR(8)
);


-- SUPERMERCADO
-- Cada supermercado pertence a um cliente
-- e possui um endereco cadastrado.

CREATE TABLE supermercado (
    idSupermercado INT PRIMARY KEY AUTO_INCREMENT,
    nomeFantasia VARCHAR(50),
    telefoneContato VARCHAR(45),
    cnpj CHAR(18),
    fkEndereco INT,
    fkCliente INT,

    CONSTRAINT fk_supermercado_endereco
        FOREIGN KEY (fkEndereco)
        REFERENCES endereco(idEndereco),

    CONSTRAINT fk_supermercado_cliente
        FOREIGN KEY (fkCliente)
        REFERENCES cliente(idcliente)
);


-- SETOR
-- Um supermercado pode possuir varios setores.

CREATE TABLE setor (
    idSetor INT PRIMARY KEY AUTO_INCREMENT,
    setor VARCHAR(45),
    fkSupermercado INT,

    CONSTRAINT fk_setor_supermercado
        FOREIGN KEY (fkSupermercado)
        REFERENCES supermercado(idSupermercado)
);


-- SENSOR
-- Um setor pode possuir varios sensores,
-- mas cada sensor pertence a um setor.

CREATE TABLE sensor (
    idsensor INT PRIMARY KEY AUTO_INCREMENT,
    tipoSensor VARCHAR(10),
    dtInstalacao DATE,
    status VARCHAR(15),
    fkSetor INT,

    CONSTRAINT fk_sensor_setor
        FOREIGN KEY (fkSetor)
        REFERENCES setor(idSetor)
);


-- REGISTRO
-- Armazena as leituras de distancia dos sensores.

CREATE TABLE registro (
    idmonitoramento INT PRIMARY KEY AUTO_INCREMENT,
    dataHora DATETIME(3),
    distanciaCm FLOAT,
    fkSensor INT,

    CONSTRAINT fk_registro_sensor
        FOREIGN KEY (fkSensor)
        REFERENCES sensor(idsensor)
);


-- ============================================
-- INSERTS
-- ============================================

-- ENDERECO

INSERT INTO endereco
(uf, cidade, logradouro, numero, cep)
VALUES
('SP', 'São Paulo', 'Rua Augusta', '1500', '01305000'),
('SP', 'São Paulo', 'Avenida Paulista', '800', '01310000'),
('SP', 'Campinas', 'Rua das Flores', '250', '13010000');


-- CLIENTE

INSERT INTO cliente
(nome, email, senha, cpf)
VALUES
('Carlos Silva', 'carlos@gmail.com', '123456', '12345678901'),
('Mariana Costa', 'mariana@gmail.com', '654321', '98765432100');


-- SUPERMERCADO

INSERT INTO supermercado
(nomeFantasia, telefoneContato, cnpj, fkEndereco, fkCliente)
VALUES
('Mercado Central', '11987654321', '12345678000190', 1, 1),
('Super Bom', '11976543210', '98765432000110', 2, 1),
('Mercado Popular', '19988887777', '45678912000155', 3, 2);


-- SETOR
-- A modelagem atual utiliza apenas o campo setor.
-- O campo gondola foi removido.

INSERT INTO setor
(setor, fkSupermercado)
VALUES
('Bebidas', 1),
('Limpeza', 1),
('Alimentos', 2),
('Higiene', 3);


-- SENSOR

INSERT INTO sensor
(tipoSensor, dtInstalacao, status, fkSetor)
VALUES
('HC-SR04', '2026-10-01', 'ativo', 1),
('HC-SR04', '2026-10-02', 'ativo', 2),
('HC-SR04', '2026-10-03', 'ativo', 3),
('HC-SR04', '2026-10-04', 'manutencao', 4);


-- REGISTRO

INSERT INTO registro
(dataHora, distanciaCm, fkSensor)
VALUES
('2026-10-28 10:00:00', 150.00, 1),
('2026-10-28 10:01:00', 80.00, 1),
('2026-10-28 10:02:00', 45.00, 1),
('2026-10-28 10:03:00', 120.00, 1),

('2026-10-28 10:00:00', 200.00, 2),
('2026-10-28 10:01:00', 90.00, 2),
('2026-10-28 10:02:00', 35.00, 2),

('2026-10-28 10:00:00', 180.00, 3),
('2026-10-28 10:01:00', 60.00, 3),
('2026-10-28 10:02:00', 25.00, 3);


-- ============================================
-- SELECTS
-- ============================================

-- 1. Leituras abaixo de 90 cm por setor
-- no periodo dos registros de exemplo.

SELECT
    st.setor,
    r.dataHora,
    r.distanciaCm
FROM registro r
JOIN sensor s
    ON r.fkSensor = s.idsensor
JOIN setor st
    ON s.fkSetor = st.idSetor
WHERE r.distanciaCm < 90
AND r.dataHora >= '2026-10-26'
AND r.dataHora < '2026-11-02'
ORDER BY r.dataHora;


-- 2. Leituras abaixo de 90 cm
-- nos setores 3 e 4.

SELECT
    st.setor,
    r.dataHora,
    r.distanciaCm
FROM registro r
JOIN sensor s
    ON r.fkSensor = s.idsensor
JOIN setor st
    ON s.fkSetor = st.idSetor
WHERE r.distanciaCm < 90
AND st.idSetor IN (3, 4);


-- 3. Leituras abaixo de 90 cm
-- entre 10h e 11h do dia 28/10/2026.

SELECT
    st.setor,
    r.dataHora,
    r.distanciaCm
FROM registro r
JOIN sensor s
    ON r.fkSensor = s.idsensor
JOIN setor st
    ON s.fkSetor = st.idSetor
WHERE r.distanciaCm < 90
AND r.dataHora >= '2026-10-28 10:00:00'
AND r.dataHora < '2026-10-28 11:00:00';


-- 4. Enderecos cadastrados.

SELECT * FROM endereco;


-- 5. Clientes cadastrados.

SELECT
    idcliente,
    nome,
    email,
    cpf
FROM cliente;


-- 6. Supermercados do cliente 1.

SELECT *
FROM supermercado
WHERE fkCliente = 1;


-- 7. Setores do supermercado 1.

SELECT *
FROM setor
WHERE fkSupermercado = 1;


-- 8. Sensores ativos.

SELECT *
FROM sensor
WHERE status = 'ativo';


-- 9. Leituras abaixo de 90 cm.

SELECT *
FROM registro
WHERE distanciaCm < 90;


-- 10. Quantidade de sensores por setor.

SELECT
    st.setor,
    COUNT(s.idsensor) AS quantidadeSensores
FROM setor st
LEFT JOIN sensor s
    ON s.fkSetor = st.idSetor
GROUP BY
    st.idSetor,
    st.setor;


-- 11. Quantidade de registros por sensor.

SELECT
    s.idsensor,
    st.setor,
    COUNT(r.idmonitoramento) AS quantidadeRegistros
FROM sensor s
JOIN setor st
    ON s.fkSetor = st.idSetor
LEFT JOIN registro r
    ON r.fkSensor = s.idsensor
GROUP BY
    s.idsensor,
    st.setor;
