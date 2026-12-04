var usuarioModel = require("../models/usuarioModel");

function autenticar(req, res) {
    var email = req.body.emailServer;
    var senha = req.body.senhaServer;

    if (email == undefined || email == "") {
        res.status(400).send("Informe o e-mail!");
    } else if (senha == undefined || senha == "") {
        res.status(400).send("Informe a senha!");
    } else {
        usuarioModel.autenticar(email, senha)
            .then(function (usuario) {
                if (usuario) {
                    // lojas: todas as lojas que o usuário acessa (tabela acesso).
                    // fkSupermercado, mercado e administrador: a primeira loja, já pronta para a sessão.
                    var primeira = usuario.lojas[0];
                    res.json({
                        id: usuario.id,
                        nome: usuario.nome,
                        email: usuario.email,
                        fkSupermercado: primeira.fkSupermercado,
                        administrador: primeira.administrador,
                        mercado: primeira.mercado,
                        lojas: usuario.lojas
                    });
                } else {
                    res.status(403).send("E-mail ou senha inválidos!");
                }
            })
            .catch(function (erro) {
                console.log("Erro ao realizar o login:", erro.code);
                res.status(500).send("Erro ao realizar o login.");
            });
    }
}

// GET /usuarios/:idUsuario/lojas -> lojas do usuário (botão "Mudar mercado" da dashboard)
function listarLojas(req, res) {
    if (!/^\d+$/.test(req.params.idUsuario)) {
        res.status(400).send("Usuário inválido.");
        return;
    }
    usuarioModel.listarLojas(req.params.idUsuario)
        .then(function (lojas) {
            res.json(lojas);
        })
        .catch(function (erro) {
            console.log("Erro ao listar as lojas:", erro.code);
            res.status(500).send("Erro ao listar as lojas.");
        });
}

function cadastrar(req, res) {
    // Recebe os campos enviados pelo cadastro.html.
    var nomeFantasia = req.body.nomeFantasiaServer;
    var cnpj = req.body.cnpjServer;
    var nome = req.body.nomeServer;
    var cpf = req.body.cpfServer;
    var telefone = req.body.telefoneServer;
    var email = req.body.emailServer;
    var senha = req.body.senhaServer;
    var cep = req.body.cepServer;
    var uf = req.body.ufServer;
    var cidade = req.body.cidadeServer;
    var logradouro = req.body.logradouroServer;
    var numero = req.body.numeroServer;

    if (!nomeFantasia || !cnpj || !nome || !cpf || !telefone || !email ||
        !senha || !cep || !uf || !cidade || !logradouro || !numero) {
        res.status(400).send("Preencha todos os campos!");
    } else if (cnpj.length != 14) {
        res.status(400).send("O CNPJ precisa ter 14 números.");
    } else if (cpf.length != 11) {
        res.status(400).send("O CPF precisa ter 11 números.");
    } else if (telefone.length != 10 && telefone.length != 11) {
        res.status(400).send("Informe o telefone com DDD.");
    } else if (cep.length != 8) {
        res.status(400).send("O CEP precisa ter 8 números.");
    } else if (!/^[A-Z]{2}$/.test(uf)) {
        res.status(400).send("Informe a UF com duas letras, como SP.");
    } else if (senha.length < 8 || senha.length > 72) {
        res.status(400).send("A senha precisa ter entre 8 e 72 caracteres.");
    } else {
        var dadosCadastro = {
            nomeFantasia: nomeFantasia,
            cnpj: cnpj,
            cpf: cpf,
            telefone: telefone,
            cep: cep,
            uf: uf,
            cidade: cidade,
            logradouro: logradouro,
            numero: numero
        };

        var contaGerente = {
            nome: nome,
            email: email,
            senha: senha
        };

        usuarioModel.cadastrar(dadosCadastro, contaGerente)
            .then(function (resultado) {
                res.status(201).json({
                    fkSupermercado: resultado.fkSupermercado
                });
            })
            .catch(function (erro) {
                if (erro.code == "ER_DUP_ENTRY") {
                    res.status(409).send("E-mail ou CNPJ já cadastrado.");
                } else if (erro.status == 409) {
                    res.status(409).send(erro.message);
                } else {
                    console.log("Erro ao realizar o cadastro:", erro.code);
                    res.status(500).send("Erro ao realizar o cadastro.");
                }
            });
    }
}

function texto(valor, maximo) {
    return typeof valor === "string" && valor.trim() && valor.trim().length <= maximo;
}

function validarConta(nome, email) {
    return texto(nome, 100) && texto(email, 150) && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());
}

function validarSenha(senha) {
    return typeof senha === "string" && senha.trim() && senha.length >= 8 && senha.length <= 72;
}

// Qualquer supermercado cadastrado (id inteiro positivo), não só o 1 e o 2
function mercadoValido(id) {
    return typeof id === "string" && /^[1-9]\d*$/.test(id);
}

function listar(req, res, next) {
    if (!mercadoValido(req.query.fkSupermercado)) return res.status(400).send("Supermercado inválido.");
    const id = req.query.fkSupermercado;
    usuarioModel.listar(id).then(function (funcionarios) {
        res.json({ funcionarios: funcionarios });
    }).catch(next);
}

function criar(req, res, next) {
    if (!mercadoValido(req.query.fkSupermercado)) return res.status(400).send("Supermercado inválido.");
    const { nome, email, senha } = req.body;
    if (!validarConta(nome, email) || !validarSenha(senha)) return res.status(400).send("Confira os dados e a senha de 8 a 72 caracteres.");
    usuarioModel.criarFuncionario(req.query.fkSupermercado, { nome: nome.trim(), email: email.trim(), senha })
        .then(function (resultado) { res.status(201).json({ id: resultado.insertId }); }).catch(next);
}

function editar(req, res, next) {
    if (!mercadoValido(req.query.fkSupermercado)) return res.status(400).send("Supermercado inválido.");
    const { nome, email } = req.body;
    if (!/^\d+$/.test(req.params.id) || !validarConta(nome, email)) return res.status(400).send("Confira os dados do funcionário.");
    usuarioModel.editar(req.params.id, req.query.fkSupermercado, nome.trim(), email.trim())
        .then(function (resultado) {
            if (!resultado.affectedRows) return res.status(404).send("Funcionário não encontrado.");
            res.sendStatus(204);
        }).catch(next);
}

function excluir(req, res, next) {
    if (!mercadoValido(req.query.fkSupermercado)) return res.status(400).send("Supermercado inválido.");
    if (!/^\d+$/.test(req.params.id)) return res.status(400).send("Identificador inválido.");
    usuarioModel.excluir(req.params.id, req.query.fkSupermercado)
        .then(function (resultado) {
            if (!resultado.affectedRows) return res.status(404).send("Funcionário não encontrado.");
            res.sendStatus(204);
        }).catch(next);
}

module.exports = { autenticar, listarLojas, cadastrar, listar, criar, editar, excluir };
