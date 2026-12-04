// src/models/usuarioModel.js
// A controller recebe req e res. O model executa o SQL e devolve o resultado.
//
// Modelagem com a tabela ACESSO (usuário N:N supermercado):
// - As lojas de cada usuário ficam na tabela acesso.
// - Gerente de uma loja = usuário com o mesmo e-mail do gestor dessa loja.

var database = require("../database/config");

// Trecho de SQL que diz se o usuário é o gerente da loja (1) ou não (0).
var EH_GERENTE = "(gestor.email IS NOT NULL AND gestor.email = usuario.email)";

// Devolve o usuário com a lista de lojas que ele pode acessar, ou null.
function autenticar(email, senha) {
    var instrucaoSql = `
        SELECT
            usuario.idUsuario AS id,
            usuario.nome,
            usuario.email,
            supermercado.idSupermercado,
            supermercado.nomeFantasia AS mercado,
            ${EH_GERENTE} AS administrador
        FROM usuario
        JOIN acesso
            ON acesso.fkUsuario = usuario.idUsuario
        JOIN supermercado
            ON supermercado.idSupermercado = acesso.fkSupermercado
        LEFT JOIN gestor
            ON gestor.idGestor = supermercado.fkGestor
        WHERE usuario.email = ? AND usuario.senha = ?
        ORDER BY supermercado.idSupermercado;
    `;

    return database.executar(instrucaoSql, [email, senha])
        .then(function (linhas) {
            if (linhas.length == 0) {
                return null;
            }

            // Uma linha por loja: junta tudo em um usuário só
            return {
                id: linhas[0].id,
                nome: linhas[0].nome,
                email: linhas[0].email,
                lojas: linhas.map(function (linha) {
                    return {
                        fkSupermercado: linha.idSupermercado,
                        mercado: linha.mercado,
                        administrador: Number(linha.administrador)
                    };
                })
            };
        });
}

// Lojas que o usuário acessa (tabela acesso), dizendo em quais ele é o gestor.
// Alimenta o botão "Mudar mercado" da dashboard.
function listarLojas(idUsuario) {
    var instrucaoSql = `
        SELECT
            supermercado.idSupermercado AS fkSupermercado,
            supermercado.nomeFantasia AS mercado,
            ${EH_GERENTE} AS administrador
        FROM usuario
        JOIN acesso
            ON acesso.fkUsuario = usuario.idUsuario
        JOIN supermercado
            ON supermercado.idSupermercado = acesso.fkSupermercado
        LEFT JOIN gestor
            ON gestor.idGestor = supermercado.fkGestor
        WHERE usuario.idUsuario = ?
        ORDER BY supermercado.nomeFantasia;
    `;
    return database.executar(instrucaoSql, [idUsuario]).then(function (linhas) {
        return linhas.map(function (linha) {
            return {
                fkSupermercado: linha.fkSupermercado,
                mercado: linha.mercado,
                administrador: Number(linha.administrador)
            };
        });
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

        // O gerente é o usuário com o mesmo e-mail do gestor
        var sqlUsuario = `
            INSERT INTO usuario (nome, email, senha)
            VALUES (?, ?, ?);
        `;

        var sqlAcesso = `
            INSERT INTO acesso (fkUsuario, fkSupermercado)
            VALUES (?, ?);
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
                contaGerente.senha
            ]);
        })
        .then(function (resultadoUsuario) {
            return conexao.execute(sqlAcesso, [resultadoUsuario[0].insertId, idSupermercado]);
        })
        .then(function () {
            return { fkSupermercado: idSupermercado };
        });
    });
}

// Funcionários da loja: quem tem acesso a ela, menos o gerente.
function listar(mercado) {
    var instrucaoSql = `
        SELECT usuario.idUsuario, usuario.nome, usuario.email
        FROM acesso
        JOIN usuario
            ON usuario.idUsuario = acesso.fkUsuario
        JOIN supermercado
            ON supermercado.idSupermercado = acesso.fkSupermercado
        LEFT JOIN gestor
            ON gestor.idGestor = supermercado.fkGestor
        WHERE acesso.fkSupermercado = ?
          AND NOT ${EH_GERENTE}
        ORDER BY usuario.nome;
    `;
    return database.executar(instrucaoSql, [mercado]);
}

// Cria o usuário e já dá acesso à loja.
function criarFuncionario(mercado, conta) {
    return database.executarTransacao(function (conexao) {
        return conexao.execute(
            "INSERT INTO usuario (nome, email, senha) VALUES (?, ?, ?)",
            [conta.nome, conta.email, conta.senha]
        )
        .then(function (resultado) {
            var idUsuario = resultado[0].insertId;
            return conexao.execute(
                "INSERT INTO acesso (fkUsuario, fkSupermercado) VALUES (?, ?)",
                [idUsuario, mercado]
            ).then(function () {
                return { insertId: idUsuario };
            });
        });
    });
}

// Só edita quem é funcionário desta loja (não o gerente).
function editar(id, mercado, nome, email) {
    var instrucaoSql = `
        UPDATE usuario
        JOIN acesso
            ON acesso.fkUsuario = usuario.idUsuario
        JOIN supermercado
            ON supermercado.idSupermercado = acesso.fkSupermercado
        LEFT JOIN gestor
            ON gestor.idGestor = supermercado.fkGestor
        SET usuario.nome = ?, usuario.email = ?
        WHERE usuario.idUsuario = ?
          AND acesso.fkSupermercado = ?
          AND NOT ${EH_GERENTE};
    `;
    return database.executar(instrucaoSql, [nome, email, id, mercado]);
}

// Tira o acesso do funcionário a esta loja.
// Se ele não tiver acesso a mais nenhuma loja, apaga o usuário também.
function excluir(id, mercado) {
    return database.executarTransacao(function (conexao) {
        var sqlTirarAcesso = `
            DELETE acesso
            FROM acesso
            JOIN usuario
                ON usuario.idUsuario = acesso.fkUsuario
            JOIN supermercado
                ON supermercado.idSupermercado = acesso.fkSupermercado
            LEFT JOIN gestor
                ON gestor.idGestor = supermercado.fkGestor
            WHERE acesso.fkUsuario = ?
              AND acesso.fkSupermercado = ?
              AND NOT ${EH_GERENTE};
        `;

        var sqlApagarSemLoja = `
            DELETE FROM usuario
            WHERE idUsuario = ?
              AND NOT EXISTS (SELECT 1 FROM acesso WHERE acesso.fkUsuario = usuario.idUsuario);
        `;

        var resultadoAcesso;
        return conexao.execute(sqlTirarAcesso, [id, mercado])
            .then(function (resultado) {
                resultadoAcesso = resultado[0];
                if (!resultadoAcesso.affectedRows) {
                    return null;
                }
                return conexao.execute(sqlApagarSemLoja, [id]);
            })
            .then(function () {
                return resultadoAcesso;
            });
    });
}

module.exports = { autenticar, listarLojas, cadastrar, listar, criarFuncionario, editar, excluir };
