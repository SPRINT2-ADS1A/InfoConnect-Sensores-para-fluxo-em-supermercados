// src/controllers/regrasDashboard.js
// Regras da dashboard: só contas, sem banco e sem req/res.

// Semanas de evento (segunda-feira de cada uma). Ficam fora da base do normal.
// Quando a semana mostrada é de evento, os números aparecem sem nota.
var EVENTOS = {
    "2026-11-23": "Black Friday",
    "2026-12-21": "Natal",
    "2026-12-28": "Ano Novo",
    "2027-02-08": "Carnaval",
    "2027-03-22": "Páscoa"
};
var SEMANAS_EVENTO = Object.keys(EVENTOS);

var MARGEM_PONTOS = 1;      // fatias e "de cada 100": 1 ponto de oscilação natural
var MARGEM_PASSARAM = 0.02; // total de passagens da loja: 2%

// ---------- Datas ----------

// "2026-10-19" a partir de uma data, no horário local
function textoData(data) {
    var mes = String(data.getMonth() + 1).padStart(2, "0");
    var dia = String(data.getDate()).padStart(2, "0");
    return data.getFullYear() + "-" + mes + "-" + dia;
}

// Soma dias a uma data "AAAA-MM-DD" e devolve outra "AAAA-MM-DD"
function somarDias(texto, dias) {
    var partes = texto.split("-");
    var data = new Date(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2]) + dias);
    return textoData(data);
}

// Segunda-feira da última semana completa (a semana mostrada na dashboard)
function ultimaSemanaCompleta(hoje) {
    var diasDesdeSegunda = (hoje.getDay() + 6) % 7;   // getDay: 0 = domingo
    var segundaDestaSemana = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - diasDesdeSegunda);
    return somarDias(textoData(segundaDestaSemana), -7);
}

// As 4 semanas comuns logo antes da semana mostrada (pula semanas de evento).
// Olha até 7 semanas para trás; se não achar 4, devolve as que achou.
function semanasDaBase(semanaAtual) {
    var base = [];
    for (var i = 1; i <= 7 && base.length < 4; i++) {
        var semana = somarDias(semanaAtual, -7 * i);
        if (SEMANAS_EVENTO.indexOf(semana) == -1) {
            base.unshift(semana);   // unshift: guarda da mais antiga para a mais nova
        }
    }
    return base;
}

// ---------- Veredito ----------

// Compara o valor da semana com o normal (menor e maior valor da base).
// valores: { "2026-10-19": 10.68, "2026-10-12": 13.19, ... } com os números SEM arredondar.
// inverso = true no "Passaram sem parar" (mais gente passando direto é ruim).
function comparar(valores, semanaAtual, base, margem, inverso) {
    var atual = valores[semanaAtual] || 0;
    var daBase = base.map(function (semana) { return valores[semana] || 0; });

    var resultado = {
        atual: Math.round(atual),
        antes: Math.round(daBase[daBase.length - 1]),   // última semana comum
        min: Math.round(Math.min.apply(null, daBase)),
        max: Math.round(Math.max.apply(null, daBase)),
        veredito: "normal",
        oscila: false
    };

    // Com menos de 4 semanas de histórico, ainda não há normal confiável: sem nota.
    if (base.length < 4) {
        resultado.veredito = null;
        return resultado;
    }

    var minimo = Math.min.apply(null, daBase);
    var maximo = Math.max.apply(null, daBase);

    if (atual > maximo + margem) {
        resultado.veredito = inverso ? "ruim" : "bom";
    } else if (atual < minimo - margem) {
        resultado.veredito = inverso ? "bom" : "ruim";
    }

    // Na tela parece fora da faixa, mas está dentro da margem: avisar "oscilação normal".
    resultado.oscila = resultado.veredito == "normal" &&
        (resultado.atual < resultado.min || resultado.atual > resultado.max);

    // Quanto o valor exato ficou fora do normal (0 se dentro).
    // Serve para escolher o setor que mais ganhou ou mais perdeu.
    resultado.afastamento = Math.max(0, atual - maximo, minimo - atual);

    return resultado;
}

