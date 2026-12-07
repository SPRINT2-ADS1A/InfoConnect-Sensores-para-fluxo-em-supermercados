var usuarioModel = require("../models/usuarioModel");
var sessao = require("../sessao");

function autenticar(req, res) {
    var email = req.body.emailServer;
    var senha = req.body.senhaServer;
    if (typeof email != "string" || !email) {
        res.status(400).send("Informe o e-mail!");
    } else if (typeof senha != "string" || !senha) {
        res.status(400).send("Informe a senha!");
    } else {
        usuarioModel.autenticar(email.trim().toLowerCase(), senha).then(function (resultado) {
            if (resultado.length > 0) {
                sessao.iniciar(req, res, resultado[0].id);
                res.json({
                    id: resultado[0].id,
                    nome: resultado[0].nome,
                    email: resultado[0].email,
                    fkSupermercado: resultado[0].fkSupermercado,
                    administrador: resultado[0].administrador,
                    mercado: resultado[0].mercado,
                    lojas: resultado
                });
            } else {
                res.status(403).send("E-mail ou senha inválidos!");
            }
        }).catch(function (erro) {
            console.log(erro);
            res.status(500).send("Erro ao realizar o login.");
        });
    }
}

function listarLojas(req, res) {
    if (!(Number(req.params.idUsuario) > 0)) {
        res.status(400).send("Usuário inválido.");
        return;
    }
    if (Number(req.params.idUsuario) !== req.idUsuario) {
        return res.status(403).send("Você só pode consultar suas próprias lojas.");
    }
    usuarioModel.listarLojas(req.idUsuario)
        .then(function (lojas) {
            res.json(lojas);
        })
        .catch(function (erro) {
            console.log("Erro ao listar as lojas:", erro.code);
            res.status(500).send("Erro ao listar as lojas.");
        });
}

function cadastrar(req, res) {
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

    if (!nomeFantasia || !cnpj || !nome || !cpf || !telefone || !email || !senha || !cep || !uf || !cidade || !logradouro || !numero) {
        res.status(400).send("Preencha todos os campos!");
    } else if (cnpj.length != 14 || isNaN(cnpj)) {
        res.status(400).send("O CNPJ precisa ter 14 números.");
    } else if (cpf.length != 11 || isNaN(cpf)) {
        res.status(400).send("O CPF precisa ter 11 números.");
    } else if (telefone.length < 10 || telefone.length > 11 || isNaN(telefone)) {
        res.status(400).send("Informe o telefone com DDD.");
    } else if (cep.length != 8 || isNaN(cep)) {
        res.status(400).send("O CEP precisa ter 8 números.");
    } else if (uf.length != 2 || !validarConta(nome, email)) {
        res.status(400).send("Confira os campos do cadastro.");
    } else if (!validarSenha(senha)) {
        res.status(400).send("A senha precisa ter de 8 a 72 caracteres, maiúscula, minúscula, número e símbolo.");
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
            email: email.trim().toLowerCase(),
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


function validarConta(nome, email) {
    return typeof nome == "string" && typeof email == "string" && nome.length > 0 && nome.length <= 100 && email.length <= 150 && email.indexOf("@") >= 0 && email.indexOf(".") >= 0;
}

function validarSenha(senha) {
    return typeof senha == "string" && senha.length >= 8 && senha.length <= 72 && /[A-Z]/.test(senha) && /[a-z]/.test(senha) && /[0-9]/.test(senha) && /[^A-Za-z0-9\s]/.test(senha);
}

function listar(req, res) {
    var idUsuario = req.idUsuario;
    var mercado = req.query.fkSupermercado;
    if (typeof mercado != "string" || !Number.isInteger(Number(mercado)) || Number(mercado) < 1) {
        res.status(400).send("Informe o usuário e supermercado.");
        return;
    }
    usuarioModel.buscarAcesso(idUsuario, mercado).then(function (resultado) {
        if (resultado.length == 0 || resultado[0].administrador != 1) {
            res.status(403).send("Acesso exclusivo do gerente.");
        } else {
            return usuarioModel.listar(mercado).then(function (funcionarios) {
                res.json({ funcionarios: funcionarios });
            });
        }
    }).catch(function (erro) { res.status(500).send("Erro ao listar funcionários."); });
}

function criar(req, res) {
    var idUsuario = req.idUsuario;
    var mercado = req.query.fkSupermercado;
    if (typeof mercado != "string" || !Number.isInteger(Number(mercado)) || Number(mercado) < 1) {
        res.status(400).send("Informe o usuário e supermercado.");
        return;
    }
    var nome = req.body.nome;
    var email = req.body.email;
    var senha = req.body.senha;
    if (!validarConta(nome, email) || !validarSenha(senha)) {
        res.status(400).send("Confira os dados e a senha.");
        return;
    }
    usuarioModel.buscarAcesso(idUsuario, mercado).then(function (resultado) {
        if (resultado.length == 0 || resultado[0].administrador != 1) {
            res.status(403).send("Acesso exclusivo do gerente.");
        } else {
            return usuarioModel.criarFuncionario(mercado, {nome: nome, email: email, senha: senha}).then(function (resultado) {
                res.status(201).json({ id: resultado.insertId });
            });
        }
    }).catch(function (erro) {
        if (erro.code == "ER_DUP_ENTRY") res.status(409).send("E-mail já cadastrado.");
        else res.status(500).send("Erro ao cadastrar funcionário.");
    });
}

function editar(req, res) {
    var idUsuario = req.idUsuario;
    var mercado = req.query.fkSupermercado;
    if (typeof mercado != "string" || !Number.isInteger(Number(mercado)) || Number(mercado) < 1) {
        res.status(400).send("Informe o usuário e supermercado.");
        return;
    }
    var id = req.params.id;
    var nome = req.body.nome;
    var email = req.body.email;
    if (!validarConta(nome, email)) {
        res.status(400).send("Confira os dados.");
        return;
    }
    usuarioModel.buscarAcesso(idUsuario, mercado).then(function (resultado) {
        if (resultado.length == 0 || resultado[0].administrador != 1) {
            res.status(403).send("Acesso exclusivo do gerente.");
        } else {
            return usuarioModel.editar(id, mercado, nome, email).then(function (resultado) {
                if (resultado.affectedRows == 0) res.status(404).send("Funcionário não encontrado ou conta compartilhada.");
                else res.sendStatus(204);
            });
        }
    }).catch(function (erro) {
        if (erro.code == "ER_DUP_ENTRY") res.status(409).send("E-mail já cadastrado.");
        else res.status(500).send("Erro ao editar funcionário.");
    });
}

function excluir(req, res) {
    var idUsuario = req.idUsuario;
    var mercado = req.query.fkSupermercado;
    if (typeof mercado != "string" || !Number.isInteger(Number(mercado)) || Number(mercado) < 1) {
        res.status(400).send("Informe o usuário e supermercado.");
        return;
    }
    var id = req.params.id;
    usuarioModel.buscarAcesso(idUsuario, mercado).then(function (resultado) {
        if (resultado.length == 0 || resultado[0].administrador != 1) {
            res.status(403).send("Acesso exclusivo do gerente.");
        } else {
            return usuarioModel.excluir(id, mercado).then(function (resultado) {
                if (!resultado || resultado.affectedRows == 0) res.status(404).send("Funcionário não encontrado.");
                else res.sendStatus(204);
            });
        }
    }).catch(function (erro) { res.status(500).send("Erro ao excluir funcionário."); });
}

module.exports = { autenticar, listarLojas, cadastrar, listar, criar, editar, excluir };
