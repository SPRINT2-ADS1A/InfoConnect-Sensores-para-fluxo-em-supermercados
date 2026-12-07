var dashboardModel = require("../models/dashboardModel");
var usuarioModel = require("../models/usuarioModel");
var regras = require("./regrasDashboard");

function verificarHistorico(base, sensores, cobertura) {
    if (base.length != 4 || sensores.length == 0) return false;
    for (var i = 0; i < base.length; i++) {
        for (var j = 0; j < sensores.length; j++) {
            var encontrou = false;
            for (var k = 0; k < cobertura.length; k++) {
                var linha = cobertura[k];
                if (linha.idSensor == sensores[j].idSensor && linha.semana === base[i] && Number(linha.horas) >= 96) {
                    encontrou = true;
                    break;
                }
            }
            if (!encontrou) return false;
        }
    }
    return true;
}

function buscarDashboard(req, res) {
    var idSupermercado = Number(req.params.idSupermercado);
    var idUsuario = Number(req.query.idUsuario);
    var semanaAtual = req.query.semana || regras.ultimaSemanaCompleta(new Date());
    if (!idSupermercado || !idUsuario || typeof semanaAtual != "string" || semanaAtual.length != 10 || regras.somarDias(semanaAtual, 0) != semanaAtual || new Date(semanaAtual + "T12:00:00").getDay() != 1) {
        res.status(400).send("Informe o supermercado, usuário e a segunda-feira da semana.");
        return;
    }
    var inicio = regras.somarDias(semanaAtual, -49);
    var fim = regras.somarDias(semanaAtual, 7);
    usuarioModel.buscarAcesso(idUsuario, idSupermercado).then(function (resultado) {
        if (resultado.length == 0) {
            res.status(403).send("Supermercado não vinculado ao usuário.");
        } else {
            buscarDados(idSupermercado, semanaAtual, inicio, fim, resultado[0].administrador, res);
        }
    }).catch(function (erro) {
        console.log(erro);
        res.status(500).send("Erro ao verificar acesso.");
    });
}

function buscarDados(idSupermercado, semanaAtual, inicio, fim, administrador, res) {
    var mercado;
    var setores;
    var semanas;
    var diaHora;
    var linhasSensores;
    var cobertura;

    dashboardModel.buscarMercado(idSupermercado).then(function (resultado) {
        mercado = resultado;
        return dashboardModel.listarSetores(idSupermercado);
    }).then(function (resultado) {
        setores = resultado;
        return dashboardModel.buscarLeituras(idSupermercado, inicio, semanaAtual);
    }).then(function (resultado) {
        var passagensAnteriores = regras.agruparPassagens(resultado);
        semanas = regras.contarPorSemana(passagensAnteriores);
        return dashboardModel.buscarLeituras(idSupermercado, semanaAtual, fim);
    }).then(function (resultado) {
        var passagens = regras.agruparPassagens(resultado);
        semanas = semanas.concat(regras.contarPorSemana(passagens));
        diaHora = regras.contarPorDiaHora(passagens);
        return dashboardModel.buscarSensores(idSupermercado, semanaAtual, fim);
    }).then(function (resultado) {
        linhasSensores = resultado;
        return dashboardModel.buscarCobertura(idSupermercado, inicio, semanaAtual);
    }).then(function (resultado) {
        cobertura = resultado;
        return dashboardModel.buscarOrigem(idSupermercado, semanaAtual, fim);
    }).then(function (origem) {
        if (mercado.length == 0) {
            res.status(404).send("Supermercado não encontrado.");
        } else {
            var dashboard = montarDashboard(mercado[0].nomeFantasia, administrador, semanaAtual, setores, semanas, diaHora, linhasSensores, cobertura, origem[0]);
            res.json(dashboard);
        }
    }).catch(function (erro) {
        console.log(erro);
        res.status(500).send("Erro ao buscar a dashboard.");
    });
}

function montarDashboard(mercado, administrador, semanaAtual, setores, semanas, diaHora, linhasSensores, cobertura, origem) {
    var sensores = regras.avaliarSensores(setores, linhasSensores);
    var base = regras.semanasDaBase(semanaAtual);
    var historicoCompleto = verificarHistorico(base, linhasSensores, cobertura);
    var indicadores = regras.calcularIndicadores(setores, semanas, semanaAtual, sensores, historicoCompleto);
    var horarios = regras.calcularDiaHora(setores, diaHora);
    var loja = indicadores.loja;
    loja.mapa = horarios.mapa;
    loja.picoFimDeSemana = horarios.picoFimDeSemana;
    loja.picoDiaUtil = horarios.picoDiaUtil;
    loja.janelaReposicao = horarios.janelaReposicao;

    for (var i = 0; i < indicadores.setores.length; i++) {
        var setor = indicadores.setores[i];
        var doSetor = horarios.setores[setor.id];
        setor.melhorDia = doSetor.melhorDia;
        setor.picoFimDeSemana = doSetor.picoFimDeSemana;
        setor.picoDiaUtil = doSetor.picoDiaUtil;
    }

    var dashboard = {
        mercado: mercado,
        administrador: administrador,
        historicoCompleto: historicoCompleto,
        origem: origem,
        semana: semanaAtual,
        periodo: regras.textoPeriodo(semanaAtual),
        evento: indicadores.evento,
        semanasGrafico: indicadores.semanasGrafico,
        loja: loja,
        maisGanhou: indicadores.maisGanhou,
        maisPerdeu: indicadores.maisPerdeu,
        ordemGrafico: indicadores.ordemGrafico,
        setores: indicadores.setores
    };
    dashboard.acoes = regras.acoesDaLoja(dashboard);
    for (var i = 0; i < dashboard.setores.length; i++) {
        dashboard.setores[i].acoes = regras.acoesDoSetor(dashboard.setores[i], dashboard.evento);
    }
    return dashboard;
}

module.exports = { buscarDashboard };