// "subiu de 30% para 33%", "caiu de 13% para 11%" ou "estável em 17%"
function textoMudanca(resultado) {
    if (resultado.atual > resultado.antes) {
        return "subiu de " + resultado.antes + "% para " + resultado.atual + "%";
    }
    if (resultado.atual < resultado.antes) {
        return "caiu de " + resultado.antes + "% para " + resultado.atual + "%";
    }
    return "estável em " + resultado.atual + "%";
}

// Total de passagens da loja: a margem é de 2% (é um número de pessoas, não uma porcentagem)
function compararPassaram(valores, semanaAtual, base) {
    var resultado = comparar(valores, semanaAtual, base, 0, false);
    if (resultado.veredito === null) {
        return resultado;
    }

    var atual = valores[semanaAtual] || 0;
    var daBase = base.map(function (semana) { return valores[semana] || 0; });
    var minimo = Math.min.apply(null, daBase);
    var maximo = Math.max.apply(null, daBase);

    resultado.veredito = "normal";
    if (atual > maximo * (1 + MARGEM_PASSARAM)) {
        resultado.veredito = "bom";
    } else if (atual < minimo * (1 - MARGEM_PASSARAM)) {
        resultado.veredito = "ruim";
    }
    resultado.oscila = resultado.veredito == "normal" && (atual < minimo || atual > maximo);
    return resultado;
}

// Semana de evento: mostra os números, mas sem nota
function semNota(resultado) {
    resultado.veredito = null;
    resultado.oscila = false;
    resultado.afastamento = 0;
    return resultado;
}

// Divisão que devolve 0 quando não há o que dividir (setor ou loja sem passagens)
function porcentagem(parte, total) {
    return total > 0 ? parte / total * 100 : 0;
}

// ---------- Indicadores da semana ----------

// ---------- Sensores ----------

var HORAS_ESPERADAS = 98;     // 14 horas abertas x 7 dias
var TOLERANCIA_HORAS = 2;     // até 2 horas sem leitura na semana não atrapalha a conta

// Diz, para cada setor, se os sensores mandaram dados na semana inteira.
// linhas: resultado do buscarSensores ({ idSensor, idSetor, status, horasComLeitura })
// Devolve { idSetor: { dadosCompletos, horasComLeitura } }
function avaliarSensores(setores, linhas) {
    var resultado = {};

    setores.forEach(function (setor) {
        var sensores = linhas.filter(function (linha) { return linha.idSetor == setor.idSetor; });

        // Setor com vários sensores: vale o pior deles. Setor sem sensor: sem dados.
        var menorHoras = sensores.length == 0 ? 0 : Math.min.apply(null, sensores.map(function (linha) {
            return Number(linha.horasComLeitura);
        }));

        resultado[setor.idSetor] = {
            dadosCompletos: menorHoras >= HORAS_ESPERADAS - TOLERANCIA_HORAS,
            horasComLeitura: menorHoras
        };
    });

    return resultado;
}

// Organiza as linhas do banco ({ idSetor, semana, passagens, paradas })
// em totais por setor e por semana, e totais da loja por semana.
// foraDaConta: setores com sensor falhando; ficam fora do total da loja (em todas as semanas,
// para a comparação com o normal continuar justa), mas entram no lojaCompleta.
function organizarSemanas(linhas, foraDaConta) {
    var porSetor = {};
    var loja = {};
    var lojaCompleta = {};

    function somar(totais, semana, passagens, paradas) {
        if (!totais[semana]) {
            totais[semana] = { passagens: 0, paradas: 0 };
        }
        totais[semana].passagens += passagens;
        totais[semana].paradas += paradas;
    }

    linhas.forEach(function (linha) {
        var semana = linha.semana;
        var passagens = Number(linha.passagens);
        var paradas = Number(linha.paradas);

        if (!porSetor[linha.idSetor]) {
            porSetor[linha.idSetor] = {};
        }
        porSetor[linha.idSetor][semana] = { passagens: passagens, paradas: paradas };

        somar(lojaCompleta, semana, passagens, paradas);
        if (foraDaConta.indexOf(linha.idSetor) == -1) {
            somar(loja, semana, passagens, paradas);
        }
    });

    return { porSetor: porSetor, loja: loja, lojaCompleta: lojaCompleta };
}

