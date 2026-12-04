-- Adiciona 4 supermercados novos, todos com a Ana Souza (gestor 1, usuário 1) como gestora,
-- cada um com seus setores, um sensor por setor e leituras fictícias de 05/10/2026 a 06/12/2026.
-- Assim o botão "Mudar mercado" da dashboard da Ana mostra 6 mercados.
--
-- Rode na VM como root, o arquivo inteiro (sem nada selecionado no Workbench).
-- Leva cerca de 1 minuto. Se o Workbench der "Lost connection", aumente em
-- Edit > Preferences > SQL Editor o "DBMS connection read timeout" para 600 e rode de novo.
-- Pode rodar de novo sem duplicar: cada parte só entra se ainda não existir.
--
-- Para criar outros mercados depois, é só repetir o padrão da parte 1 com um CNPJ novo
-- e chamar CALL gerar_leituras_mercado(<id do mercado>);

USE infoconnect;

-- ---------- 1) Mercados, endereços, acesso e setores ----------
-- Cada mercado novo tem um CNPJ diferente: é por ele que o script sabe se o mercado já existe.

-- Lista dos mercados novos: nome, CNPJ, endereço e setores (separados por vírgula)
DROP TEMPORARY TABLE IF EXISTS mercados_novos;
CREATE TEMPORARY TABLE mercados_novos (
    nome VARCHAR(120), cnpj CHAR(14), uf CHAR(2), cidade VARCHAR(100),
    logradouro VARCHAR(200), numero VARCHAR(20), cep CHAR(8), setores VARCHAR(300)
);
INSERT INTO mercados_novos VALUES
    ('Mercado Primavera',   '22333444000155', 'SP', 'Sao Paulo', 'Avenida Primavera',   '1500', '04501000', 'Bebidas,Hortifruti,Padaria,Açougue,Limpeza'),
    ('Mercado Horizonte',   '33444555000166', 'SP', 'Campinas',  'Rua do Horizonte',    '45',   '13010000', 'Bebidas,Mercearia,Frios'),
    ('Mercado Santa Luzia', '44555666000177', 'SP', 'Santos',    'Avenida Santa Luzia', '210',  '11010000', 'Bebidas,Hortifruti,Padaria,Frios,Higiene,Limpeza'),
    ('Mercado Jardim',      '55666777000188', 'SP', 'Sao Paulo', 'Rua dos Jardins',     '77',   '01401000', 'Hortifruti,Padaria,Mercearia,Higiene');

-- Endereços (um por mercado; o endereço novo é achado pelo CEP + número)
INSERT INTO endereco (uf, cidade, logradouro, numero, cep)
SELECT m.uf, m.cidade, m.logradouro, m.numero, m.cep
FROM mercados_novos m
WHERE NOT EXISTS (SELECT 1 FROM supermercado WHERE supermercado.cnpj = m.cnpj)
  AND NOT EXISTS (SELECT 1 FROM endereco WHERE endereco.cep = m.cep AND endereco.numero = m.numero);

-- Supermercados, com a Ana (gestor 1) como gestora
INSERT INTO supermercado (nomeFantasia, cnpj, fkGestor, fkEndereco)
SELECT m.nome, m.cnpj, 1,
       (SELECT MAX(endereco.idEndereco) FROM endereco WHERE endereco.cep = m.cep AND endereco.numero = m.numero)
FROM mercados_novos m
WHERE NOT EXISTS (SELECT 1 FROM supermercado WHERE supermercado.cnpj = m.cnpj);

-- Acesso da Ana (usuário 1)
INSERT INTO acesso (fkUsuario, fkSupermercado)
SELECT 1, supermercado.idSupermercado
FROM supermercado
JOIN mercados_novos m ON m.cnpj = supermercado.cnpj
WHERE NOT EXISTS (SELECT 1 FROM acesso WHERE acesso.fkUsuario = 1 AND acesso.fkSupermercado = supermercado.idSupermercado);

-- Setores: separa a lista "Bebidas,Hortifruti,..." de cada mercado (até 6 setores)
INSERT INTO setor (nomeSetor, fkSupermercado)
SELECT TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(m.setores, ',', n.i), ',', -1)), supermercado.idSupermercado
FROM mercados_novos m
JOIN supermercado ON supermercado.cnpj = m.cnpj
JOIN (SELECT 1 AS i UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6) n
  ON n.i <= 1 + LENGTH(m.setores) - LENGTH(REPLACE(m.setores, ',', ''))
WHERE NOT EXISTS (SELECT 1 FROM setor
                  WHERE setor.fkSupermercado = supermercado.idSupermercado
                    AND setor.nomeSetor = TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(m.setores, ',', n.i), ',', -1)));

-- Um sensor por setor
INSERT INTO sensor (tipoSensor, status, fkSetor)
SELECT 'HC-SR04', 'Ativo', setor.idSetor
FROM setor
JOIN supermercado ON supermercado.idSupermercado = setor.fkSupermercado
JOIN mercados_novos m ON m.cnpj = supermercado.cnpj
WHERE NOT EXISTS (SELECT 1 FROM sensor WHERE sensor.fkSetor = setor.idSetor);


-- ---------- 2) Gerador de leituras (procedure reutilizável) ----------
-- CALL gerar_leituras_mercado(id) gera as leituras de 05/10 a 06/12/2026 de todos os
-- sensores daquele mercado que ainda não têm leitura. Mesma lógica dos outros scripts:
-- passagem = leituras < 90 cm, 1 leitura = passou, 4 leituras = parou (3 s ou mais).
-- O tamanho do mercado e a tendência de cada setor variam pelo id do mercado,
-- então cada mercado conta uma história diferente.

