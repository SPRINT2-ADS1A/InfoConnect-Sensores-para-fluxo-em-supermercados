function mercadoDaSessao() {
    var mercado = sessionStorage.FK_SUPERMERCADO;
    if (!mercado || !sessionStorage.ID_USUARIO) {
        window.location.replace("/login.html");
    }
    return mercado;
}
function semanaDaUrl() {
    return new URLSearchParams(window.location.search).get("semana") || "";
}
function linkDashboard(pagina, idSetor) {
    var parametros = new URLSearchParams();
    if (idSetor) {
        parametros.set("id", idSetor);
    }
    if (semanaDaUrl()) {
        parametros.set("semana", semanaDaUrl());
    }
    var texto = parametros.toString();
    return pagina + (texto ? "?" + texto : "");
}
var INTERVALO_AO_VIVO = 5000;
function segundaDestaSemana() {
    var hoje = new Date();
    var diasDesdeSegunda = (hoje.getDay() + 6) % 7;
    var segunda = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - diasDesdeSegunda);
    var mes = String(segunda.getMonth() + 1).padStart(2, "0");
    var dia = String(segunda.getDate()).padStart(2, "0");
    return segunda.getFullYear() + "-" + mes + "-" + dia;
}
function dataTexto(data) {
    var mes = String(data.getMonth() + 1).padStart(2, "0");
    var dia = String(data.getDate()).padStart(2, "0");
    return data.getFullYear() + "-" + mes + "-" + dia;
}
function segundaDaSemana(texto) {
    var partes = texto.split("-");
    var data = new Date(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2]));
    data.setDate(data.getDate() - (data.getDay() + 6) % 7);
    return dataTexto(data);
}
function semanaMostrada() {
    return semanaDaUrl() || segundaDestaSemana();
}
var temporizadorDashboard;
var versaoDashboard = 0;
var dashboardCarregada = false;
var plotarDashboard;

function obterDadosDashboard(plotar) {
    plotarDashboard = plotar;
    atualizarDashboard();
}

function atualizarDashboard() {
    clearTimeout(temporizadorDashboard);
    versaoDashboard++;
    var versao = versaoDashboard;

    buscarDashboardUmaVez().then(function (dados) {
        if (versao != versaoDashboard) return;
        plotarDashboard(dados);
        montarTopo(dados);
        dashboardCarregada = true;
        agendarAtualizacao();
    }).catch(function (erro) {
        if (versao != versaoDashboard) return;
        if (!dashboardCarregada) {
            mostrarErro(erro);
        } else {
            console.warn("Falha ao atualizar a dashboard:", erro.message);
            agendarAtualizacao();
        }
    });
}

function agendarAtualizacao() {
    temporizadorDashboard = setTimeout(atualizarDashboard, INTERVALO_AO_VIVO);
}

function montarTopo(dados) {
    var periodo = document.getElementById("periodo");
    if (!periodo) {
        return;
    }

    var topo = document.getElementById("controles_topo");
    if (!topo) {
        topo = criarTopo();
        periodo.style.display = "none";
        periodo.parentNode.insertBefore(topo, periodo.nextSibling);
    }

    document.getElementById("nome_mercado").textContent = dados.mercado;
    sessionStorage.ADMINISTRADOR = dados.administrador;
    var equipe = document.getElementById("link_equipe");
    equipe.hidden = Number(dados.administrador) !== 1;
    equipe.href = linkDashboard("equipe.html");
    var trocar = document.getElementById("link_trocar");
    trocar.href = "../selecionar-loja.html" + (semanaDaUrl() ? "?semana=" + encodeURIComponent(semanaDaUrl()) : "");
    var aviso = document.getElementById("aviso_dados");
    if (aviso) {
        var textos = [];
        if (!dados.loja.dadosCompletos) textos.push("Semana incompleta: os totais mostram apenas as leituras disponíveis; sem avaliação comparativa.");
        if (!dados.historicoCompleto) textos.push("Histórico insuficiente para comparar quatro semanas.");
        if (dados.origem && Number(dados.origem.simuladas) > 0) textos.push("Dados demonstrativos: " + milhar(dados.origem.simuladas) + " leituras simuladas e " + milhar(dados.origem.reais) + " leituras físicas nesta semana.");
        aviso.textContent = textos.join(" ");
        aviso.hidden = !textos.length;
    }
    document.getElementById("texto_semana").textContent = dados.periodo;

    var hora = new Date().toLocaleTimeString("pt-BR");
    var aoVivo = semanaMostrada() == segundaDestaSemana();
    var status = document.getElementById("status_atualizacao");
    status.innerHTML = (aoVivo ? '<i class="bolinha-ao-vivo"></i>ao vivo · ' : "") + "atualizado às " + hora;
}

