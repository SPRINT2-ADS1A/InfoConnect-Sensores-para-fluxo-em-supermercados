function destinoDashboard() {
    if (sessionStorage.ID_USUARIO && sessionStorage.FK_SUPERMERCADO) {
        return "/dashboard-participacao/index.html";
    }
    return "/login.html";
}

function validarSessao() {
    if (!sessionStorage.ID_USUARIO || !sessionStorage.FK_SUPERMERCADO) {
        window.location = "/login.html";
        return false;
    }
    return true;
}

function limparSessao() {
    fetch("/usuarios/sair", { method: "POST" }).then(function (resposta) {
        if (!resposta.ok) throw new Error("Não foi possível sair.");
        sessionStorage.clear();
        window.location = "/login.html";
    }).catch(function () { alert("Não foi possível encerrar a sessão. Tente novamente."); });
}
