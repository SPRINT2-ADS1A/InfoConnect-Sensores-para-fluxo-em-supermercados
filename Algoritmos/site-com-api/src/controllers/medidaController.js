// src/controllers/medidaController.js

var medidaModel = require("../models/medidaModel");

function listarSetores(req, res) {
    var idSupermercado = Number(req.params.idSupermercado);

    if (!Number.isInteger(idSupermercado) || idSupermercado < 1) {
        res.status(400).send("Informe um supermercado válido.");
    } else {
        medidaModel.listarSetores(idSupermercado)
            .then(function (resultado) {
                res.json(resultado);
            })
            .catch(function (erro) {
                console.log("Erro ao listar os setores:", erro.message);
                res.status(500).send("Erro ao listar os setores.");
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
        medidaModel.buscarAproximacoes(idSupermercado, inicio, fim)
            .then(function (resultado) {
                res.json(resultado);
            })
            .catch(function (erro) {
                console.log("Erro ao buscar as aproximações:", erro.message);
                res.status(500).send("Erro ao buscar as aproximações.");
            });
    }
}

module.exports = {
    listarSetores,
    buscarAproximacoes
};