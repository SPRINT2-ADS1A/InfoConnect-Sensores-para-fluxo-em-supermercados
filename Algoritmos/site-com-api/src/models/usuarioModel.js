// src/models/usuarioModel.js
// A controller recebe req e res. O model executa o SQL e devolve o resultado.

var database = require("../database/config");

function autenticar(email, senha) {
    var instrucaoSql = `
        SELECT
            usuario.idUsuario AS id,
            usuario.nome,
            usuario.email,
            usuario.cargo,
            usuario.administrador,
            usuario.fkSupermercado,
            supermercado.nomeFantasia AS mercado
        FROM usuario
        JOIN supermercado
            ON usuario.fkSupermercado = supermercado.idSupermercado
        WHERE usuario.email = ? AND usuario.senha = ?;
    `;

    return database.executar(instrucaoSql, [email, senha])
        .then(function (resultadoAutenticar) {
            if (resultadoAutenticar.length == 1) {
                return resultadoAutenticar[0];
            }

            return null;
        });
}

function cadastrar(dadosCadastro, contaGerente) {
    // Se algum INSERT falhar, a transação desfaz os anteriores.
    return database.executarTransacao(function (conexao) {
        var idGestor;
        var idSupermercado;

        var sqlGestor = `
            INSERT INTO gestor (nome, cpf, email, telefoneContato)
            VALUES (?, ?, ?, ?);
        `;

        var sqlEndereco = `
            INSERT INTO endereco (uf, cidade, logradouro, numero, cep)
            VALUES (?, ?, ?, ?, ?);
        `;

        var sqlSupermercado = `
            INSERT INTO supermercado (idSupermercado, nomeFantasia, cnpj, fkGestor, fkEndereco)
            VALUES (?, ?, ?, ?, ?);
        `;

        var sqlUsuario = `
            INSERT INTO usuario (nome, email, senha, cargo, administrador, fkSupermercado)
            VALUES (?, ?, ?, 'Gerente', 1, ?);
        `;

        return conexao.execute(sqlGestor, [
            contaGerente.nome,
            dadosCadastro.cpf,
            contaGerente.email,
            dadosCadastro.telefone
        ])
        .then(function (resultadoGestor) {
            idGestor = resultadoGestor[0].insertId;

            return conexao.execute(sqlEndereco, [
                dadosCadastro.uf,
                dadosCadastro.cidade,
                dadosCadastro.logradouro,
                dadosCadastro.numero,
                dadosCadastro.cep
            ]);
        })
        .then(function (resultadoEndereco) {
            var idEndereco = resultadoEndereco[0].insertId;

            var valores = [dadosCadastro.nomeFantasia, dadosCadastro.cnpj, idGestor, idEndereco];
            return conexao.execute(sqlSupermercado, [1, ...valores]).catch(function (erro) {
                if (erro.code != "ER_DUP_ENTRY" || !/PRIMARY/i.test(erro.sqlMessage)) throw erro;
                return conexao.execute(sqlSupermercado, [2, ...valores]).catch(function (segundoErro) {
                    if (segundoErro.code == "ER_DUP_ENTRY" && /PRIMARY/i.test(segundoErro.sqlMessage)) {
                        var limite = new Error("Os dois supermercados já estão cadastrados.");
                        limite.status = 409;
                        throw limite;
                    }
                    throw segundoErro;
                });
            });
        })
        .then(function (resultadoSupermercado) {
            idSupermercado = resultadoSupermercado[0].insertId;

            return conexao.execute(sqlUsuario, [
                contaGerente.nome,
                contaGerente.email,
                contaGerente.senha,
                idSupermercado
            ]);
        })
        .then(function () {
            return { fkSupermercado: idSupermercado };
        });
    });
}

function listar(mercado) {
    return database.executar("SELECT idUsuario, nome, email FROM usuario WHERE fkSupermercado = ? AND administrador = 0 ORDER BY nome", [mercado]);
}

function criarFuncionario(mercado, conta) {
    return database.executar("INSERT INTO usuario (nome, email, senha, cargo, administrador, fkSupermercado) VALUES (?, ?, ?, 'Funcionario', 0, ?)", [conta.nome, conta.email, conta.senha, mercado]);
}

function editar(id, mercado, nome, email) {
    return database.executar("UPDATE usuario SET nome = ?, email = ? WHERE idUsuario = ? AND fkSupermercado = ? AND administrador = 0", [nome, email, id, mercado]);
}

function excluir(id, mercado) {
    return database.executar("DELETE FROM usuario WHERE idUsuario = ? AND fkSupermercado = ? AND administrador = 0", [id, mercado]);
}

module.exports = { autenticar, cadastrar, listar, criarFuncionario, editar, excluir };
