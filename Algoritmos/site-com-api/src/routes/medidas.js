var express = require("express");
var router = express.Router();

var medidaController = require("../controllers/medidaController");

router.get("/setores/:idSupermercado", function (req, res) {
    medidaController.listarSetores(req, res);
});

router.get("/aproximacoes/:idSupermercado", function (req, res) {
    medidaController.buscarAproximacoes(req, res);
});

module.exports = router;