// Calcula os cards da loja e os três indicadores de cada setor.
// setores: [{ idSetor, nomeSetor, gondola }]  linhas: resultado do buscarSemanas
// sensores: resultado do avaliarSensores (opcional)
function calcularIndicadores(setores, linhas, semanaAtual, sensores) {
    sensores = sensores || {};
    var foraDaConta = setores.filter(function (setor) {
        return sensores[setor.idSetor] && !sensores[setor.idSetor].dadosCompletos;
    }).map(function (setor) { return setor.idSetor; });
    var base = semanasDaBase(semanaAtual);
    var semanasGrafico = base.concat([semanaAtual]);   // as da base + a atual
    var evento = EVENTOS[semanaAtual] || null;
    var dados = organizarSemanas(linhas, foraDaConta);

    // Total da loja usado nas contas (sem os setores com sensor falhando)
    function totalLoja(semana) {
        return dados.loja[semana] || { passagens: 0, paradas: 0 };
    }

    // Total com todos os setores: só para mostrar a fatia aproximada de quem ficou fora da conta
    function totalLojaCompleta(semana) {
        return dados.lojaCompleta[semana] || { passagens: 0, paradas: 0 };
    }

    // Monta { semana: valor } aplicando uma conta em cada semana
    function porSemana(conta) {
        var valores = {};
        semanasGrafico.forEach(function (semana) {
            valores[semana] = conta(semana);
        });
        return valores;
    }

    function ajustarEvento(resultado) {
        return evento ? semNota(resultado) : resultado;
    }

    // ----- Loja -----
    var lojaAtual = totalLoja(semanaAtual);

    var passaram = compararPassaram(porSemana(function (semana) {
        return totalLoja(semana).passagens;
    }), semanaAtual, base);
    passaram.atual = lojaAtual.passagens;

    // O "Pararam" recebe nota pelo "de cada 100", que não muda com o tamanho da loja
    var pararam = comparar(porSemana(function (semana) {
        var total = totalLoja(semana);
        return porcentagem(total.paradas, total.passagens);
    }), semanaAtual, base, MARGEM_PONTOS, false);
    pararam.total = lojaAtual.paradas;

    // ----- Setores -----
    var listaSetores = setores.map(function (setor) {
        var semanasDoSetor = dados.porSetor[setor.idSetor] || {};
        var semDados = foraDaConta.indexOf(setor.idSetor) != -1;
        var totalDaFatia = semDados ? totalLojaCompleta : totalLoja;

        function doSetor(semana) {
            return semanasDoSetor[semana] || { passagens: 0, paradas: 0 };
        }

        // Sensor falhando: mostra os números, mas sem nota (a queda pode ser do sensor)
        function ajustar(resultado) {
            return semDados ? semNota(resultado) : ajustarEvento(resultado);
        }

        // Fatia nas paradas: parte das paradas da loja que ficou com o setor
        var valoresParadas = porSemana(function (semana) {
            return porcentagem(doSetor(semana).paradas, totalDaFatia(semana).paradas);
        });

        // Fatia no movimento: parte das passagens da loja que passou pelo setor
        var valoresMovimento = porSemana(function (semana) {
            return porcentagem(doSetor(semana).passagens, totalDaFatia(semana).passagens);
        });

        // De cada 100 que passaram pelo setor, quantos seguiram sem parar
        var valoresSemParar = porSemana(function (semana) {
            var total = doSetor(semana);
            return porcentagem(total.passagens - total.paradas, total.passagens);
        });

        var fatiaParadas = ajustar(comparar(valoresParadas, semanaAtual, base, MARGEM_PONTOS, false));
        fatiaParadas.serie = semanasGrafico.map(function (semana) {
            return Math.round(valoresParadas[semana]);
        });

        var semParar = ajustar(comparar(valoresSemParar, semanaAtual, base, MARGEM_PONTOS, true));
        semParar.pessoas = doSetor(semanaAtual).passagens - doSetor(semanaAtual).paradas;

        var sensor = sensores[setor.idSetor];

        return {
            id: setor.idSetor,
            nome: setor.nomeSetor,
            local: setor.gondola,
            passagens: doSetor(semanaAtual).passagens,
            paradas: doSetor(semanaAtual).paradas,
            dadosCompletos: !semDados,
            horasComLeitura: sensor ? sensor.horasComLeitura : null,
            fatiaParadas: fatiaParadas,
            fatiaMovimento: ajustar(comparar(valoresMovimento, semanaAtual, base, MARGEM_PONTOS, false)),
            semParar: semParar
        };
    });

    var destaques = calcularDestaques(listaSetores);

    return {
        evento: evento,
        semanasGrafico: semanasGrafico,
        loja: {
            passaram: ajustarEvento(passaram),
            pararam: ajustarEvento(pararam),
            setoresNaConta: setores.length - foraDaConta.length   // "passagens nos N setores"
        },
        maisGanhou: destaques.maisGanhou,
        maisPerdeu: destaques.maisPerdeu,
        ordemGrafico: destaques.ordemGrafico,
        setores: listaSetores
    };
}

