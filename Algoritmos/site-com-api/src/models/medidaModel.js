var database = require("../database/config");

function listarSetores(idSupermercado) {
    // Inclui os setores do mercado mesmo quando ainda não possuem leituras.
    var instrucaoSql = `
        SELECT idSetor, nomeSetor, gondola
        FROM setor
        WHERE fkSupermercado = ?
        ORDER BY idSetor;
    `;

    return database.executar(instrucaoSql, [idSupermercado]);
}

function buscarAproximacoes(idSupermercado, inicio, fim) {
    // Cada linha representa uma leitura abaixo de 90 cm.
    // O período inclui a data inicial e termina no início da data final.
    var instrucaoSql = `
        SELECT setor.idSetor, registro.dataHora
        FROM registro
        JOIN sensor ON registro.fkSensor = sensor.idSensor
        JOIN setor ON sensor.fkSetor = setor.idSetor
        WHERE setor.fkSupermercado = ?
          AND registro.distanciaCm < 90
          AND registro.dataHora >= ?
          AND registro.dataHora < ?
        ORDER BY registro.dataHora, registro.idRegistro;
    `;

    return database.executar(instrucaoSql, [idSupermercado, inicio, fim]);
}

module.exports = {
    listarSetores,
    buscarAproximacoes
};