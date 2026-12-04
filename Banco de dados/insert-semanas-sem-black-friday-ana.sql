-- Refaz as leituras do Mercado Aurora (supermercado 1, da Ana Souza) SEM o efeito Black Friday
-- e gera mais uma semana comum:
--   * 23/11 a 29/11: apaga as leituras geradas com o pico da Black Friday e gera de novo como semana normal;
--   * 30/11 a 06/12: semana nova, também normal.
-- Continua as tendências das semanas anteriores para os 6 setores.
--
-- Rode na VM como root, o arquivo inteiro (sem nada selecionado no Workbench).
-- Pode rodar de novo: o DELETE limpa as duas semanas antes de gerar.
--
-- A regra da dashboard continua tratando 23/11 como Black Friday (sem nota).
-- A semana com nota é a de 30/11: /dashboard-participacao/index.html?semana=2026-11-30
-- A partir de segunda 07/12 ela vira a semana padrão, sem precisar do ?semana.

USE infoconnect;

-- Apaga as leituras geradas das duas semanas. Só as fictícias, que têm milissegundo zerado:
-- as leituras reais do Arduino (com milissegundos) ficam.
DELETE registro FROM registro
JOIN sensor ON sensor.idSensor = registro.fkSensor
JOIN setor ON setor.idSetor = sensor.fkSetor
WHERE setor.fkSupermercado = 1
  AND registro.dataHora >= '2026-11-23' AND registro.dataHora < '2026-12-07'
  AND MICROSECOND(registro.dataHora) = 0;

SET SESSION cte_max_recursion_depth = 1000;

INSERT INTO registro (dataHora, distanciaCm, fkSensor)
WITH RECURSIVE
    -- d conta os dias desde 05/10, igual aos outros scripts: 49 = 23/11, 62 = 06/12
    dias AS (SELECT 49 AS d UNION ALL SELECT d + 1 FROM dias WHERE d < 62),
    horas AS (SELECT 8 AS h UNION ALL SELECT h + 1 FROM horas WHERE h < 21),
    nums AS (SELECT 0 AS k UNION ALL SELECT k + 1 FROM nums WHERE k < 58),

    -- sensores dos 6 setores do Mercado Aurora
    sensores AS (
        SELECT sensor.idSensor AS s, setor.nomeSetor AS nome
        FROM sensor
        JOIN setor ON setor.idSetor = sensor.fkSetor
        WHERE setor.fkSupermercado = 1
    ),

    hora_sensor AS (
        SELECT s, d, h,
               DATE_ADD('2026-10-05', INTERVAL d DAY) AS dia,
               LEAST(58, ROUND(
                   (CASE WHEN h IN (11, 12, 18, 19) THEN 22      -- horários de pico
                         WHEN h IN (10, 13, 17, 20) THEN 15
                         ELSE 8 END)
                   * (CASE WHEN WEEKDAY(DATE_ADD('2026-10-05', INTERVAL d DAY)) >= 5 THEN 1.4 ELSE 1 END)  -- fim de semana
                   * (CASE nome WHEN 'Bebidas' THEN 1.0 WHEN 'Limpeza' THEN 0.7                            -- movimento do setor
                                WHEN 'Hortifruti' THEN 1.2 WHEN 'Padaria' THEN 0.9
                                WHEN 'Frios' THEN 0.6 ELSE 0.5 END)
                   + CRC32(CONCAT_WS('-', s, d, h)) % 5                                                    -- variação
               )) AS qtd,
               -- chance (em %) de a pessoa parar, seguindo a tendência de cada setor
               CASE nome
                   WHEN 'Bebidas'    THEN 28 + FLOOR(d / 7) * 2   -- sobe
                   WHEN 'Limpeza'    THEN 22 - FLOOR(d / 7)       -- cai
                   WHEN 'Hortifruti' THEN 35                      -- estável
                   WHEN 'Padaria'    THEN 38 + FLOOR(d / 7)       -- sobe
                   WHEN 'Frios'      THEN 32 - FLOOR(d / 7) * 2   -- cai
                   ELSE 15                                        -- Higiene: estável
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

-- Confere: passagens e paradas de cada setor do Mercado Aurora nas duas semanas
SELECT idSetor, DATE(DATE_SUB(inicio, INTERVAL WEEKDAY(inicio) DAY)) AS semana,
       COUNT(*) AS passagens, SUM(parou) AS paradas
FROM vw_passagem
WHERE fkSupermercado = 1 AND inicio >= '2026-11-23' AND inicio < '2026-12-07'
GROUP BY idSetor, semana
ORDER BY semana, idSetor;
