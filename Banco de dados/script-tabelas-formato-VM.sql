DROP DATABASE IF EXISTS infoconnect;


CREATE DATABASE infoconnect;


USE infoconnect;


CREATE USER IF NOT EXISTS 'infoconnect_app'@'%' IDENTIFIED BY 'Arduino123@';


GRANT SELECT, INSERT ON infoconnect.* TO 'infoconnect_app'@'%';


FLUSH PRIVILEGES;


CREATE TABLE gestor (idGestor INT PRIMARY KEY AUTO_INCREMENT, nome VARCHAR(100), cpf CHAR(11), email VARCHAR(150), telefoneContato CHAR(11));


CREATE TABLE endereco (idEndereco INT PRIMARY KEY AUTO_INCREMENT, uf CHAR(2), cidade VARCHAR(100), logradouro VARCHAR(200), numero VARCHAR(20), cep CHAR(8));


CREATE TABLE supermercado (idSupermercado INT PRIMARY KEY AUTO_INCREMENT, nomeFantasia VARCHAR(120), cnpj CHAR(14) NOT NULL UNIQUE, fkGestor INT, fkEndereco INT UNIQUE, CONSTRAINT fk_supermercado_gestor FOREIGN KEY (fkGestor) REFERENCES gestor(idGestor), CONSTRAINT fk_supermercado_endereco FOREIGN KEY (fkEndereco) REFERENCES endereco(idEndereco));


CREATE TABLE usuario (idUsuario INT PRIMARY KEY AUTO_INCREMENT, nome VARCHAR(100), email VARCHAR(150) NOT NULL UNIQUE, senha VARCHAR(100));


CREATE TABLE acesso (idAcesso INT PRIMARY KEY AUTO_INCREMENT, fkUsuario INT NOT NULL, fkSupermercado INT NOT NULL, CONSTRAINT uq_acesso_usuario_supermercado UNIQUE (fkUsuario, fkSupermercado), CONSTRAINT fk_acesso_usuario FOREIGN KEY (fkUsuario) REFERENCES usuario(idUsuario), CONSTRAINT fk_acesso_supermercado FOREIGN KEY (fkSupermercado) REFERENCES supermercado(idSupermercado));


CREATE TABLE setor (idSetor INT PRIMARY KEY AUTO_INCREMENT, nomeSetor VARCHAR(80), fkSupermercado INT, CONSTRAINT fk_setor_supermercado FOREIGN KEY (fkSupermercado) REFERENCES supermercado(idSupermercado));


CREATE TABLE sensor (idSensor INT PRIMARY KEY AUTO_INCREMENT, tipoSensor VARCHAR(30) DEFAULT 'HC-SR04', status ENUM('Ativo', 'Inativo', 'Manutencao') DEFAULT 'Ativo', fkSetor INT, CONSTRAINT fk_sensor_setor FOREIGN KEY (fkSetor) REFERENCES setor(idSetor));


CREATE TABLE registro (idRegistro BIGINT PRIMARY KEY AUTO_INCREMENT, dataHora DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3), distanciaCm DECIMAL(6,2), fkSensor INT, CONSTRAINT fk_registro_sensor FOREIGN KEY (fkSensor) REFERENCES sensor(idSensor));


CREATE INDEX ix_registro_sensor_data ON registro (fkSensor, dataHora, distanciaCm);


CREATE VIEW vw_sensor_local AS SELECT sensor.idSensor, sensor.status, setor.idSetor, setor.nomeSetor, setor.fkSupermercado FROM sensor JOIN setor ON setor.idSetor = sensor.fkSetor;


CREATE VIEW vw_passagem AS WITH perto AS (SELECT fkSensor, dataHora, CASE WHEN TIMESTAMPDIFF(MICROSECOND, LAG(dataHora) OVER (PARTITION BY fkSensor ORDER BY dataHora), dataHora) <= 2000000 THEN 0 ELSE 1 END AS novaPassagem FROM registro WHERE distanciaCm < 90), numeradas AS (SELECT fkSensor, dataHora, SUM(novaPassagem) OVER (PARTITION BY fkSensor ORDER BY dataHora) AS nPassagem FROM perto), passagens AS (SELECT fkSensor, MIN(dataHora) AS inicio, TIMESTAMPDIFF(SECOND, MIN(dataHora), MAX(dataHora)) + 1 AS segundos FROM numeradas GROUP BY fkSensor, nPassagem) SELECT passagens.inicio, passagens.segundos, passagens.segundos >= 3 AS parou, vw_sensor_local.idSetor, vw_sensor_local.fkSupermercado FROM passagens JOIN vw_sensor_local ON vw_sensor_local.idSensor = passagens.fkSensor;


INSERT INTO gestor (nome, cpf, email, telefoneContato) VALUES ('Ana Souza', '12345678901', 'ana@example.com', '11988880001'), ('Pedro Lima', '23456789012', 'pedro@example.com', '11988880002');


INSERT INTO endereco (uf, cidade, logradouro, numero, cep) VALUES ('SP', 'Sao Paulo', 'Rua das Flores', '120', '04101000'), ('SP', 'Sao Paulo', 'Avenida do Parque', '350', '04002000');


INSERT INTO supermercado (nomeFantasia, cnpj, fkGestor, fkEndereco) VALUES ('Mercado Aurora', '12345678000190', 1, 1), ('Mercado Central', '98765432000110', 2, 2);


INSERT INTO usuario (nome, email, senha) VALUES ('Ana Souza', 'ana@example.com', 'TesteAurora01'), ('Bruno Santos', 'bruno@example.com', 'TesteAurora02'), ('Pedro Lima', 'pedro@example.com', 'TesteCentral01'), ('Julia Costa', 'julia@example.com', 'TesteCentral02'), ('Rafael Moreira', 'rafael@example.com', 'TesteRede01');


INSERT INTO acesso (fkUsuario, fkSupermercado) VALUES (1, 1), (2, 1), (3, 2), (4, 2), (5, 1), (5, 2);


INSERT INTO setor (nomeSetor, fkSupermercado) VALUES ('Bebidas', 1), ('Limpeza', 1), ('Bebidas', 2), ('Limpeza', 2);


INSERT INTO sensor (tipoSensor, status, fkSetor) VALUES ('HC-SR04', 'Ativo', 1), ('HC-SR04', 'Ativo', 2), ('HC-SR04', 'Ativo', 3), ('HC-SR04', 'Ativo', 4);


INSERT INTO registro (dataHora, distanciaCm, fkSensor) VALUES ('2026-11-30 10:00:00.125', 145.30, 1), ('2026-11-30 10:00:01.125', 62.80, 1), ('2026-11-30 10:01:00.250', 118.40, 2), ('2026-11-30 10:01:01.250', 75.20, 2), ('2026-11-30 10:02:00.375', 132.10, 3), ('2026-11-30 10:02:01.375', 48.60, 3), ('2026-11-30 10:03:00.500', 106.70, 4), ('2026-11-30 10:03:01.500', 83.90, 4);
