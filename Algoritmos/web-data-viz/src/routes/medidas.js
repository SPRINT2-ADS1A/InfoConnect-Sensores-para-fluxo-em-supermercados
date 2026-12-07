var express = require("express");
var router = express.Router();

var sessao = require("../sessao");
var medidaController = require("../controllers/medidaController");

router.get("/setores/:idSupermercado", sessao.verificar, function (req, res) {
    medidaController.listarSetores(req, res);
});

router.get("/aproximacoes/:idSupermercado", sessao.verificar, function (req, res) {
    medidaController.buscarAproximacoes(req, res);
});

module.exports = router;
