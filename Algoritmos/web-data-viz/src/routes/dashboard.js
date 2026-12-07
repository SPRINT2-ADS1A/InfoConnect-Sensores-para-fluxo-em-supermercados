var express = require("express");
var router = express.Router();

var dashboardController = require("../controllers/dashboardController");
router.get("/:idSupermercado", function (req, res) {
    dashboardController.buscarDashboard(req, res);
});

module.exports = router;
