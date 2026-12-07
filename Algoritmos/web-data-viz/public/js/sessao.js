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
    sessionStorage.clear();
    window.location = "/login.html";
}
