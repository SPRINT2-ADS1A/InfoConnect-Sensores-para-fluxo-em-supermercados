// public/js/dashboardParticipacao.js
// Parte comum da visão geral (index.html) e da página de setor (setor.html).
// A API já devolve tudo calculado (fatias, notas, textos); aqui só desenhamos.

// ---------- Buscar os dados ----------

// Supermercado do usuário logado. Sem login, volta para a tela de login.
function mercadoDaSessao() {
    var mercado = sessionStorage.FK_SUPERMERCADO;
    if (!mercado) {
        window.location.replace("/login.html");
    }
    return mercado;
}

// Semana escolhida na URL (?semana=2026-10-19). Vazia = semana em andamento (ao vivo).
function semanaDaUrl() {
    return new URLSearchParams(window.location.search).get("semana") || "";
}

// Monta o link de uma página da dashboard mantendo a semana escolhida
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

// ---------- Ao vivo ----------

// De quanto em quanto tempo a dashboard busca os dados de novo
var INTERVALO_AO_VIVO = 2000;    // 2 segundos (conta a partir do fim da busca anterior)

// Segunda-feira da semana em andamento, "AAAA-MM-DD" no horário local
function segundaDestaSemana() {
    var hoje = new Date();
    var diasDesdeSegunda = (hoje.getDay() + 6) % 7;   // domingo = 6
    var segunda = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - diasDesdeSegunda);
    var mes = String(segunda.getMonth() + 1).padStart(2, "0");
    var dia = String(segunda.getDate()).padStart(2, "0");
    return segunda.getFullYear() + "-" + mes + "-" + dia;
}

// "AAAA-MM-DD" de uma data, no horário local
function dataTexto(data) {
    var mes = String(data.getMonth() + 1).padStart(2, "0");
    var dia = String(data.getDate()).padStart(2, "0");
    return data.getFullYear() + "-" + mes + "-" + dia;
}

// Segunda-feira da semana de uma data "AAAA-MM-DD"
function segundaDaSemana(texto) {
    var partes = texto.split("-");
    var data = new Date(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2]));
    data.setDate(data.getDate() - (data.getDay() + 6) % 7);
    return dataTexto(data);
}

// Semana que a dashboard está mostrando
function semanaMostrada() {
    return semanaDaUrl() || segundaDestaSemana();
}

// Função que busca e redesenha na hora (preenchida pelo buscarDashboard)
var atualizarAgora = function () {};

// Busca a dashboard e redesenha a página sozinha a cada INTERVALO_AO_VIVO.
// As páginas continuam usando buscarDashboard().then(desenhar).catch(mostrarErro):
// o "then" aqui guarda a função que desenha e a chama de novo a cada busca.
function buscarDashboard() {
    return {
        then: function (desenhar) {
            var tratarErro = mostrarErro;
            var jaDesenhou = false;
            var versao = 0;        // muda quando o usuário troca a semana: respostas antigas são descartadas
            var temporizador = null;

            function ciclo() {
                var minhaVersao = ++versao;
                clearTimeout(temporizador);

                buscarDashboardUmaVez()
                    .then(function (dados) {
                        if (minhaVersao != versao) {
                            return;   // chegou depois de uma troca de semana: ignora
                        }
                        desenhar(dados);
                        jaDesenhou = true;
                        montarTopo(dados);
                    })
                    .catch(function (erro) {
                        if (!jaDesenhou) {
                            tratarErro(erro);   // erro na primeira carga: mostra e para
                            return "parar";
                        }
                        // erro numa atualização: mantém a tela e tenta de novo
                        console.warn("Falha ao atualizar a dashboard:", erro.message);
                    })
                    .then(function (resultado) {
                        if (resultado != "parar" && minhaVersao == versao) {
                            temporizador = setTimeout(ciclo, INTERVALO_AO_VIVO);
                        }
                    });
            }

            atualizarAgora = ciclo;
            ciclo();

            return {
                catch: function (funcaoErro) {
                    tratarErro = funcaoErro;
                }
            };
        }
    };
}