// ---------- Destaques (dependem dos vereditos dos setores) ----------

var CORES = { bom: "#0CA30C", ruim: "#D03B3B", normal: "#2A78D6" };

// Escolhe o setor que mais ganhou e o que mais perdeu fatia nas paradas,
// define a cor e o texto de cada setor no gráfico e a ordem das barras.
function calcularDestaques(listaSetores) {
    var maisGanhou = null;
    var maisPerdeu = null;

    listaSetores.forEach(function (setor) {
        var fatia = setor.fatiaParadas;

        // Mais ganhou: entre os "bom", o que ficou mais acima do próprio normal
        if (fatia.veredito == "bom" && (!maisGanhou || fatia.afastamento > maisGanhou.fatiaParadas.afastamento)) {
            maisGanhou = setor;
        }
        // Mais perdeu: entre os "ruim", o que ficou mais abaixo do próprio normal
        if (fatia.veredito == "ruim" && (!maisPerdeu || fatia.afastamento > maisPerdeu.fatiaParadas.afastamento)) {
            maisPerdeu = setor;
        }

        // Cor da barra e da bolinha do menu; texto ao lado da barra
        setor.cor = CORES[fatia.veredito] || CORES.normal;
        if (!setor.dadosCompletos) {
            setor.situacao = "sensor sem dados";
        } else if (fatia.veredito == "bom") {
            setor.situacao = "↑ " + textoMudanca(fatia);
        } else if (fatia.veredito == "ruim") {
            setor.situacao = "↓ " + textoMudanca(fatia);
        } else if (fatia.veredito == "normal") {
            setor.situacao = "normal";
        } else {
            setor.situacao = "";   // semana de evento ou histórico curto: sem nota
        }
        fatia.mudanca = textoMudanca(fatia);
    });

    // Barras da maior fatia nas paradas para a menor.
    // Todos os setores dividem o mesmo total da loja, então ordenar pelas paradas dá a mesma ordem.
    // Setor com sensor falhando fica fora do gráfico: as fatias dos outros somam 100% sem ele.
    var ordemGrafico = listaSetores.filter(function (setor) {
        return setor.dadosCompletos;
    }).sort(function (a, b) {
        return b.paradas - a.paradas;
    }).map(function (setor) { return setor.id; });

    return {
        maisGanhou: maisGanhou ? maisGanhou.id : null,
        maisPerdeu: maisPerdeu ? maisPerdeu.id : null,
        ordemGrafico: ordemGrafico
    };
}

