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

// Setores do mercado e o local de cada gôndola (menu da dashboard)
function listarSetores(idSupermercado) {
    var instrucaoSql = `
        SELECT idSetor, nomeSetor, gondola
        FROM setor
        WHERE fkSupermercado = ?
        ORDER BY nomeSetor;
    `;
    return database.executar(instrucaoSql, [idSupermercado]);
}

// Passagens e paradas por setor e por semana (segunda a domingo).
// O controller pede 8 semanas: a atual + as anteriores para calcular o normal.
// Alimenta: cards, gráfico de fatias, gráfico de linha, "O que fazer".
function buscarSemanas(idSupermercado, inicio, fim) {
    var instrucaoSql = `
        SELECT idSetor,
               DATE(DATE_SUB(inicio, INTERVAL WEEKDAY(inicio) DAY)) AS semana,
               COUNT(*)   AS passagens,
               SUM(parou) AS paradas
        FROM vw_passagem
        WHERE fkSupermercado = ?
          AND inicio >= ? AND inicio < ?
        GROUP BY idSetor, semana
        ORDER BY semana, idSetor;
    `;
    return database.executar(instrucaoSql, [idSupermercado, inicio, fim]);
}

// Passagens e paradas por setor, dia da semana (0 = segunda) e hora, só da semana atual.
// Alimenta: mapa de calor, picos, janela de reposição, melhor dia do setor.
function buscarDiaHora(idSupermercado, inicio, fim) {
    var instrucaoSql = `
        SELECT idSetor,
               WEEKDAY(inicio) AS dia,
               HOUR(inicio)    AS hora,
               COUNT(*)        AS passagens,
               SUM(parou)      AS paradas
        FROM vw_passagem
        WHERE fkSupermercado = ?
          AND inicio >= ? AND inicio < ?
        GROUP BY idSetor, dia, hora;
    `;
    return database.executar(instrucaoSql, [idSupermercado, inicio, fim]);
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