// ---------- Topo: botão de mercado e botão de semana ----------
// Fica no lugar do texto "Mercado · período" (o #periodo da página).
// É criado uma vez; a cada atualização só os textos mudam, para não fechar o menu aberto.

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
        '<div class="controle-menu">' +
        '    <button type="button" class="botao-topo" id="botao_mercado" aria-haspopup="true" aria-expanded="false" title="Mudar mercado">' +
        '        <i class="fa-solid fa-store"></i><span id="nome_mercado"></span><i class="fa-solid fa-chevron-down seta"></i>' +
        '    </button>' +
        '    <div class="lista-mercados" id="lista_mercados" hidden></div>' +
        '</div>' +
        '<div class="controle-menu">' +
        '    <button type="button" class="botao-topo" id="botao_semana" title="Escolher a semana">' +
        '        <i class="fa-regular fa-calendar"></i><span id="texto_semana"></span><i class="fa-solid fa-chevron-down seta"></i>' +
        '    </button>' +
        '    <input type="date" class="data-escondida" id="data_semana" tabindex="-1" aria-label="Escolha um dia da semana">' +
        '</div>' +
        '<span class="status-atualizacao" id="status_atualizacao"></span>';

    // Mercado: abre a lista das lojas do gestor
    var botaoMercado = topo.querySelector("#botao_mercado");
    var lista = topo.querySelector("#lista_mercados");
    botaoMercado.onclick = function (evento) {
        evento.stopPropagation();
        if (lista.hidden) {
            abrirListaMercados(lista, botaoMercado);
        } else {
            fecharListaMercados();
        }
    };
    document.addEventListener("click", function (evento) {
        if (!lista.contains(evento.target)) {
            fecharListaMercados();
        }
    });
    document.addEventListener("keydown", function (evento) {
        if (evento.key == "Escape") {
            fecharListaMercados();
        }
    });

    // Semana: abre o calendário; o dia escolhido vira a semana (segunda a domingo) daquele dia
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