// ---------- Dia e hora (semana atual) ----------

var HORA_ABRE = 8;       // primeira hora do mapa de calor
var HORAS_ABERTAS = 14;  // das 8h às 21h
var DIAS = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];

// "na sexta às 18h" / "no sábado às 11h" (sábado e domingo levam "no")
function noDia(dia) {
    return (dia >= 5 ? "no " : "na ") + DIAS[dia];
}

// Grade 7 dias x 14 horas com zeros
function gradeVazia() {
    var grade = [];
    for (var dia = 0; dia < 7; dia++) {
        var linha = [];
        for (var hora = 0; hora < HORAS_ABERTAS; hora++) {
            linha.push(0);
        }
        grade.push(linha);
    }
    return grade;
}

// Maior quadrado do fim de semana e maior dos dias úteis: "no sábado às 11h"
function picos(grade) {
    var fimDeSemana = { valor: -1 };
    var diaUtil = { valor: -1 };

    for (var dia = 0; dia < 7; dia++) {
        for (var hora = 0; hora < HORAS_ABERTAS; hora++) {
            var valor = grade[dia][hora];
            if (dia >= 5 && valor > fimDeSemana.valor) {
                fimDeSemana = { valor: valor, dia: dia, hora: hora };
            }
            if (dia < 5 && valor > diaUtil.valor) {
                diaUtil = { valor: valor, dia: dia, hora: hora };
            }
        }
    }

    return {
        fimDeSemana: noDia(fimDeSemana.dia) + " às " + (HORA_ABRE + fimDeSemana.hora) + "h",
        diaUtil: noDia(diaUtil.dia) + " às " + (HORA_ABRE + diaUtil.hora) + "h"
    };
}

// As 2 horas seguidas mais calmas de segunda a sexta: "na segunda, das 8h às 10h"
function janelaReposicao(grade) {
    var melhor = { soma: Infinity };

    for (var dia = 0; dia < 5; dia++) {
        for (var hora = 0; hora < HORAS_ABERTAS - 1; hora++) {
            var soma = grade[dia][hora] + grade[dia][hora + 1];
            if (soma < melhor.soma) {
                melhor = { soma: soma, dia: dia, hora: hora };
            }
        }
    }

    return noDia(melhor.dia) + ", das " + (HORA_ABRE + melhor.hora) + "h às " + (HORA_ABRE + melhor.hora + 2) + "h";
}

// Mapa de calor, picos e janela da loja; picos e melhor dia de cada setor.
// linhas: resultado do buscarDiaHora ({ idSetor, dia, hora, passagens, paradas })
function calcularDiaHora(setores, linhas) {
    var mapaLoja = gradeVazia();
    var porSetor = {};

    setores.forEach(function (setor) {
        porSetor[setor.idSetor] = { passagens: gradeVazia(), paradas: gradeVazia() };
    });

    linhas.forEach(function (linha) {
        var hora = Number(linha.hora) - HORA_ABRE;
        var setor = porSetor[linha.idSetor];

        // Fora do horário do mapa (loja fechada) ou setor desconhecido: ignora
        if (hora < 0 || hora >= HORAS_ABERTAS || !setor) {
            return;
        }

        var dia = Number(linha.dia);
        mapaLoja[dia][hora] += Number(linha.passagens);
        setor.passagens[dia][hora] += Number(linha.passagens);
        setor.paradas[dia][hora] += Number(linha.paradas);
    });

    var picosLoja = picos(mapaLoja);

    var resultadoSetores = {};
    setores.forEach(function (setor) {
        var grades = porSetor[setor.idSetor];

        // Melhor dia: o dia com a maior proporção de paradas entre as passagens
        var melhorDia = 0;
        var melhorTaxa = -1;
        for (var dia = 0; dia < 7; dia++) {
            var passagensDia = grades.passagens[dia].reduce(function (a, b) { return a + b; }, 0);
            var paradasDia = grades.paradas[dia].reduce(function (a, b) { return a + b; }, 0);
            var taxa = porcentagem(paradasDia, passagensDia);
            if (taxa > melhorTaxa) {
                melhorTaxa = taxa;
                melhorDia = dia;
            }
        }

        var picosSetor = picos(grades.passagens);
        resultadoSetores[setor.idSetor] = {
            melhorDia: DIAS[melhorDia],
            picoFimDeSemana: picosSetor.fimDeSemana,
            picoDiaUtil: picosSetor.diaUtil
        };
    });

    return {
        mapa: mapaLoja,
        picoFimDeSemana: picosLoja.fimDeSemana,
        picoDiaUtil: picosLoja.diaUtil,
        janelaReposicao: janelaReposicao(mapaLoja),
        setores: resultadoSetores
    };
}

