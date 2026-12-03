const abaPainel = document.getElementById("aba_painel");
const abaEquipe = document.getElementById("aba_equipe");
const painel = document.getElementById("painel_mercado");
const equipe = document.getElementById("equipe_mercado");
const form = document.getElementById("form_funcionario");
const mensagem = document.getElementById("mensagem_equipe");
const lista = document.getElementById("lista_funcionarios");

async function requisicao(url, opcoes) {
    if (sessionStorage.ADMINISTRADOR !== "1" || !sessionStorage.FK_SUPERMERCADO) {
        throw new Error("Entre com uma conta de gerente.");
    }
    const resposta = await fetch(url + "?fkSupermercado=" + sessionStorage.FK_SUPERMERCADO, opcoes);
    if (resposta.status === 401) window.location.replace("/login.html");
    if (!resposta.ok) throw new Error(await resposta.text());
    return resposta;
}

function campo(tipo, valor, rotulo, limite) {
    const input = document.createElement("input");
    input.type = tipo;
    input.value = valor;
    input.required = true;
    input.maxLength = limite;
    input.setAttribute("aria-label", rotulo);
    return input;
}

function linhaFuncionario(conta) {
    const linha = document.createElement("form");
    linha.className = "linha-conta";
    const nome = campo("text", conta.nome, "Nome do funcionário", 100);
    const email = campo("email", conta.email, "E-mail do funcionário", 150);
    const salvar = document.createElement("button");
    salvar.textContent = "Salvar";
    const excluir = document.createElement("button");
    excluir.type = "button";
    excluir.textContent = "Excluir";
    excluir.className = "excluir";
    excluir.onclick = async () => {
        if (!window.confirm("Excluir a conta de " + nome.value + "?")) return;
        excluir.disabled = true;
        try {
            await requisicao("/usuarios/funcionarios/" + conta.idUsuario, { method: "DELETE" });
            linha.remove();
            if (!lista.children.length) lista.textContent = "Nenhum funcionário cadastrado.";
            mensagem.textContent = "Funcionário excluído.";
        } catch (erro) { mensagem.textContent = erro.message; }
        finally { excluir.disabled = false; }
    };
    linha.append(nome, email, salvar, excluir);
    linha.onsubmit = async evento => {
        evento.preventDefault();
        salvar.disabled = true;
        try {
            await requisicao("/usuarios/funcionarios/" + conta.idUsuario, {
                method: "PUT", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ nome: nome.value, email: email.value })
            });
            mensagem.textContent = "Dados de " + nome.value + " atualizados.";
        } catch (erro) { mensagem.textContent = erro.message; }
        finally { salvar.disabled = false; }
    };
    return linha;
}

async function carregarEquipe() {
    const resposta = await requisicao("/usuarios/funcionarios");
    const dados = await resposta.json();
    lista.replaceChildren();
    dados.funcionarios.forEach(conta => lista.append(linhaFuncionario(conta)));
    if (!dados.funcionarios.length) lista.textContent = "Nenhum funcionário cadastrado.";
}

abaPainel.onclick = () => { equipe.hidden = true; painel.hidden = false; };
abaEquipe.onclick = async () => {
    painel.hidden = true;
    equipe.hidden = false;
    mensagem.textContent = "";
    try { await carregarEquipe(); } catch (erro) { mensagem.textContent = erro.message; }
};
form.onsubmit = async evento => {
    evento.preventDefault();
    const botao = form.querySelector("button");
    botao.disabled = true;
    try {
        await requisicao("/usuarios/funcionarios", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });
        form.reset();
        mensagem.textContent = "Conta criada. O funcionário já pode entrar com o e-mail e a senha definidos.";
        await carregarEquipe();
    } catch (erro) { mensagem.textContent = erro.message; }
    finally { botao.disabled = false; }
};
