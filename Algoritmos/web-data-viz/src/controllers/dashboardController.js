// src/controllers/dashboardController.js
// O controller recebe o pedido (req), confere, chama o model e responde (res).
// As contas ficam em regrasDashboard.js.

var dashboardModel = require("../models/dashboardModel");
var regras = require("./regrasDashboard");

// ---------- Memória das semanas anteriores ----------
// A dashboard ao vivo pede os dados a cada poucos segundos. As 7 semanas anteriores
// (usadas para calcular o normal) são a parte mais pesada e quase nunca mudam,
// então ficam guardadas por alguns minutos. A semana mostrada é sempre lida do banco.
var TEMPO_MEMORIA = 5 * 60 * 1000;   // 5 minutos
var memoriaSemanas = {};             // "1|2026-10-12|2026-11-30" -> { quando, linhas }

function semanasAnteriores(idSupermercado, inicio, fim) {
    var chave = idSupermercado + "|" + inicio + "|" + fim;
    var guardado = memoriaSemanas[chave];
    if (guardado && Date.now() - guardado.quando < TEMPO_MEMORIA) {
        return Promise.resolve(guardado.linhas);
    }
    return dashboardModel.buscarSemanas(idSupermercado, inicio, fim).then(function (linhas) {
        memoriaSemanas[chave] = { quando: Date.now(), linhas: linhas };
        return linhas;
    });
}

// GET /dashboard/:idSupermercado?semana=AAAA-MM-DD
// Sem ?semana, mostra a última semana completa.
function buscarDashboard(req, res) {
    var idSupermercado = Number(req.params.idSupermercado);
    var semanaAtual = req.query.semana || regras.ultimaSemanaCompleta(new Date());

    if (!Number.isInteger(idSupermercado) || idSupermercado < 1) {
        res.status(400).send("Informe um supermercado válido.");
        return;
    }

    // A semana precisa ser uma segunda-feira no formato AAAA-MM-DD
    if (!/^\d{4}-\d{2}-\d{2}$/.test(semanaAtual) || regras.somarDias(semanaAtual, 0) != semanaAtual ||
        new Date(semanaAtual + "T12:00:00").getDay() != 1) {
        res.status(400).send("Informe a semana pela segunda-feira, no formato AAAA-MM-DD.");
        return;
    }

    // Busca 8 semanas: a atual e até 7 antes, para achar 4 semanas comuns mesmo pulando eventos
    var inicio = regras.somarDias(semanaAtual, -49);
    var fim = regras.somarDias(semanaAtual, 7);

    // As consultas rodam ao mesmo tempo; o then só roda quando todas terminam.
    // As semanas anteriores vêm da memória (quase não mudam); só a semana mostrada é lida de novo.
    Promise.all([
        dashboardModel.buscarMercado(idSupermercado),
        dashboardModel.listarSetores(idSupermercado),
        Promise.all([
            semanasAnteriores(idSupermercado, inicio, semanaAtual),
            dashboardModel.buscarSemanas(idSupermercado, semanaAtual, fim)
        ]).then(function (partes) { return partes[0].concat(partes[1]); }),
        dashboardModel.buscarDiaHora(idSupermercado, semanaAtual, fim),   // só a semana atual
        dashboardModel.buscarSensores(idSupermercado, semanaAtual, fim)   // só a semana atual
    ])
        .then(function (resultados) {
            var mercado = resultados[0];
            var setores = resultados[1];
            var semanas = resultados[2];
            var diaHora = resultados[3];
            var sensores = regras.avaliarSensores(setores, resultados[4]);

            if (mercado.length == 0) {
                res.status(404).send("Supermercado não encontrado.");
                return;
            }

            // Setor com sensor falhando fica fora da conta das fatias nesta semana
            var indicadores = regras.calcularIndicadores(setores, semanas, semanaAtual, sensores);
            var horarios = regras.calcularDiaHora(setores, diaHora);

            // Junta o mapa e os horários da loja aos cards da loja
            var loja = indicadores.loja;
            loja.mapa = horarios.mapa;
            loja.picoFimDeSemana = horarios.picoFimDeSemana;
            loja.picoDiaUtil = horarios.picoDiaUtil;
            loja.janelaReposicao = horarios.janelaReposicao;

            // Junta o melhor dia e os picos de cada setor
            indicadores.setores.forEach(function (setor) {
                var doSetor = horarios.setores[setor.id];
                setor.melhorDia = doSetor.melhorDia;
                setor.picoFimDeSemana = doSetor.picoFimDeSemana;
                setor.picoDiaUtil = doSetor.picoDiaUtil;
            });

            var dashboard = {
                mercado: mercado[0].nomeFantasia,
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

            // "O que fazer": as ações saem prontas, a tela só desenha
            dashboard.acoes = regras.acoesDaLoja(dashboard);
            dashboard.setores.forEach(function (setor) {
                setor.acoes = regras.acoesDoSetor(setor, dashboard.evento);
            });

            res.json(dashboard);
        })
        .catch(function (erro) {
            console.log("Erro ao buscar a dashboard:", erro.message);
            res.status(500).send("Erro ao buscar a dashboard.");
        });
}

module.exports = { buscarDashboard };
