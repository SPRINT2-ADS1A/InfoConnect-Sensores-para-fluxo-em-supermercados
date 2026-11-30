function destinoDashboard() {
    var mercado = sessionStorage.FK_SUPERMERCADO;
    var administrador = sessionStorage.ADMINISTRADOR;
    if (!sessionStorage.ID_USUARIO || !sessionStorage.EMAIL_USUARIO ||
        (mercado != "1" && mercado != "2") ||
        (administrador != "0" && administrador != "1")) {
        return "/login.html";
    }
    var pastaPerfil = administrador == "1" ? "dashboardgerente" : "dashboardcliente";
    return "/pastaDashboard/dashboardMercado" + mercado + "/" + pastaPerfil + "/index.html";
}

function validarSessao() {
    var destino = destinoDashboard();
    if (window.location.pathname != destino) {
        window.location.replace(destino);
        return false;
    }
    return true;
}

function limparSessao() {
    sessionStorage.clear();
    window.location.replace("/login.html");
}