function criarTopo() {
    var topo = document.createElement("div");
    topo.className = "controles-topo";
    topo.id = "controles_topo";
    topo.innerHTML =
        '<span class="loja-atual"><i class="fa-solid fa-store" aria-hidden="true"></i><span id="nome_mercado"></span></span>' +
        '<a class="botao-topo" id="link_trocar" href="../selecionar-loja.html" hidden><i class="fa-solid fa-repeat" aria-hidden="true"></i> Trocar loja</a>' +
        '<div class="controle-menu">' +
        '    <button type="button" class="botao-topo" id="botao_semana" title="Escolher a semana">' +
        '        <i class="fa-regular fa-calendar"></i><span id="texto_semana"></span><i class="fa-solid fa-chevron-down seta"></i>' +
        '    </button>' +
        '    <input type="date" class="data-escondida" id="data_semana" tabindex="-1" aria-label="Escolha um dia da semana">' +
        '</div>' +
        '<a class="botao-topo botao-equipe" id="link_equipe" href="equipe.html" hidden><i class="fa-solid fa-users" aria-hidden="true"></i> Gerenciar equipe</a>' +
        '<span class="status-atualizacao" id="status_atualizacao"></span>';
    fetch("/usuarios/" + encodeURIComponent(sessionStorage.ID_USUARIO) + "/lojas")
        .then(function(resposta) { if (!resposta.ok) throw new Error("Falha ao consultar lojas"); return resposta.json(); })
        .then(function(lojas) { topo.querySelector("#link_trocar").hidden = lojas.length <= 1; })
        .catch(function(erro) { console.warn(erro.message); });
    var botaoSemana = topo.querySelector("#botao_semana");
    var campoData = topo.querySelector("#data_semana");
    campoData.max = dataTexto(new Date());
    botaoSemana.onclick = function () {
        campoData.value = semanaMostrada();
        if (campoData.showPicker) {
            campoData.showPicker();
        } else {
            campoData.focus();
            campoData.click();
        }
    };
    campoData.onchange = function () {
        if (campoData.value) {
            escolherSemana(segundaDaSemana(campoData.value));
        }
    };

    return topo;
}
function escolherSemana(segunda) {
    var parametros = new URLSearchParams(window.location.search);
    if (segunda == segundaDestaSemana()) {
        parametros.delete("semana");
    } else {
        parametros.set("semana", segunda);
    }
    var texto = parametros.toString();
    history.replaceState(null, "", window.location.pathname + (texto ? "?" + texto : ""));

    document.getElementById("texto_semana").textContent = "Carregando...";
    atualizarDashboard();
}
function novoGrafico(idCanvas, configuracao) {
    var canvas = document.getElementById(idCanvas);
    var antigo = Chart.getChart(canvas);
    if (antigo) {
        antigo.destroy();
        configuracao.options = configuracao.options || {};
        configuracao.options.animation = false;
    }
    return new Chart(canvas, configuracao);
}
function buscarDashboardUmaVez() {
    var url = "/dashboard/" + mercadoDaSessao() + "?semana=" + semanaMostrada() + "&idUsuario=" + sessionStorage.ID_USUARIO;

    return fetch(url).then(function (resposta) {
        if (resposta.status === 401) { sessionStorage.clear(); window.location.replace("/login.html"); }
        if (!resposta.ok) {
            return resposta.text().then(function (mensagem) {
                throw new Error(mensagem);
            });
        }
        return resposta.json();
    });
}
function mostrarErro(erro) {
    document.getElementById("conteudo").innerHTML =
        '<div class="cartao"><h2>Não foi possível carregar a dashboard</h2>' +
        '<p class="sub">' + escapar(erro.message) + '</p></div>';
}
function escapar(texto) {
    var div = document.createElement("div");
    div.textContent = texto;
    return div.innerHTML;
}
function milhar(numero) {
    return Number(numero).toLocaleString("pt-BR");
}
function faixa(resultado, sufixo) {
    if (resultado.min == resultado.max) {
        return resultado.min + sufixo;
    }
    return resultado.min + sufixo + " a " + resultado.max + sufixo;
}
function mudanca(resultado) {
    if (resultado.atual > resultado.antes) {
        return "subiu de " + resultado.antes + "% para " + resultado.atual + "%";
    }
    if (resultado.atual < resultado.antes) {
        return "caiu de " + resultado.antes + "% para " + resultado.atual + "%";
    }
    return "estável em " + resultado.atual + "%";
}
function textoOscila(resultado) {
    return resultado.oscila ? " · dentro da oscilação normal" : "";
}
function selo(veredito) {
    if (veredito == "bom") {
        return '<span class="selo bom"><i class="fa-solid fa-arrow-up"></i> Bom</span>';
    }
    if (veredito == "ruim") {
        return '<span class="selo ruim"><i class="fa-solid fa-arrow-down"></i> Ruim</span>';
    }
    if (veredito == "normal") {
        return '<span class="selo normal"><i class="fa-solid fa-equals"></i> Normal</span>';
    }
    return '<span class="selo normal"><i class="fa-solid fa-minus"></i> Sem nota</span>';
}
function kpi(titulo, numero, veredito, texto) {
    return '<div class="cartao kpi">' +
        '<h3>' + titulo + '</h3>' +
        '<div class="valor"><span class="numero">' + numero + '</span>' + selo(veredito) + '</div>' +
        '<p>' + texto + '</p>' +
        '</div>';
}
function montarMenu(dados, idAtual) {
    var html = '<span>Setores:</span>' +
        '<a href="' + linkDashboard("index.html") + '"' + (idAtual ? '' : ' class="ativo" aria-current="page"') + '>' +
        '<i class="fa-solid fa-store"></i> Visão geral</a>';

    dados.setores.forEach(function (setor) {
        var ponto = "";
        if (setor.fatiaParadas.veredito == "bom") {
            ponto = '<i class="ponto verde" title="Ganhou fatia"></i>';
        } else if (setor.fatiaParadas.veredito == "ruim") {
            ponto = '<i class="ponto vermelho" title="Perdeu fatia"></i>';
        }
        html += '<a href="' + linkDashboard("setor.html", setor.id) + '"' + (setor.id == idAtual ? ' class="ativo" aria-current="page"' : '') + '>' +
            escapar(setor.nome) + ponto + '</a>';
    });

    document.getElementById("menu_setores").innerHTML = html;
}
function montarAcoes(acoes) {
    document.getElementById("lista_acoes").innerHTML = acoes.map(function (acao) {
        var link = acao.idSetor ? ' <a href="' + linkDashboard("setor.html", acao.idSetor) + '">Ver setor</a>' : '';
        return '<div class="acao">' +
            '<span class="selo ' + acao.tipo + '"><i class="fa-solid ' + acao.icone + '"></i> ' + acao.etiqueta + '</span>' +
            '<span><b>' + escapar(acao.titulo) + ':</b> ' + escapar(acao.texto) + link + '</span>' +
            '</div>';
    }).join("");
}
function desenharBarras(dados, idAtual) {
    var setores = [];
    var valores = [];
    var nomes = [];
    var cores = [];
    for (var i = 0; i < dados.ordemGrafico.length; i++) {
        var setor = dados.setores.find(function (item) { return item.id == dados.ordemGrafico[i]; });
        setores.push(setor);
        valores.push(setor.fatiaParadas.atual);
        nomes.push(setor.nome);
        cores.push(idAtual && setor.id != idAtual ? setor.cor + "55" : setor.cor);
    }
    var maiorValor = Math.max.apply(null, valores.concat([0]));

    novoGrafico("grafico_setores", {
        type: "bar",
        plugins: [ChartDataLabels],
        data: {
            labels: nomes,
            datasets: [{
                data: valores,
                backgroundColor: cores,
                borderRadius: 4,
                barThickness: 18
            }]
        },
        options: {
            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { right: 165 } },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function (contexto) {
                            return contexto.raw + "% das paradas da loja · " + setores[contexto.dataIndex].situacao;
                        }
                    }
                },
                datalabels: {
                    anchor: "end",
                    align: "right",
                    clip: false,
                    font: { weight: "bold" },
                    color: function (contexto) {
                        var veredito = setores[contexto.dataIndex].fatiaParadas.veredito;
                        if (veredito == "bom") { return "#006300"; }
                        if (veredito == "ruim") { return "#A32424"; }
                        return "#52514E";
                    },
                    formatter: function (valor, contexto) {
                        return valor + "%   " + setores[contexto.dataIndex].situacao;
                    }
                }
            },
            scales: {
                x: {
                    min: 0,
                    max: Math.ceil((maiorValor + 5) / 5) * 5,
                    ticks: { callback: function (valor) { return valor + "%"; } }
                },
                y: {
                    grid: { display: false },
                    ticks: {
                        color: "#0B0B0B",
                        font: function (contexto) {
                            var negrito = idAtual && setores[contexto.index] && setores[contexto.index].id == idAtual;
                            return { size: 14, weight: negrito ? "bold" : "normal" };
                        }
                    }
                }
            },
            onClick: function (evento, elementos) {
                if (elementos.length > 0) {
                    window.location.href = linkDashboard("setor.html", setores[elementos[0].index].id);
                }
            },
            onHover: function (evento, elementos) {
                evento.native.target.style.cursor = elementos.length > 0 ? "pointer" : "default";
            }
        }
    });
}
function desenharMapa(mapa) {
    var dias = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
    var horas = ["8h", "9h", "10h", "11h", "12h", "13h", "14h", "15h", "16h", "17h", "18h", "19h", "20h", "21h"];
    var tons = ["#CDE2FB", "#9EC5F4", "#6DA7EC", "#3987E5", "#256ABF", "#184F95", "#0D366B"];
    var quadrados = [];
    var maior = 0;
    var picoFimDeSemana = 0;
    var picoDiaUtil = 0;
    for (var d = 0; d < 7; d++) {
        for (var h = 0; h < 14; h++) {
            var valor = mapa[d][h];
            quadrados.push({ x: horas[h], y: dias[d], v: valor });
            maior = Math.max(maior, valor);
            if (d >= 5) {
                picoFimDeSemana = Math.max(picoFimDeSemana, valor);
            } else {
                picoDiaUtil = Math.max(picoDiaUtil, valor);
            }
        }
    }

    novoGrafico("grafico_mapa", {
        type: "matrix",
        plugins: [ChartDataLabels],
        data: {
            datasets: [{
                data: quadrados,
                borderWidth: 0,
                backgroundColor: function (contexto) {
                    var valor = contexto.dataset.data[contexto.dataIndex].v;
                    var nivel = maior > 0 ? Math.min(6, Math.floor(valor / maior * 7)) : 0;
                    return tons[nivel];
                },
                width: function (contexto) {
                    var area = contexto.chart.chartArea;
                    return area ? area.width / 14 - 3 : 0;
                },
                height: function (contexto) {
                    var area = contexto.chart.chartArea;
                    return area ? area.height / 7 - 3 : 0;
                }
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        title: function () { return ""; },
                        label: function (contexto) {
                            var ponto = contexto.dataset.data[contexto.dataIndex];
                            return ponto.y + " às " + ponto.x + ": " + ponto.v + " passagens";
                        }
                    }
                },
                datalabels: {
                    color: "white",
                    font: { weight: "bold" },
                    display: function (contexto) {
                        var ponto = contexto.dataset.data[contexto.dataIndex];
                        if (ponto.v == 0) {
                            return false;
                        }
                        var fimDeSemana = ponto.y == "Sáb" || ponto.y == "Dom";
                        return (fimDeSemana && ponto.v == picoFimDeSemana) || (!fimDeSemana && ponto.v == picoDiaUtil);
                    },
                    formatter: function (ponto) { return ponto.v; }
                }
            },
            scales: {
                x: { type: "category", labels: horas, offset: true, position: "top", grid: { display: false } },
                y: { type: "category", labels: dias, offset: true, reverse: false, grid: { display: false } }
            }
        }
    });
}
function desenharLinha(setor, semanasGrafico, historicoCompleto) {
    var fatia = setor.fatiaParadas;
    var serie = fatia.serie;
    var rotulos = [];
    var faixaMinima = [];
    var faixaMaxima = [];
    var coresPontos = [];
    for (var i = 0; i < semanasGrafico.length; i++) {
        var semana = semanasGrafico[i];
        rotulos.push(semana.slice(8, 10) + "/" + semana.slice(5, 7));
        faixaMinima.push(historicoCompleto ? fatia.min : null);
        faixaMaxima.push(historicoCompleto ? fatia.max : null);
        coresPontos.push(i == serie.length - 1 ? setor.cor : "#2A78D6");
    }
    var todos = serie.concat([fatia.min, fatia.max]);
    var minimoY = Math.max(0, Math.floor((Math.min.apply(null, todos) - 3) / 5) * 5);
    var maximoY = Math.ceil((Math.max.apply(null, todos) + 3) / 5) * 5;

    novoGrafico("grafico_linha", {
        type: "line",
        plugins: [ChartDataLabels],
        data: {
            labels: rotulos,
            datasets: [
                {
                    data: faixaMinima,
                    borderWidth: 0,
                    pointRadius: 0,
                    order: 2
                },
                {
                    data: faixaMaxima,
                    borderWidth: 0,
                    pointRadius: 0,
                    fill: "-1",
                    backgroundColor: "#E4E2DA",
                    order: 2
                },
                {
                    label: setor.nome,
                    data: serie,
                    borderColor: "#2A78D6",
                    borderWidth: 2,
                    order: 1,
                    pointRadius: 6,
                    pointBorderColor: "white",
                    pointBorderWidth: 2,
                    pointBackgroundColor: coresPontos
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    filter: function (item) { return item.datasetIndex == 2; },
                    callbacks: {
                        label: function (contexto) { return contexto.raw + "% das paradas da loja"; }
                    }
                },
                datalabels: {
                    display: function (contexto) {
                        return contexto.datasetIndex == 2 && contexto.dataIndex == serie.length - 1;
                    },
                    align: "bottom",
                    offset: 8,
                    color: "#0B0B0B",
                    font: { size: 14, weight: "bold" },
                    formatter: function (valor) { return valor + "%"; }
                }
            },
            scales: {
                y: {
                    min: minimoY,
                    max: maximoY,
                    ticks: { stepSize: 5, callback: function (valor) { return valor + "%"; } }
                },
                x: {
                    title: { display: true, text: "Semana iniciada em" }
                }
            }
        }
    });
}
