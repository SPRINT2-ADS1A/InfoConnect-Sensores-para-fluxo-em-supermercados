var express = require("express");
var router = express.Router();

var usuarioController = require("../controllers/usuarioController");

router.post("/cadastrar", function (req, res) {
    usuarioController.cadastrar(req, res);
});

router.post("/autenticar", function (req, res) {
    usuarioController.autenticar(req, res);
});
router.get("/:idUsuario/lojas", function (req, res) {
    usuarioController.listarLojas(req, res);
});
router.get("/funcionarios", function (req, res) {
    usuarioController.listar(req, res);
});
router.post("/funcionarios", function (req, res) {
    usuarioController.criar(req, res);
});
router.put("/funcionarios/:id", function (req, res) {
    usuarioController.editar(req, res);
});
router.delete("/funcionarios/:id", function (req, res) {
    usuarioController.excluir(req, res);
});

module.exports = router;
