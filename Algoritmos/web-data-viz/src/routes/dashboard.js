var express = require("express");
var router = express.Router();

var sessao = require("../sessao");
var dashboardController = require("../controllers/dashboardController");
router.get("/:idSupermercado", sessao.verificar, function (req, res) {
    dashboardController.buscarDashboard(req, res);
});

module.exports = router;
