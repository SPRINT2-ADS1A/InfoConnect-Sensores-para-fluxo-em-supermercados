var database = require("../database/config");
function buscarMercado(idSupermercado) {
    var instrucaoSql = `
        SELECT supermercado.nomeFantasia, endereco.cidade, endereco.uf
        FROM supermercado
        JOIN endereco ON supermercado.fkEndereco = endereco.idEndereco
        WHERE supermercado.idSupermercado = ?;
    `;
    return database.executar(instrucaoSql, [idSupermercado]);
}
function listarSetores(idSupermercado) {
    var instrucaoSql = `
        SELECT idSetor, nomeSetor
        FROM setor
        WHERE fkSupermercado = ?
        ORDER BY nomeSetor;
    `;
    return database.executar(instrucaoSql, [idSupermercado]);
}
function buscarLeituras(idSupermercado, inicio, fim) {
    var instrucaoSql = `
        SELECT registro.fkSensor, registro.simulado, registro.dataHora, setor.idSetor
        FROM registro
        JOIN sensor ON registro.fkSensor = sensor.idSensor
        JOIN setor ON sensor.fkSetor = setor.idSetor
        WHERE setor.fkSupermercado = ?
          AND registro.dataHora >= ? AND registro.dataHora < ?
          AND registro.distanciaCm < 90
        ORDER BY registro.fkSensor, registro.simulado, registro.dataHora;
    `;
    return database.executar(instrucaoSql, [idSupermercado, inicio, fim]);
}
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
function buscarCobertura(idSupermercado, inicio, fim) {
    return database.executar(`SELECT sensor.idSensor, DATE(DATE_SUB(registro.dataHora, INTERVAL WEEKDAY(registro.dataHora) DAY)) AS semana,
        COUNT(DISTINCT DATE(registro.dataHora), HOUR(registro.dataHora)) AS horas
        FROM registro JOIN sensor ON sensor.idSensor = registro.fkSensor JOIN setor ON setor.idSetor = sensor.fkSetor
        WHERE setor.fkSupermercado = ? AND registro.dataHora >= ? AND registro.dataHora < ? AND HOUR(registro.dataHora) BETWEEN 8 AND 21
        GROUP BY sensor.idSensor, semana`, [idSupermercado, inicio, fim]);
}
function buscarOrigem(idSupermercado, inicio, fim) {
    return database.executar(`SELECT COALESCE(SUM(registro.simulado = 1),0) AS simuladas, COALESCE(SUM(registro.simulado = 0),0) AS reais
        FROM registro JOIN sensor ON sensor.idSensor = registro.fkSensor JOIN setor ON setor.idSetor = sensor.fkSetor
        WHERE setor.fkSupermercado = ? AND registro.dataHora >= ? AND registro.dataHora < ?`, [idSupermercado,inicio,fim]);
}
module.exports = { buscarMercado, listarSetores, buscarLeituras, buscarSensores, buscarCobertura, buscarOrigem };
