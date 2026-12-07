var express = require("express");
var router = express.Router();

var sessao = require("../sessao");
var usuarioController = require("../controllers/usuarioController");

router.post("/cadastrar", function (req, res) {
    usuarioController.cadastrar(req, res);
});

router.post("/autenticar", function (req, res) {
    usuarioController.autenticar(req, res);
});
router.post("/sair", sessao.sair);
router.get("/:idUsuario/lojas", sessao.verificar, function (req, res) {
    usuarioController.listarLojas(req, res);
});
router.get("/funcionarios", sessao.verificar, function (req, res) {
    usuarioController.listar(req, res);
});
router.post("/funcionarios", sessao.verificar, function (req, res) {
    usuarioController.criar(req, res);
});
router.put("/funcionarios/:id", sessao.verificar, function (req, res) {
    usuarioController.editar(req, res);
});
router.delete("/funcionarios/:id", sessao.verificar, function (req, res) {
    usuarioController.excluir(req, res);
});

module.exports = router;
