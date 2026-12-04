// src/models/dashboardModel.js
// O model só conversa com o banco: recebe valores, executa o SQL e devolve as linhas.

var database = require("../database/config");

// Nome e cidade do mercado (topo da dashboard)
function buscarMercado(idSupermercado) {
    var instrucaoSql = `
        SELECT supermercado.nomeFantasia, endereco.cidade, endereco.uf
        FROM supermercado
        JOIN endereco ON supermercado.fkEndereco = endereco.idEndereco
        WHERE supermercado.idSupermercado = ?;
    `;
    return database.executar(instrucaoSql, [idSupermercado]);
}

// Setores do mercado (menu da dashboard)
function listarSetores(idSupermercado) {
    var instrucaoSql = `
        SELECT idSetor, nomeSetor
        FROM setor
        WHERE fkSupermercado = ?
        ORDER BY nomeSetor;
    `;
    return database.executar(instrucaoSql, [idSupermercado]);
}

// Passagens do supermercado no período, com a mesma regra da vw_passagem
// (leitura < 90 cm; leituras com até 2 s de intervalo são a mesma passagem; 3 s ou mais = parou).
// A view calcula as passagens do banco inteiro antes de filtrar (uns 2 s por consulta);
// aqui as leituras são filtradas por mercado e período ANTES, usando o índice de registro,
// e a consulta fica rápida o bastante para a dashboard ao vivo.
// Devolve o SQL de uma CTE "passagem" (idSetor, inicio, parou) e os valores dos "?".
function passagensDoPeriodo(idSupermercado, inicio, fim) {
    var cte = `
        WITH perto AS (
            SELECT registro.fkSensor, registro.dataHora,
                   CASE WHEN TIMESTAMPDIFF(MICROSECOND,
                             LAG(registro.dataHora) OVER (PARTITION BY registro.fkSensor ORDER BY registro.dataHora),
                             registro.dataHora) <= 2000000 THEN 0 ELSE 1 END AS novaPassagem
            FROM registro
            JOIN vw_sensor_local ON vw_sensor_local.idSensor = registro.fkSensor
            WHERE vw_sensor_local.fkSupermercado = ?
              AND registro.dataHora >= ? AND registro.dataHora < ?
              AND registro.distanciaCm < 90
        ),
        numeradas AS (
            SELECT fkSensor, dataHora,
                   SUM(novaPassagem) OVER (PARTITION BY fkSensor ORDER BY dataHora) AS nPassagem
            FROM perto
        ),
        passagem AS (
            SELECT vw_sensor_local.idSetor,
                   MIN(numeradas.dataHora) AS inicio,
                   TIMESTAMPDIFF(SECOND, MIN(numeradas.dataHora), MAX(numeradas.dataHora)) + 1 >= 3 AS parou
            FROM numeradas
            JOIN vw_sensor_local ON vw_sensor_local.idSensor = numeradas.fkSensor
            GROUP BY numeradas.fkSensor, numeradas.nPassagem, vw_sensor_local.idSetor
        )
    `;
    return { cte: cte, valores: [idSupermercado, inicio, fim] };
}

// Passagens e paradas por setor e por semana (segunda a domingo).
// O controller pede 8 semanas: a atual + as anteriores para calcular o normal.
// Alimenta: cards, gráfico de fatias, gráfico de linha, "O que fazer".
function buscarSemanas(idSupermercado, inicio, fim) {
    var periodo = passagensDoPeriodo(idSupermercado, inicio, fim);
    var instrucaoSql = periodo.cte + `
        SELECT idSetor,
               DATE(DATE_SUB(inicio, INTERVAL WEEKDAY(inicio) DAY)) AS semana,
               COUNT(*)   AS passagens,
               SUM(parou) AS paradas
        FROM passagem
        GROUP BY idSetor, semana
        ORDER BY semana, idSetor;
    `;
    return database.executar(instrucaoSql, periodo.valores);
}

// Passagens e paradas por setor, dia da semana (0 = segunda) e hora, só da semana atual.
// Alimenta: mapa de calor, picos, janela de reposição, melhor dia do setor.
function buscarDiaHora(idSupermercado, inicio, fim) {
    var periodo = passagensDoPeriodo(idSupermercado, inicio, fim);
    var instrucaoSql = periodo.cte + `
        SELECT idSetor,
               WEEKDAY(inicio) AS dia,
               HOUR(inicio)    AS hora,
               COUNT(*)        AS passagens,
               SUM(parou)      AS paradas
        FROM passagem
        GROUP BY idSetor, dia, hora;
    `;
    return database.executar(instrucaoSql, periodo.valores);
}

// Sensores de cada setor na semana: status e em quantas horas de loja aberta (8h às 21h) enviaram leitura.
// O sensor envia leitura o tempo todo; hora aberta sem nenhuma leitura = sensor parado.
// Alimenta: aviso "sensor sem dados".
function buscarSensores(idSupermercado, inicio, fim) {
    var instrucaoSql = `
        SELECT vw_sensor_local.idSensor,
               vw_sensor_local.idSetor,
               vw_sensor_local.status,
               MAX(registro.dataHora) AS ultimaLeitura,
               COUNT(DISTINCT DATE(registro.dataHora), HOUR(registro.dataHora)) AS horasComLeitura
        FROM vw_sensor_local
        LEFT JOIN registro
               ON registro.fkSensor = vw_sensor_local.idSensor
              AND registro.dataHora >= ? AND registro.dataHora < ?
              AND HOUR(registro.dataHora) BETWEEN 8 AND 21
        WHERE vw_sensor_local.fkSupermercado = ?
        GROUP BY vw_sensor_local.idSensor, vw_sensor_local.idSetor, vw_sensor_local.status;
    `;
    return database.executar(instrucaoSql, [inicio, fim, idSupermercado]);
}

module.exports = { buscarMercado, listarSetores, buscarSemanas, buscarDiaHora, buscarSensores };