// ---------- "O que fazer" ----------

// "13% a 14%" ou "17%" quando o menor e o maior são iguais
function textoFaixa(resultado) {
    if (resultado.min == resultado.max) {
        return resultado.min + "%";
    }
    return resultado.min + "% a " + resultado.max + "%";
}

// Uma linha do "O que fazer". tipo define a cor da etiqueta: "bom", "ruim" ou "normal".
function acao(tipo, etiqueta, icone, titulo, texto, idSetor) {
    var linha = { tipo: tipo, etiqueta: etiqueta, icone: icone, titulo: titulo, texto: texto };
    if (idSetor) {
        linha.idSetor = idSetor;   // a tela usa para o link "Ver setor"
    }
    return linha;
}

// Aviso quando a semana não tem nota (evento ou histórico curto)
function avisoSemNota(evento) {
    if (evento) {
        return acao("normal", "Evento", "fa-calendar", evento,
            "semana de evento: os números aparecem sem nota, porque não há semana comum parecida para comparar.");
    }
    return acao("normal", "Aprendendo", "fa-hourglass-half", "Padrão da loja",
        "as notas aparecem depois de 4 semanas comuns de histórico. Até lá, os números aparecem sem nota.");
}

// Aviso de sensor com falha: os números baixos podem ser do sensor, não da gôndola
function avisoSensor(setor) {
    return acao("ruim", "Sensor", "fa-triangle-exclamation", setor.nome,
        "o sensor enviou leituras em " + setor.horasComLeitura + " de " + HORAS_ESPERADAS + " horas de loja aberta. " +
        "Os números deste setor podem estar baixos por falha do sensor, não da gôndola. " +
        "Nesta semana ele fica fora da conta das fatias. Verificar o sensor.", setor.id);
}

// Ações da visão geral da loja.
// dashboard: o objeto já montado pelo controller (loja, setores, maisGanhou, maisPerdeu, evento)
function acoesDaLoja(dashboard) {
    var acoes = [];
    var loja = dashboard.loja;

    function setorPorId(id) {
        return dashboard.setores.filter(function (setor) { return setor.id == id; })[0];
    }

    if (loja.pararam.veredito === null) {
        acoes.push(avisoSemNota(dashboard.evento));
    }

    // Primeiro os sensores com falha: sem eles, o resto da tela pode enganar
    dashboard.setores.forEach(function (setor) {
        if (!setor.dadosCompletos) {
            acoes.push(avisoSensor(setor));
        }
    });

    if (dashboard.maisPerdeu) {
        var queda = setorPorId(dashboard.maisPerdeu);
        acoes.push(acao("ruim", "Corrigir", "fa-arrow-down", queda.nome,
            "a parte das paradas da loja " + queda.fatiaParadas.mudanca + " (normal: " + textoFaixa(queda.fatiaParadas) + "). " +
            "A loja como um todo não explica a queda: o problema está no setor. Conferir a gôndola.", queda.id));
    }

    if (dashboard.maisGanhou) {
        var alta = setorPorId(dashboard.maisGanhou);
        acoes.push(acao("bom", "Aproveitar", "fa-arrow-up", alta.nome,
            "a parte das paradas da loja " + alta.fatiaParadas.mudanca + " (normal: " + textoFaixa(alta.fatiaParadas) + "). " +
            "Bom lugar para produtos de maior margem ou em oferta."));
    }

    acoes.push(acao("normal", "Planejar", "fa-clock", "Horários",
        "picos " + loja.picoFimDeSemana + " e " + loja.picoDiaUtil + ". " +
        "Equipe completa nesses horários; reposição " + loja.janelaReposicao + "."));

    return acoes;
}