// Lista as lojas em que o usuário é gestor e deixa trocar de mercado
function abrirListaMercados(lista, botao) {
    lista.innerHTML = '<p class="lista-aviso">Carregando...</p>';
    lista.hidden = false;
    botao.setAttribute("aria-expanded", "true");

    fetch("/usuarios/" + sessionStorage.ID_USUARIO + "/lojas")
        .then(function (resposta) {
            if (!resposta.ok) {
                throw new Error("Não foi possível carregar os mercados.");
            }
            return resposta.json();
        })
        .then(function (lojas) {
            // Só os mercados de que o usuário é gestor (e o que está aberto agora)
            var doGestor = lojas.filter(function (loja) {
                return loja.administrador == 1 || loja.fkSupermercado == mercadoDaSessao();
            });

            var html = '<p class="lista-titulo">Mudar mercado</p>';
            doGestor.forEach(function (loja) {
                var atual = loja.fkSupermercado == mercadoDaSessao();
                html += '<button type="button" class="item-mercado' + (atual ? ' atual' : '') + '" data-id="' + loja.fkSupermercado + '"' +
                    ' data-nome="' + escapar(loja.mercado).replace(/"/g, '&quot;') + '" data-adm="' + loja.administrador + '">' +
                    '<i class="fa-solid fa-store"></i>' + escapar(loja.mercado) +
                    (atual ? '<i class="fa-solid fa-check marca"></i>' : '') + '</button>';
            });
            if (doGestor.length <= 1) {
                html += '<p class="lista-aviso">Você não é gestor de outros mercados.</p>';
            }
            lista.innerHTML = html;

            lista.querySelectorAll(".item-mercado").forEach(function (item) {
                item.onclick = function () {
                    trocarMercado(item.dataset.id, item.dataset.nome, item.dataset.adm);
                };
            });
        })
        .catch(function (erro) {
            lista.innerHTML = '<p class="lista-aviso">' + escapar(erro.message) + '</p>';
        });
}

function fecharListaMercados() {
    var lista = document.getElementById("lista_mercados");
    if (lista && !lista.hidden) {
        lista.hidden = true;
        document.getElementById("botao_mercado").setAttribute("aria-expanded", "false");
    }
}

// Guarda o novo mercado na sessão e abre a visão geral dele (mantendo a semana)
function trocarMercado(idSupermercado, nome, administrador) {
    fecharListaMercados();
    if (idSupermercado == mercadoDaSessao()) {
        return;
    }
    sessionStorage.FK_SUPERMERCADO = idSupermercado;
    sessionStorage.NOME_SUPERMERCADO = nome;
    sessionStorage.ADMINISTRADOR = administrador;
    // Os setores são de cada mercado: volta para a visão geral
    window.location.href = linkDashboard("index.html");
}

// Troca a semana: atualiza a URL (sem recarregar) e busca os dados na hora
function escolherSemana(segunda) {
    var parametros = new URLSearchParams(window.location.search);
    if (segunda == segundaDestaSemana()) {
        parametros.delete("semana");   // semana atual = ao vivo
    } else {
        parametros.set("semana", segunda);
    }
    var texto = parametros.toString();
    history.replaceState(null, "", window.location.pathname + (texto ? "?" + texto : ""));

    document.getElementById("texto_semana").textContent = "Carregando...";
    atualizarAgora();
}

// Cria um gráfico no canvas, apagando antes o que já estava desenhado nele.
// Depois da primeira carga, desliga a animação para a atualização não piscar.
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

// GET /dashboard/:idSupermercado?semana=... -> JSON com a dashboard inteira
// Sem ?semana na URL, pede a semana em andamento, que recebe as leituras do Arduino.
function buscarDashboardUmaVez() {
    var url = "/dashboard/" + mercadoDaSessao() + "?semana=" + semanaMostrada();

    return fetch(url).then(function (resposta) {
        if (!resposta.ok) {
            // A API responde o motivo em texto (400, 404 ou 500)
            return resposta.text().then(function (mensagem) {
                throw new Error(mensagem);
            });
        }
        return resposta.json();
    });
}

// Mostra o erro no lugar do conteúdo da página
function mostrarErro(erro) {
    document.getElementById("conteudo").innerHTML =
        '<div class="cartao"><h2>Não foi possível carregar a dashboard</h2>' +
        '<p class="sub">' + escapar(erro.message) + '</p></div>';
}

// ---------- Textos ----------

// Evita que um nome vindo do banco seja interpretado como HTML
function escapar(texto) {
    var div = document.createElement("div");
    div.textContent = texto;
    return div.innerHTML;
}

// 7210 -> "7.210"
function milhar(numero) {
    return Number(numero).toLocaleString("pt-BR");
}

// "13% a 14%" ou "17%" (com sufixo "%"); "35 a 37" ou "35" (sem sufixo)
function faixa(resultado, sufixo) {
    if (resultado.min == resultado.max) {
        return resultado.min + sufixo;
    }
    return resultado.min + sufixo + " a " + resultado.max + sufixo;
}

// "subiu de 30% para 33%", "caiu de 13% para 11%" ou "estável em 17%"
function mudanca(resultado) {
    if (resultado.atual > resultado.antes) {
        return "subiu de " + resultado.antes + "% para " + resultado.atual + "%";
    }
    if (resultado.atual < resultado.antes) {
        return "caiu de " + resultado.antes + "% para " + resultado.atual + "%";
    }
    return "estável em " + resultado.atual + "%";
}

// Fora da faixa na tela, mas dentro da margem de 1 ponto
function textoOscila(resultado) {
    return resultado.oscila ? " · dentro da oscilação normal" : "";
}

// Selo do veredito. null = semana sem nota (evento, histórico curto ou sensor falhando)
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

// Um card de KPI
function kpi(titulo, numero, veredito, texto) {
    return '<div class="cartao kpi">' +
        '<h3>' + titulo + '</h3>' +
        '<div class="valor"><span class="numero">' + numero + '</span>' + selo(veredito) + '</div>' +
        '<p>' + texto + '</p>' +
        '</div>';
}

// ---------- Partes da página ----------

// Menu de setores. idAtual = setor desta página (null na visão geral)
function montarMenu(dados, idAtual) {
    var html = '<span>Ver:</span>' +
        '<a href="' + linkDashboard("index.html") + '"' + (idAtual ? '' : ' class="ativo"') + '>' +
        '<i class="fa-solid fa-store"></i> Visão geral</a>';

    dados.setores.forEach(function (setor) {
        var ponto = "";
        if (setor.fatiaParadas.veredito == "bom") {
            ponto = '<i class="ponto verde" title="Ganhou fatia"></i>';
        } else if (setor.fatiaParadas.veredito == "ruim") {
            ponto = '<i class="ponto vermelho" title="Perdeu fatia"></i>';
        }
        html += '<a href="' + linkDashboard("setor.html", setor.id) + '"' + (setor.id == idAtual ? ' class="ativo"' : '') + '>' +
            escapar(setor.nome) + ponto + '</a>';
    });

    document.getElementById("menu_setores").innerHTML = html;
}

// Lista do "O que fazer": as ações já vêm prontas da API
function montarAcoes(acoes) {
    document.getElementById("lista_acoes").innerHTML = acoes.map(function (acao) {
        var link = acao.idSetor ? ' <a href="' + linkDashboard("setor.html", acao.idSetor) + '">Ver setor</a>' : '';
        return '<div class="acao">' +
            '<span class="selo ' + acao.tipo + '"><i class="fa-solid ' + acao.icone + '"></i> ' + acao.etiqueta + '</span>' +
            '<span><b>' + escapar(acao.titulo) + ':</b> ' + escapar(acao.texto) + link + '</span>' +
            '</div>';
    }).join("");
}

// ---------- Gráficos ----------

// Barras deitadas: fatia de cada setor nas paradas da loja.
// idAtual = setor desta página (as outras barras ficam claras); null na visão geral.
function desenharBarras(dados, idAtual) {
    var setores = dados.ordemGrafico.map(function (id) {
        return dados.setores.filter(function (setor) { return setor.id == id; })[0];
    });
    var valores = setores.map(function (setor) { return setor.fatiaParadas.atual; });
    var maiorValor = Math.max.apply(null, valores.concat([0]));

    novoGrafico("grafico_setores", {
        type: "bar",
        plugins: [ChartDataLabels],
        data: {
            labels: setores.map(function (setor) { return setor.nome; }),
            datasets: [{
                data: valores,
                // na página de um setor, as barras dos outros ficam transparentes ("55" no fim da cor)
                backgroundColor: setores.map(function (setor) {
                    return idAtual && setor.id != idAtual ? setor.cor + "55" : setor.cor;
                }),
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
                    max: Math.ceil((maiorValor + 5) / 5) * 5,   // o maior valor mais uma folga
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
            // clicar numa barra abre a página do setor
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

// Mapa de calor: passagens da loja por dia e hora (plugin chartjs-chart-matrix)
function desenharMapa(mapa) {
    var dias = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
    var horas = ["8h", "9h", "10h", "11h", "12h", "13h", "14h", "15h", "16h", "17h", "18h", "19h", "20h", "21h"];
    var tons = ["#CDE2FB", "#9EC5F4", "#6DA7EC", "#3987E5", "#256ABF", "#184F95", "#0D366B"];

    // um quadradinho para cada dia e hora; guarda o maior valor e os dois picos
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
                // escreve o número só nos dois picos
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

// Linha: fatia do setor nas paradas, semana a semana, com a faixa normal em cinza
function desenharLinha(setor, semanasGrafico) {
    var fatia = setor.fatiaParadas;
    var serie = fatia.serie;
    var rotulos = semanasGrafico.map(function (semana) {
        return semana.slice(8, 10) + "/" + semana.slice(5, 7);   // "2026-10-19" -> "19/10"
    });
    var faixaMinima = serie.map(function () { return fatia.min; });
    var faixaMaxima = serie.map(function () { return fatia.max; });

    // o ponto da semana atual fica verde (bom), vermelho (ruim) ou azul (normal/sem nota)
    var coresPontos = serie.map(function (valor, indice) {
        return indice == serie.length - 1 ? setor.cor : "#2A78D6";
    });

    // eixo Y com folga em volta da série e da faixa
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
                    // linha de baixo da faixa normal (invisível)
                    data: faixaMinima,
                    borderWidth: 0,
                    pointRadius: 0,
                    order: 2
                },
                {
                    // linha de cima da faixa normal: pinta até a de baixo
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
                    order: 1,              // order menor = desenhado por cima da faixa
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
                // escreve o valor só na semana atual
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
