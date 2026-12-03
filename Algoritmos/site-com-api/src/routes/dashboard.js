// src/routes/dashboard.js
var express = require("express");
var router = express.Router();

var dashboardController = require("../controllers/dashboardController");

// GET /dashboard/1 -> dados da dashboard do supermercado 1
router.get("/:idSupermercado", function (req, res) {
    dashboardController.buscarDashboard(req, res);
});

module.exports = router;
