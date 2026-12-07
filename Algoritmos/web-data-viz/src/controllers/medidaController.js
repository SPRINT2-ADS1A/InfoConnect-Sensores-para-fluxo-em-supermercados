
var medidaModel = require("../models/medidaModel");
var usuarioModel = require("../models/usuarioModel");

// Antes de consultar as medidas, o servidor verifica o vínculo da conta autenticada.
function consultarComAcesso(req, res, idSupermercado, consulta) {
    return usuarioModel.buscarAcesso(req.idUsuario, idSupermercado).then(function (acessos) {
        if (acessos.length == 0) return res.status(403).send("Supermercado não vinculado ao usuário.");
        return consulta().then(function (resultado) { res.json(resultado); });
    }).catch(function (erro) {
        console.log("Erro ao consultar medidas:", erro.message);
        res.status(500).send("Erro ao consultar medidas.");
    });
}

function listarSetores(req, res) {
    var idSupermercado = Number(req.params.idSupermercado);

    if (!Number.isInteger(idSupermercado) || idSupermercado < 1) {
        res.status(400).send("Informe um supermercado válido.");
    } else {
        consultarComAcesso(req, res, idSupermercado, function () {
            return medidaModel.listarSetores(idSupermercado);
        });
    }
}

function buscarAproximacoes(req, res) {
    var idSupermercado = Number(req.params.idSupermercado);
    var inicio = req.query.inicio;
    var fim = req.query.fim;

    if (!Number.isInteger(idSupermercado) || idSupermercado < 1) {
        res.status(400).send("Informe um supermercado válido.");
    } else if (!inicio || !fim) {
        res.status(400).send("Informe a data inicial e a data final.");
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio) || !/^\d{4}-\d{2}-\d{2}$/.test(fim)) {
        res.status(400).send("Use o formato AAAA-MM-DD nas datas.");
    } else if (inicio >= fim) {
        res.status(400).send("A data final deve ser posterior à data inicial.");
    } else {
        consultarComAcesso(req, res, idSupermercado, function () {
            return medidaModel.buscarAproximacoes(idSupermercado, inicio, fim);
        });
    }
}

module.exports = {
    listarSetores,
    buscarAproximacoes
};