// Ações da página de um setor (a ordem importa: primeiro o que corrigir)
function acoesDoSetor(setor, evento) {
    var acoes = [];
    var paradas = setor.fatiaParadas;
    var movimento = setor.fatiaMovimento;

    if (!setor.dadosCompletos) {
        acoes.push(avisoSensor(setor));
    } else if (paradas.veredito === null) {
        acoes.push(avisoSemNota(evento));
    }

    // Chegam pessoas como sempre, mas param menos: problema na gôndola
    if (paradas.veredito == "ruim" && movimento.veredito != "ruim") {
        acoes.push(acao("ruim", "Corrigir", "fa-arrow-down", "Gôndola",
            "o setor recebe a mesma parte do movimento da loja (" + movimento.atual + "%), mas a parte das paradas " +
            paradas.mudanca + ". As pessoas chegam e param menos: conferir falta de produto, preço, etiqueta e posição."));
    }

    // Chega menos gente ao setor: problema no caminho até ele
    if (movimento.veredito == "ruim") {
        acoes.push(acao("ruim", "Corrigir", "fa-arrow-down", "Circulação",
            "a parte do movimento da loja que chega ao setor " + textoMudanca(movimento) + ". " +
            "Rever o caminho até o corredor, a sinalização e os setores vizinhos."));
    }

    if (paradas.veredito == "ruim") {
        acoes.push(acao("normal", "Conferir", "fa-magnifying-glass", "Na gôndola",
            "antes de mudar algo, ir até o setor. O sensor mostra a queda, não o motivo."));
    }

    if (paradas.veredito == "bom") {
        acoes.push(acao("bom", "Aproveitar", "fa-arrow-up", "Fatia em alta",
            "a parte das paradas " + paradas.mudanca + ". " +
            "Colocar aqui produtos de maior margem ou em oferta e descobrir o que mudou para repetir."));
    }

    if (paradas.veredito == "normal" && movimento.veredito == "normal") {
        acoes.push(acao("normal", "Manter", "fa-check", "Setor estável",
            "fatia no movimento e nas paradas da loja dentro do normal. Nenhuma ação necessária."));
    }

    acoes.push(acao("normal", "Planejar", "fa-clock", "Calendário",
        "promoção e degustação " + noDia(DIAS.indexOf(setor.melhorDia)) + " (melhor dia); " +
        "repor antes dos picos (" + setor.picoFimDeSemana + " e " + setor.picoDiaUtil + ")."));

    return acoes;
}

// "19 a 25 de outubro de 2026" ou "30 de novembro a 6 de dezembro de 2026"
var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho",
    "agosto", "setembro", "outubro", "novembro", "dezembro"];

function textoPeriodo(semanaAtual) {
    var inicio = semanaAtual.split("-").map(Number);
    var fim = somarDias(semanaAtual, 6).split("-").map(Number);

    if (inicio[1] == fim[1]) {
        return inicio[2] + " a " + fim[2] + " de " + MESES[fim[1] - 1] + " de " + fim[0];
    }
    return inicio[2] + " de " + MESES[inicio[1] - 1] + " a " + fim[2] + " de " + MESES[fim[1] - 1] + " de " + fim[0];
}

module.exports = {
    EVENTOS, SEMANAS_EVENTO, MARGEM_PONTOS, MARGEM_PASSARAM,
    textoData, somarDias, ultimaSemanaCompleta, semanasDaBase, comparar, avaliarSensores,
    calcularIndicadores, calcularDiaHora, acoesDaLoja, acoesDoSetor, textoPeriodo
};
