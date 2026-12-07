var equipe = document.getElementById("equipe_mercado");
var form = document.getElementById("form_funcionario");
var mensagem = document.getElementById("mensagem_equipe");
var lista = document.getElementById("lista_funcionarios");
var estadoEquipe = document.getElementById("estado_equipe");

function requisicao(url, opcoes) {
    if (sessionStorage.ADMINISTRADOR !== "1" || !sessionStorage.FK_SUPERMERCADO) {
        return Promise.reject(new Error("Entre com uma conta de gerente."));
    }
    return fetch(url + "?fkSupermercado=" + sessionStorage.FK_SUPERMERCADO + "&idUsuario=" + sessionStorage.ID_USUARIO, opcoes)
        .then(function (resposta) {
            if (resposta.status == 401) window.location.replace("/login.html");
            if (resposta.ok) return resposta;
            return resposta.text().then(function (texto) {
                throw new Error(texto);
            });
        });
}

function mostrarMensagem(erro) {
    mensagem.textContent = erro.message;
}

function campo(tipo, valor, rotulo, limite) {
    var input = document.createElement("input");
    input.type = tipo;
    input.value = valor;
    input.required = true;
    input.maxLength = limite;
    input.setAttribute("aria-label", rotulo);
    return input;
}

function linhaFuncionario(conta) {
    var linha = document.createElement("form");
    linha.className = "linha-conta";
    var nome = campo("text", conta.nome, "Nome do funcionário", 100);
    var email = campo("email", conta.email, "E-mail do funcionário", 150);
    var salvar = document.createElement("button");
    salvar.textContent = "Salvar";
    if (Number(conta.quantidadeLojas) > 1) {
        nome.disabled = true;
        email.disabled = true;
        salvar.disabled = true;
        salvar.title = "Conta compartilhada: apenas o vínculo pode ser removido.";
    }
    var excluir = document.createElement("button");
    excluir.type = "button";
    excluir.textContent = "Excluir";
    excluir.className = "excluir";
    excluir.onclick = function () {
        excluirFuncionario(conta.idUsuario, nome.value, linha, excluir);
    };
    linha.onsubmit = function (evento) {
        evento.preventDefault();
        if (Number(conta.quantidadeLojas) <= 1) {
            editarFuncionario(conta.idUsuario, nome.value, email.value, salvar);
        }
    };
    linha.append(nome, email, salvar, excluir);
    return linha;
}

function carregarEquipe() {
    return requisicao("/usuarios/funcionarios").then(function (resposta) {
        return resposta.json();
    }).then(function (dados) {
        lista.innerHTML = "";
        for (var i = 0; i < dados.funcionarios.length; i++) {
            lista.appendChild(linhaFuncionario(dados.funcionarios[i]));
        }
        if (!dados.funcionarios.length) lista.textContent = "Nenhum funcionário cadastrado.";
    });
}

function cadastrarFuncionario() {
    var botao = form.querySelector("button");
    botao.disabled = true;
    requisicao("/usuarios/funcionarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            nome: form.elements.nome.value,
            email: form.elements.email.value,
            senha: form.elements.senha.value
        })
    }).then(function () {
        form.reset();
        mensagem.textContent = "Conta criada. O funcionário já pode entrar com o e-mail e a senha definidos.";
        return carregarEquipe();
    }).catch(mostrarMensagem).finally(function () {
        botao.disabled = false;
    });
}

function editarFuncionario(id, nome, email, botao) {
    botao.disabled = true;
    requisicao("/usuarios/funcionarios/" + id, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: nome, email: email })
    }).then(function () {
        mensagem.textContent = "Dados de " + nome + " atualizados.";
    }).catch(mostrarMensagem).finally(function () {
        botao.disabled = false;
    });
}

function excluirFuncionario(id, nome, linha, botao) {
    if (!window.confirm("Remover o acesso deste supermercado para " + nome + "?")) return;
    botao.disabled = true;
    requisicao("/usuarios/funcionarios/" + id, { method: "DELETE" }).then(function () {
        linha.remove();
        if (!lista.children.length) lista.textContent = "Nenhum funcionário cadastrado.";
        mensagem.textContent = "Acesso removido.";
    }).catch(mostrarMensagem).finally(function () {
        botao.disabled = false;
    });
}

function verificarGerente() {
    fetch("/usuarios/" + encodeURIComponent(sessionStorage.ID_USUARIO) + "/lojas").then(function (resposta) {
        if (resposta.status === 401) {
            sessionStorage.clear();
            location.replace("/login.html");
            return null;
        }
        if (!resposta.ok) throw new Error("Não foi possível verificar seu acesso.");
        return resposta.json();
    }).then(function (lojas) {
        if (!lojas) return;
        var loja = lojas.find(function (item) {
            return String(item.fkSupermercado) === sessionStorage.FK_SUPERMERCADO;
        });
        if (!loja || Number(loja.administrador) !== 1) {
            throw new Error("Esta área é exclusiva do gerente do supermercado.");
        }
        sessionStorage.ADMINISTRADOR = "1";
        document.getElementById("mercado_equipe").textContent = loja.mercado;
        return carregarEquipe().then(function () {
            estadoEquipe.hidden = true;
            equipe.hidden = false;
        });
    }).catch(function (erro) {
        estadoEquipe.textContent = erro.message;
    });
}

var semanaEquipe = new URLSearchParams(location.search).get("semana");
if (semanaEquipe) document.getElementById("voltar_painel").href = "index.html?semana=" + encodeURIComponent(semanaEquipe);
if (validarSessao()) verificarGerente();
form.onsubmit = function (evento) {
    evento.preventDefault();
    cadastrarFuncionario();
};
