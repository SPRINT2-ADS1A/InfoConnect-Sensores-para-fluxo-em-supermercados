-- Adiciona um 3º supermercado, o "Mercado Bela Vista", com a Ana Souza (gestor 1) como gestora.
-- Cria: endereço, supermercado, acesso da Ana, 4 setores, 1 sensor por setor
-- e leituras fictícias de 05/10/2026 a 06/12/2026 (9 semanas comuns).
-- Assim o botão "Mudar mercado" da dashboard da Ana mostra Aurora e Bela Vista.
--
-- Rode na VM como root, o arquivo inteiro (sem nada selecionado no Workbench).
-- Pode rodar de novo sem duplicar: cada parte só entra se ainda não existir.
-- Para mudar o nome, CNPJ ou setores, troque os valores marcados com (*).

USE infoconnect;

-- 1) Endereço (*)
INSERT INTO endereco (uf, cidade, logradouro, numero, cep)
SELECT 'SP', 'Sao Paulo', 'Rua Bela Vista', '800', '01310000' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM supermercado WHERE cnpj = '11222333000144');

-- 2) Supermercado, com a Ana (gestor 1) como gestora (*)
INSERT INTO supermercado (nomeFantasia, cnpj, fkGestor, fkEndereco)
SELECT 'Mercado Bela Vista', '11222333000144', 1, LAST_INSERT_ID() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM supermercado WHERE cnpj = '11222333000144');

-- guarda o id do mercado novo para os próximos passos
SET @mercado = (SELECT idSupermercado FROM supermercado WHERE cnpj = '11222333000144');

-- 3) Acesso da Ana (usuário 1) ao mercado novo
INSERT INTO acesso (fkUsuario, fkSupermercado)
SELECT 1, @mercado FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM acesso WHERE fkUsuario = 1 AND fkSupermercado = @mercado);

-- 4) Setores (*)
INSERT INTO setor (nomeSetor, fkSupermercado)
SELECT novo.nome, @mercado
FROM (SELECT 'Bebidas' AS nome UNION ALL SELECT 'Hortifruti' UNION ALL SELECT 'Padaria' UNION ALL SELECT 'Limpeza') AS novo
WHERE NOT EXISTS (SELECT 1 FROM setor WHERE setor.fkSupermercado = @mercado AND setor.nomeSetor = novo.nome);

-- 5) Um sensor por setor
INSERT INTO sensor (tipoSensor, status, fkSetor)
SELECT 'HC-SR04', 'Ativo', setor.idSetor
FROM setor
WHERE setor.fkSupermercado = @mercado
  AND NOT EXISTS (SELECT 1 FROM sensor WHERE sensor.fkSetor = setor.idSetor);

-- 6) Leituras fictícias (mesma lógica dos outros scripts de insert)
SET SESSION cte_max_recursion_depth = 1000;

INSERT INTO registro (dataHora, distanciaCm, fkSensor)
WITH RECURSIVE
    -- d = dias desde 05/10/2026: 0 = 05/10, 62 = 06/12
    dias AS (SELECT 0 AS d UNION ALL SELECT d + 1 FROM dias WHERE d < 62),
    horas AS (SELECT 8 AS h UNION ALL SELECT h + 1 FROM horas WHERE h < 21),
    nums AS (SELECT 0 AS k UNION ALL SELECT k + 1 FROM nums WHERE k < 58),

    -- sensores do mercado novo que ainda não têm leituras
    sensores AS (
        SELECT sensor.idSensor AS s, setor.nomeSetor AS nome
        FROM sensor
        JOIN setor ON setor.idSetor = sensor.fkSetor
        WHERE setor.fkSupermercado = @mercado
          AND NOT EXISTS (SELECT 1 FROM registro WHERE registro.fkSensor = sensor.idSensor)
    ),

    hora_sensor AS (
        SELECT s, d, h,
               DATE_ADD('2026-10-05', INTERVAL d DAY) AS dia,
               LEAST(58, ROUND(
                   (CASE WHEN h IN (11, 12, 18, 19) THEN 18      -- horários de pico
                         WHEN h IN (10, 13, 17, 20) THEN 12
                         ELSE 6 END)
                   * (CASE WHEN WEEKDAY(DATE_ADD('2026-10-05', INTERVAL d DAY)) >= 5 THEN 1.5 ELSE 1 END)  -- fim de semana
                   * (CASE nome WHEN 'Bebidas' THEN 1.1 WHEN 'Hortifruti' THEN 0.9                         -- movimento do setor (*)
                                WHEN 'Padaria' THEN 1.0 ELSE 0.6 END)
                   + CRC32(CONCAT_WS('-', s, d, h)) % 5                                                    -- variação
               )) AS qtd,
               -- chance (em %) de a pessoa parar, com uma tendência por setor (*)
               CASE nome
                   WHEN 'Bebidas'    THEN 30 - FLOOR(d / 7)       -- cai
                   WHEN 'Hortifruti' THEN 28 + FLOOR(d / 7) * 2   -- sobe
                   WHEN 'Padaria'    THEN 40                      -- estável
                   ELSE 18                                        -- Limpeza: estável
               END AS chanceParar
        FROM sensores CROSS JOIN dias CROSS JOIN horas
    ),

    passagem AS (
        SELECT hs.s, hs.dia, hs.h, n.k,
               CASE WHEN CRC32(CONCAT_WS('-', hs.s, hs.d, hs.h, n.k)) % 100 < hs.chanceParar THEN 4 ELSE 1 END AS leituras
        FROM hora_sensor hs
        JOIN nums n ON n.k < hs.qtd
    )

SELECT TIMESTAMP(p.dia, MAKETIME(p.h, p.k, 10 + j.k)) AS dataHora,
       40 + CRC32(CONCAT_WS('-', p.s, p.dia, p.h, p.k, j.k)) % 45 AS distanciaCm,
       p.s AS fkSensor
FROM passagem p
JOIN nums j ON j.k < p.leituras

UNION ALL

SELECT TIMESTAMP(hs.dia, MAKETIME(hs.h, 59, 0)), 160, hs.s
FROM hora_sensor hs;

-- Confere: mercados da Ana e setores do mercado novo com quantidade de leituras
SELECT supermercado.idSupermercado, supermercado.nomeFantasia, gestor.nome AS gestor
FROM acesso
JOIN supermercado ON supermercado.idSupermercado = acesso.fkSupermercado
LEFT JOIN gestor ON gestor.idGestor = supermercado.fkGestor
WHERE acesso.fkUsuario = 1;

SELECT setor.idSetor, setor.nomeSetor, sensor.idSensor, COUNT(registro.idRegistro) AS leituras
FROM setor
JOIN sensor ON sensor.fkSetor = setor.idSetor
LEFT JOIN registro ON registro.fkSensor = sensor.idSensor
WHERE setor.fkSupermercado = @mercado
GROUP BY setor.idSetor, setor.nomeSetor, sensor.idSensor;
