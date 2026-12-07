var crypto = require("crypto");
var sessoes = new Map();
var DURACAO = 8 * 60 * 60 * 1000;

// O navegador guarda somente um identificador aleatório, não a identidade confiável.
function token(req) {
    var cookies = (req.headers.cookie || "").split(";");
    for (var i = 0; i < cookies.length; i++) {
        var cookie = cookies[i].trim();
        if (cookie.indexOf("infoconnect_sessao=") == 0) return cookie.slice("infoconnect_sessao=".length);
    }
    return "";
}
function iniciar(req, res, idUsuario) {
    sessoes.delete(token(req));
    var agora = Date.now();
    sessoes.forEach(function (sessao, chave) {
        if (sessao.expira <= agora) sessoes.delete(chave);
    });
    var chave = crypto.randomBytes(32).toString("hex");
    sessoes.set(chave, { idUsuario: Number(idUsuario), expira: agora + DURACAO });
    res.cookie("infoconnect_sessao", chave, { httpOnly: true, sameSite: "strict", maxAge: DURACAO, path: "/" });
}
function verificar(req, res, next) {
    var chave = token(req);
    var sessao = sessoes.get(chave);
    if (!sessao || sessao.expira <= Date.now()) {
        sessoes.delete(chave);
        return res.status(401).send("Faça login novamente.");
    }
    req.idUsuario = sessao.idUsuario;
    next();
}
function sair(req, res) {
    sessoes.delete(token(req));
    res.clearCookie("infoconnect_sessao", { httpOnly: true, sameSite: "strict", path: "/" });
    res.sendStatus(204);
}
module.exports = { iniciar, verificar, sair };
