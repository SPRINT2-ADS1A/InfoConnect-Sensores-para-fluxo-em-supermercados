var database = require("../database/config");
function autenticar(email, senha) {
    var instrucaoSql = `
        SELECT
            usuario.idUsuario AS id,
            usuario.nome,
            usuario.email,
            supermercado.idSupermercado AS fkSupermercado,
            supermercado.nomeFantasia AS mercado,
            acesso.administrador
        FROM usuario
        JOIN acesso
            ON acesso.fkUsuario = usuario.idUsuario
        JOIN supermercado
            ON supermercado.idSupermercado = acesso.fkSupermercado
        
        WHERE usuario.email = ? AND BINARY usuario.senha = ?
        ORDER BY supermercado.idSupermercado;
    `;

    return database.executar(instrucaoSql, [email, senha]);
}
function listarLojas(idUsuario) {
    var instrucaoSql = `
        SELECT
            supermercado.idSupermercado AS fkSupermercado,
            supermercado.nomeFantasia AS mercado,
            acesso.administrador
        FROM usuario
        JOIN acesso
            ON acesso.fkUsuario = usuario.idUsuario
        JOIN supermercado
            ON supermercado.idSupermercado = acesso.fkSupermercado
        
        WHERE usuario.idUsuario = ?
        ORDER BY supermercado.nomeFantasia;
    `;
    return database.executar(instrucaoSql, [idUsuario]);
}

function cadastrar(dadosCadastro, contaGerente) {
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
            INSERT INTO supermercado (nomeFantasia, cnpj, fkGestor, fkEndereco)
            VALUES (?, ?, ?, ?);
        `;
        var sqlUsuario = `
            INSERT INTO usuario (nome, email, senha)
            VALUES (?, ?, ?);
        `;

        var sqlAcesso = `
            INSERT INTO acesso (fkUsuario, fkSupermercado, administrador)
            VALUES (?, ?, 1);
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
            return conexao.execute(sqlSupermercado, valores);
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
function listar(mercado) {
    var instrucaoSql = `
        SELECT usuario.idUsuario, usuario.nome, usuario.email,
               (SELECT COUNT(*) FROM acesso outros WHERE outros.fkUsuario = usuario.idUsuario) AS quantidadeLojas
        FROM acesso
        JOIN usuario
            ON usuario.idUsuario = acesso.fkUsuario
        JOIN supermercado
            ON supermercado.idSupermercado = acesso.fkSupermercado
        
        WHERE acesso.fkSupermercado = ?
          AND acesso.administrador = 0
        ORDER BY usuario.nome;
    `;
    return database.executar(instrucaoSql, [mercado]);
}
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
function editar(id, mercado, nome, email) {
    var instrucaoSql = `
        UPDATE usuario
        JOIN acesso
            ON acesso.fkUsuario = usuario.idUsuario
        JOIN supermercado
            ON supermercado.idSupermercado = acesso.fkSupermercado
        
        SET usuario.nome = ?, usuario.email = ?
        WHERE usuario.idUsuario = ?
          AND acesso.fkSupermercado = ?
          AND acesso.administrador = 0
          AND NOT EXISTS (SELECT 1 FROM acesso outros WHERE outros.fkUsuario = usuario.idUsuario AND outros.fkSupermercado <> acesso.fkSupermercado);
    `;
    return database.executar(instrucaoSql, [nome, email, id, mercado]);
}
function excluir(id, mercado) {
    return database.executarTransacao(function (conexao) {
        var sqlTirarAcesso = `
            DELETE acesso
            FROM acesso
            JOIN usuario
                ON usuario.idUsuario = acesso.fkUsuario
            JOIN supermercado
                ON supermercado.idSupermercado = acesso.fkSupermercado
            
            WHERE acesso.fkUsuario = ?
              AND acesso.fkSupermercado = ?
              AND acesso.administrador = 0;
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

function buscarAcesso(idUsuario, idSupermercado) {
    var instrucaoSql = `
        SELECT administrador FROM acesso
        WHERE fkUsuario = ? AND fkSupermercado = ?;
    `;
    return database.executar(instrucaoSql, [idUsuario, idSupermercado]);
}

module.exports = { buscarAcesso, autenticar, listarLojas, cadastrar, listar, criarFuncionario, editar, excluir };
