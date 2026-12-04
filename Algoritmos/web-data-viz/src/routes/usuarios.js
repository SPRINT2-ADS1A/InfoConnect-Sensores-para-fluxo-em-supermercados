var express = require("express");
var router = express.Router();

var usuarioController = require("../controllers/usuarioController");

router.post("/cadastrar", function (req, res) {
    usuarioController.cadastrar(req, res);
});

router.post("/autenticar", usuarioController.autenticar);
router.get("/:idUsuario/lojas", usuarioController.listarLojas);
router.get("/funcionarios", usuarioController.listar);
router.post("/funcionarios", usuarioController.criar);
router.put("/funcionarios/:id", usuarioController.editar);
router.delete("/funcionarios/:id", usuarioController.excluir);

module.exports = router;
