-- Popula a tabela registro com leituras fictícias para testar a dashboard.
-- Período: 05/10/2026 a 29/11/2026 (8 semanas, a última é a da Black Friday).
-- Só o Mercado Aurora (supermercado 1), da Ana Souza: sensores 1 (Bebidas) e 2 (Limpeza), das 8h às 21h, todos os dias.
--
-- Como os dados são montados (mesma lógica da vw_passagem):
--   * cada passagem = leituras abaixo de 90 cm, uma por segundo;
--   * 1 leitura  -> passou direto (1 segundo);
--   * 4 leituras -> parou (4 segundos, a view considera parada a partir de 3);
--   * passagens separadas por 1 minuto (a view junta leituras com menos de 2 s);
--   * uma leitura "vazia" (160 cm) no minuto 59 de cada hora mostra que o sensor está ligado.
--
-- Rode na VM como root. São cerca de 49 mil linhas.
-- Para rodar de novo sem duplicar, apague antes:
-- DELETE FROM registro WHERE fkSensor IN (1, 2) AND dataHora >= '2026-10-05' AND dataHora < '2026-11-30';

USE infoconnect;

SET SESSION cte_max_recursion_depth = 1000;

INSERT INTO registro (dataHora, distanciaCm, fkSensor)
WITH RECURSIVE
    dias AS (SELECT 0 AS d UNION ALL SELECT d + 1 FROM dias WHERE d < 55),
    horas AS (SELECT 8 AS h UNION ALL SELECT h + 1 FROM horas WHERE h < 21),
    nums AS (SELECT 0 AS k UNION ALL SELECT k + 1 FROM nums WHERE k < 58),
    sensores AS (SELECT idSensor AS s FROM sensor WHERE idSensor IN (1, 2)),

    -- quantas passagens cada sensor tem em cada hora
    hora_sensor AS (
        SELECT s, d, h,
               DATE_ADD('2026-10-05', INTERVAL d DAY) AS dia,
               LEAST(58, ROUND(
                   (CASE WHEN h IN (11, 12, 18, 19) THEN 22      -- horários de pico
                         WHEN h IN (10, 13, 17, 20) THEN 15
                         ELSE 8 END)
                   * (CASE WHEN WEEKDAY(DATE_ADD('2026-10-05', INTERVAL d DAY)) >= 5 THEN 1.4 ELSE 1 END)  -- fim de semana
                   * (CASE WHEN d >= 49 THEN 1.5 ELSE 1 END)                                               -- Black Friday
                   * (CASE s WHEN 1 THEN 1.0 WHEN 2 THEN 0.7 WHEN 3 THEN 1.1 ELSE 0.8 END)                  -- movimento do setor
                   + CRC32(CONCAT_WS('-', s, d, h)) % 5                                                    -- variação
               )) AS qtd,
               -- chance (em %) de a pessoa parar no setor, mudando um pouco a cada semana
               CASE s
                   WHEN 1 THEN 28 + FLOOR(d / 7) * 2 + (CASE WHEN d >= 49 THEN 8 ELSE 0 END)   -- Bebidas (Aurora): sobe
                   WHEN 2 THEN 22 - FLOOR(d / 7)                                                 -- Limpeza (Aurora): cai
                   WHEN 3 THEN 25 - (CASE WHEN d >= 49 THEN 5 ELSE 0 END)                         -- Bebidas (Central)
                   ELSE 18 + FLOOR(d / 7)                                                        -- Limpeza (Central)
               END AS chanceParar
        FROM sensores CROSS JOIN dias CROSS JOIN horas
    ),

    -- cada passagem começa no segundo 10 do minuto k
    passagem AS (
        SELECT hs.s, hs.dia, hs.h, n.k,
               CASE WHEN CRC32(CONCAT_WS('-', hs.s, hs.d, hs.h, n.k)) % 100 < hs.chanceParar THEN 4 ELSE 1 END AS leituras
        FROM hora_sensor hs
        JOIN nums n ON n.k < hs.qtd
    )

-- leituras das passagens (abaixo de 90 cm)
SELECT TIMESTAMP(p.dia, MAKETIME(p.h, p.k, 10 + j.k)) AS dataHora,
       40 + CRC32(CONCAT_WS('-', p.s, p.dia, p.h, p.k, j.k)) % 45 AS distanciaCm,
       p.s AS fkSensor
FROM passagem p
JOIN nums j ON j.k < p.leituras

UNION ALL

-- leitura de "sensor ligado" em toda hora (corredor vazio)
SELECT TIMESTAMP(hs.dia, MAKETIME(hs.h, 59, 0)), 160, hs.s
FROM hora_sensor hs;

-- Confere: deve mostrar passagens nas 8 semanas para Bebidas e Limpeza do Mercado Aurora
SELECT idSetor, DATE(DATE_SUB(inicio, INTERVAL WEEKDAY(inicio) DAY)) AS semana,
       COUNT(*) AS passagens, SUM(parou) AS paradas
FROM vw_passagem
WHERE fkSupermercado = 1
GROUP BY idSetor, semana
ORDER BY semana, idSetor;
