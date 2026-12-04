-- Adiciona 4 setores novos ao Mercado Aurora (supermercado 1, da Ana Souza),
-- um sensor para cada um e leituras fictícias de 05/10/2026 a 29/11/2026.
--
-- Rode na VM como root, o arquivo inteiro (sem nada selecionado no Workbench).
-- Pode rodar de novo sem duplicar: setor, sensor e leituras só entram se ainda não existirem.
-- Para trocar os setores, mude os nomes nos 3 lugares marcados com (*).

USE infoconnect;

-- 1) Setores novos (*)
INSERT INTO setor (nomeSetor, fkSupermercado)
SELECT novo.nome, 1
FROM (SELECT 'Hortifruti' AS nome UNION ALL SELECT 'Padaria' UNION ALL SELECT 'Frios' UNION ALL SELECT 'Higiene') AS novo
WHERE NOT EXISTS (SELECT 1 FROM setor WHERE setor.fkSupermercado = 1 AND setor.nomeSetor = novo.nome);

-- 2) Um sensor para cada setor do Mercado Aurora que ainda não tem sensor
INSERT INTO sensor (tipoSensor, status, fkSetor)
SELECT 'HC-SR04', 'Ativo', setor.idSetor
FROM setor
WHERE setor.fkSupermercado = 1
  AND NOT EXISTS (SELECT 1 FROM sensor WHERE sensor.fkSetor = setor.idSetor);

-- 3) Leituras dos sensores novos (mesma lógica do insert-dados-dashboard-ana.sql)
SET SESSION cte_max_recursion_depth = 1000;

INSERT INTO registro (dataHora, distanciaCm, fkSensor)
WITH RECURSIVE
    dias AS (SELECT 0 AS d UNION ALL SELECT d + 1 FROM dias WHERE d < 55),
    horas AS (SELECT 8 AS h UNION ALL SELECT h + 1 FROM horas WHERE h < 21),
    nums AS (SELECT 0 AS k UNION ALL SELECT k + 1 FROM nums WHERE k < 58),

    -- sensores dos setores novos que ainda não têm leituras no período (*)
    sensores AS (
        SELECT sensor.idSensor AS s, setor.nomeSetor AS nome
        FROM sensor
        JOIN setor ON setor.idSetor = sensor.fkSetor
        WHERE setor.fkSupermercado = 1
          AND setor.nomeSetor IN ('Hortifruti', 'Padaria', 'Frios', 'Higiene')
          AND NOT EXISTS (SELECT 1 FROM registro
                          WHERE registro.fkSensor = sensor.idSensor
                            AND registro.dataHora >= '2026-10-05' AND registro.dataHora < '2026-11-30')
    ),

    hora_sensor AS (
        SELECT s, d, h,
               DATE_ADD('2026-10-05', INTERVAL d DAY) AS dia,
               LEAST(58, ROUND(
                   (CASE WHEN h IN (11, 12, 18, 19) THEN 22      -- horários de pico
                         WHEN h IN (10, 13, 17, 20) THEN 15
                         ELSE 8 END)
                   * (CASE WHEN WEEKDAY(DATE_ADD('2026-10-05', INTERVAL d DAY)) >= 5 THEN 1.4 ELSE 1 END)  -- fim de semana
                   * (CASE WHEN d >= 49 THEN 1.5 ELSE 1 END)                                               -- Black Friday
                   * (CASE nome WHEN 'Hortifruti' THEN 1.2 WHEN 'Padaria' THEN 0.9                          -- movimento do setor (*)
                                WHEN 'Frios' THEN 0.6 ELSE 0.5 END)
                   + CRC32(CONCAT_WS('-', s, d, h)) % 5                                                    -- variação
               )) AS qtd,
               -- chance (em %) de a pessoa parar no setor
               CASE nome
                   WHEN 'Hortifruti' THEN 35                                                      -- estável
                   WHEN 'Padaria'    THEN 38 + FLOOR(d / 7) + (CASE WHEN d >= 49 THEN 5 ELSE 0 END) -- sobe
                   WHEN 'Frios'      THEN 32 - FLOOR(d / 7) * 2                                    -- cai
                   ELSE 15 + (CASE WHEN d >= 49 THEN 10 ELSE 0 END)                               -- Higiene: só na Black Friday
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

-- Confere: setores do Mercado Aurora, com sensor e quantidade de leituras
SELECT setor.idSetor, setor.nomeSetor, sensor.idSensor, COUNT(registro.idRegistro) AS leituras
FROM setor
LEFT JOIN sensor ON sensor.fkSetor = setor.idSetor
LEFT JOIN registro ON registro.fkSensor = sensor.idSensor
WHERE setor.fkSupermercado = 1
GROUP BY setor.idSetor, setor.nomeSetor, sensor.idSensor
ORDER BY setor.idSetor;