DROP PROCEDURE IF EXISTS gerar_leituras_mercado;

DELIMITER $$
CREATE PROCEDURE gerar_leituras_mercado(IN p_mercado INT)
BEGIN
    SET SESSION cte_max_recursion_depth = 1000;

    INSERT INTO registro (dataHora, distanciaCm, fkSensor)
    WITH RECURSIVE
        dias AS (SELECT 0 AS d UNION ALL SELECT d + 1 FROM dias WHERE d < 62),
        horas AS (SELECT 8 AS h UNION ALL SELECT h + 1 FROM horas WHERE h < 21),
        nums AS (SELECT 0 AS k UNION ALL SELECT k + 1 FROM nums WHERE k < 58),

        sensores AS (
            SELECT sensor.idSensor AS s, setor.nomeSetor AS nome
            FROM sensor
            JOIN setor ON setor.idSetor = sensor.fkSetor
            WHERE setor.fkSupermercado = p_mercado
              AND NOT EXISTS (SELECT 1 FROM registro WHERE registro.fkSensor = sensor.idSensor)
        ),

        hora_sensor AS (
            SELECT s, d, h,
                   DATE_ADD('2026-10-05', INTERVAL d DAY) AS dia,
                   LEAST(58, ROUND(
                       (CASE WHEN h IN (11, 12, 18, 19) THEN 16      -- horários de pico
                             WHEN h IN (10, 13, 17, 20) THEN 11
                             ELSE 5 END)
                       * (CASE WHEN WEEKDAY(DATE_ADD('2026-10-05', INTERVAL d DAY)) >= 5 THEN 1.5 ELSE 1 END)  -- fim de semana
                       * (0.5 + (CRC32(CONCAT('tamanho-', p_mercado)) % 100) / 100)                              -- tamanho do mercado
                       * (CASE nome WHEN 'Bebidas' THEN 1.1 WHEN 'Hortifruti' THEN 1.0 WHEN 'Padaria' THEN 0.9  -- movimento do setor
                                    WHEN 'Mercearia' THEN 1.0 WHEN 'Açougue' THEN 0.7 WHEN 'Frios' THEN 0.6
                                    ELSE 0.5 END)
                       + CRC32(CONCAT_WS('-', s, d, h)) % 4                                                    -- variação
                   )) AS qtd,
                   -- chance (em %) de parar: base do setor + tendência que sobe, cai ou fica estável
                   GREATEST(5, LEAST(70,
                       (CASE nome WHEN 'Padaria' THEN 40 WHEN 'Açougue' THEN 38 WHEN 'Hortifruti' THEN 32
                                  WHEN 'Bebidas' THEN 28 WHEN 'Frios' THEN 26 WHEN 'Mercearia' THEN 22
                                  ELSE 16 END)
                       + (CAST(CRC32(CONCAT_WS('-', p_mercado, nome)) % 3 AS SIGNED) - 1) * FLOOR(d / 7)
                   )) AS chanceParar
            FROM sensores CROSS JOIN dias CROSS JOIN horas
        ),

        passagem AS (
            SELECT hs.s, hs.dia, hs.h, n.k,
                   CASE WHEN CRC32(CONCAT_WS('-', hs.s, hs.d, hs.h, n.k)) % 100 < hs.chanceParar THEN 4 ELSE 1 END AS leituras
            FROM hora_sensor hs
            JOIN nums n ON n.k < hs.qtd
        )

    SELECT TIMESTAMP(p.dia, MAKETIME(p.h, p.k, 10 + j.k)),
           40 + CRC32(CONCAT_WS('-', p.s, p.dia, p.h, p.k, j.k)) % 45,
           p.s
    FROM passagem p
    JOIN nums j ON j.k < p.leituras

    UNION ALL

    SELECT TIMESTAMP(hs.dia, MAKETIME(hs.h, 59, 0)), 160, hs.s
    FROM hora_sensor hs;
END$$
DELIMITER ;


-- ---------- 3) Gera as leituras de cada mercado novo ----------
SET @m1 = (SELECT idSupermercado FROM supermercado WHERE cnpj = '22333444000155');
SET @m2 = (SELECT idSupermercado FROM supermercado WHERE cnpj = '33444555000166');
SET @m3 = (SELECT idSupermercado FROM supermercado WHERE cnpj = '44555666000177');
SET @m4 = (SELECT idSupermercado FROM supermercado WHERE cnpj = '55666777000188');

CALL gerar_leituras_mercado(@m1);
CALL gerar_leituras_mercado(@m2);
CALL gerar_leituras_mercado(@m3);
CALL gerar_leituras_mercado(@m4);

DROP TEMPORARY TABLE IF EXISTS mercados_novos;


-- ---------- Confere ----------
-- Mercados da Ana, com quantos setores e leituras cada um tem
SELECT supermercado.idSupermercado, supermercado.nomeFantasia,
       COUNT(DISTINCT setor.idSetor) AS setores,
       (SELECT COUNT(*) FROM registro
        JOIN sensor ON sensor.idSensor = registro.fkSensor
        JOIN setor s2 ON s2.idSetor = sensor.fkSetor
        WHERE s2.fkSupermercado = supermercado.idSupermercado) AS leituras
FROM acesso
JOIN supermercado ON supermercado.idSupermercado = acesso.fkSupermercado
LEFT JOIN setor ON setor.fkSupermercado = supermercado.idSupermercado
WHERE acesso.fkUsuario = 1
GROUP BY supermercado.idSupermercado, supermercado.nomeFantasia
ORDER BY supermercado.idSupermercado;
