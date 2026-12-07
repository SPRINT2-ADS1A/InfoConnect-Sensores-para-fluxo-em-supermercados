var EVENTOS = {
    "2026-11-23": "Black Friday",
    "2026-12-21": "Natal",
    "2026-12-28": "Ano Novo",
    "2027-02-08": "Carnaval",
    "2027-03-22": "Páscoa"
};
var SEMANAS_EVENTO = Object.keys(EVENTOS);

var MARGEM_PONTOS = 1;
var MARGEM_PASSARAM = 0.02;
function textoData(data) {
    var mes = String(data.getMonth() + 1).padStart(2, "0");
    var dia = String(data.getDate()).padStart(2, "0");
    return data.getFullYear() + "-" + mes + "-" + dia;
}
function somarDias(texto, dias) {
    var partes = texto.split("-");
    var data = new Date(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2]) + dias);
    return textoData(data);
}
function ultimaSemanaCompleta(hoje) {
    var diasDesdeSegunda = (hoje.getDay() + 6) % 7;
    var segundaDestaSemana = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - diasDesdeSegunda);
    return somarDias(textoData(segundaDestaSemana), -7);
}
function semanasDaBase(semanaAtual) {
    var base = [];
    for (var i = 1; i <= 7 && base.length < 4; i++) {
        var semana = somarDias(semanaAtual, -7 * i);
        if (SEMANAS_EVENTO.indexOf(semana) == -1) {
            base.unshift(semana);
        }
    }
    return base;
}
function comparar(valores, semanaAtual, base, margem, inverso) {
    var atual = valores[semanaAtual] || 0;
    var daBase = [];
    for (var i = 0; i < base.length; i++) {
        daBase.push(valores[base[i]] || 0);
    }

    var resultado = {
        atual: Math.round(atual),
        antes: Math.round(daBase[daBase.length - 1]),
        min: Math.round(Math.min.apply(null, daBase)),
        max: Math.round(Math.max.apply(null, daBase)),
        veredito: "normal",
        oscila: false
    };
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
    resultado.oscila = resultado.veredito == "normal" &&
        (resultado.atual < resultado.min || resultado.atual > resultado.max);
    resultado.afastamento = Math.max(0, atual - maximo, minimo - atual);

    return resultado;
}
function textoMudanca(resultado) {
    if (resultado.atual > resultado.antes) {
        return "subiu de " + resultado.antes + "% para " + resultado.atual + "%";
    }
    if (resultado.atual < resultado.antes) {
        return "caiu de " + resultado.antes + "% para " + resultado.atual + "%";
    }
    return "estável em " + resultado.atual + "%";
}
function compararPassaram(valores, semanaAtual, base) {
    var resultado = comparar(valores, semanaAtual, base, 0, false);
    if (resultado.veredito === null) {
        return resultado;
    }

    var atual = valores[semanaAtual] || 0;
    var daBase = [];
    for (var i = 0; i < base.length; i++) {
        daBase.push(valores[base[i]] || 0);
    }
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
function semNota(resultado) {
    resultado.veredito = null;
    resultado.oscila = false;
    resultado.afastamento = 0;
    return resultado;
}
function porcentagem(parte, total) {
    return total > 0 ? parte / total * 100 : 0;
}

var HORAS_ESPERADAS = 98;
var TOLERANCIA_HORAS = 2;
function avaliarSensores(setores, linhas) {
    var resultado = {};
    for (var i = 0; i < setores.length; i++) {
        var idSetor = setores[i].idSetor;
        var quantidade = 0;
        var menorHoras = 0;
        var ativos = true;
        for (var j = 0; j < linhas.length; j++) {
            var sensor = linhas[j];
            if (sensor.idSetor == idSetor) {
                var horas = Number(sensor.horasComLeitura);
                if (quantidade == 0 || horas < menorHoras) menorHoras = horas;
                quantidade++;
                if (sensor.status !== "Ativo") ativos = false;
            }
        }
        resultado[idSetor] = {
            dadosCompletos: quantidade > 0 && ativos && menorHoras >= HORAS_ESPERADAS - TOLERANCIA_HORAS,
            horasComLeitura: menorHoras
        };
    }
    return resultado;
}

function organizarSemanas(linhas) {
    var porSetor = {};
    var loja = {};
    for (var i = 0; i < linhas.length; i++) {
        var linha = linhas[i];
        var semana = linha.semana;
        var passagens = Number(linha.passagens);
        var paradas = Number(linha.paradas);
        if (!porSetor[linha.idSetor]) porSetor[linha.idSetor] = {};
        porSetor[linha.idSetor][semana] = { passagens: passagens, paradas: paradas };
        if (!loja[semana]) loja[semana] = { passagens: 0, paradas: 0 };
        loja[semana].passagens += passagens;
        loja[semana].paradas += paradas;
    }
    return { porSetor: porSetor, loja: loja };
}

function totalDaSemana(totais, semana) {
    return totais[semana] || { passagens: 0, paradas: 0 };
}

function calcularIndicadores(setores, linhas, semanaAtual, sensores, historicoCompleto) {
    sensores = sensores || {};
    var base = semanasDaBase(semanaAtual);
    var semanasGrafico = base.concat([semanaAtual]);
    var evento = EVENTOS[semanaAtual] || null;
    var dados = organizarSemanas(linhas);
    var parcial = false;
    for (var i = 0; i < setores.length; i++) {
        var sensor = sensores[setores[i].idSetor];
        if (sensor && !sensor.dadosCompletos) parcial = true;
    }
    var semComparacao = evento || parcial || historicoCompleto === false || base.length < 4;
    var passagensLoja = {};
    var taxaParadasLoja = {};
    for (var i = 0; i < semanasGrafico.length; i++) {
        var semana = semanasGrafico[i];
        var total = totalDaSemana(dados.loja, semana);
        passagensLoja[semana] = total.passagens;
        taxaParadasLoja[semana] = porcentagem(total.paradas, total.passagens);
    }
    var lojaAtual = totalDaSemana(dados.loja, semanaAtual);
    var passaram = compararPassaram(passagensLoja, semanaAtual, base);
    passaram.atual = lojaAtual.passagens;
    var pararam = comparar(taxaParadasLoja, semanaAtual, base, MARGEM_PONTOS, false);
    pararam.total = lojaAtual.paradas;
    if (semComparacao) {
        semNota(passaram);
        semNota(pararam);
    }

    var listaSetores = [];
    for (var i = 0; i < setores.length; i++) {
        var setor = setores[i];
        var sensor = sensores[setor.idSetor];
        var semDados = !!(sensor && !sensor.dadosCompletos);
        var semanasDoSetor = dados.porSetor[setor.idSetor] || {};
        var valoresParadas = {};
        var valoresMovimento = {};
        var valoresSemParar = {};
        var serie = [];
        for (var j = 0; j < semanasGrafico.length; j++) {
            var semana = semanasGrafico[j];
            var totalSetor = totalDaSemana(semanasDoSetor, semana);
            var totalLoja = totalDaSemana(dados.loja, semana);
            valoresParadas[semana] = porcentagem(totalSetor.paradas, totalLoja.paradas);
            valoresMovimento[semana] = porcentagem(totalSetor.passagens, totalLoja.passagens);
            valoresSemParar[semana] = porcentagem(totalSetor.passagens - totalSetor.paradas, totalSetor.passagens);
            serie.push(Math.round(valoresParadas[semana]));
        }
        var atual = totalDaSemana(semanasDoSetor, semanaAtual);
        var fatiaParadas = comparar(valoresParadas, semanaAtual, base, MARGEM_PONTOS, false);
        fatiaParadas.serie = serie;
        var fatiaMovimento = comparar(valoresMovimento, semanaAtual, base, MARGEM_PONTOS, false);
        var semParar = comparar(valoresSemParar, semanaAtual, base, MARGEM_PONTOS, true);
        semParar.pessoas = atual.passagens - atual.paradas;
        if (semComparacao || semDados) {
            semNota(fatiaParadas);
            semNota(fatiaMovimento);
            semNota(semParar);
        }
        listaSetores.push({
            id: setor.idSetor,
            nome: setor.nomeSetor,
            passagens: atual.passagens,
            paradas: atual.paradas,
            dadosCompletos: !semDados,
            horasComLeitura: sensor ? sensor.horasComLeitura : null,
            fatiaParadas: fatiaParadas,
            fatiaMovimento: fatiaMovimento,
            semParar: semParar
        });
    }
    var destaques = calcularDestaques(listaSetores);
    return {
        evento: evento,
        semanasGrafico: semanasGrafico,
        loja: {
            passaram: passaram,
            pararam: pararam,
            dadosCompletos: !parcial && setores.length > 0,
            setoresNaConta: setores.length
        },
        maisGanhou: destaques.maisGanhou,
        maisPerdeu: destaques.maisPerdeu,
        ordemGrafico: destaques.ordemGrafico,
        setores: listaSetores
    };
}

var CORES = { bom: "#0CA30C", ruim: "#D03B3B", normal: "#2A78D6" };
function calcularDestaques(listaSetores) {
    var maisGanhou = null;
    var maisPerdeu = null;

    listaSetores.forEach(function (setor) {
        var fatia = setor.fatiaParadas;
        if (fatia.veredito == "bom" && (!maisGanhou || fatia.afastamento > maisGanhou.fatiaParadas.afastamento)) {
            maisGanhou = setor;
        }
        if (fatia.veredito == "ruim" && (!maisPerdeu || fatia.afastamento > maisPerdeu.fatiaParadas.afastamento)) {
            maisPerdeu = setor;
        }
        setor.cor = CORES[fatia.veredito] || CORES.normal;
        if (!setor.dadosCompletos) {
            setor.situacao = "histórico incompleto";
        } else if (fatia.veredito == "bom") {
            setor.situacao = "↑ " + textoMudanca(fatia);
        } else if (fatia.veredito == "ruim") {
            setor.situacao = "↓ " + textoMudanca(fatia);
        } else if (fatia.veredito == "normal") {
            setor.situacao = "normal";
        } else {
            setor.situacao = "";
        }
        fatia.mudanca = textoMudanca(fatia);
    });
    var ordemGrafico = listaSetores.slice().sort(function (a, b) {
        return b.paradas - a.paradas;
    }).map(function (setor) { return setor.id; });

    return {
        maisGanhou: maisGanhou ? maisGanhou.id : null,
        maisPerdeu: maisPerdeu ? maisPerdeu.id : null,
        ordemGrafico: ordemGrafico
    };
}

var HORA_ABRE = 8;
var HORAS_ABERTAS = 14;
var DIAS = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];
function noDia(dia) {
    return (dia >= 5 ? "no " : "na ") + DIAS[dia];
}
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
        fimDeSemana: fimDeSemana.valor > 0 ? noDia(fimDeSemana.dia) + " às " + (HORA_ABRE + fimDeSemana.hora) + "h" : "sem passagens",
        diaUtil: diaUtil.valor > 0 ? noDia(diaUtil.dia) + " às " + (HORA_ABRE + diaUtil.hora) + "h" : "sem passagens"
    };
}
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
function calcularDiaHora(setores, linhas) {
    var mapaLoja = gradeVazia();
    var porSetor = {};

    setores.forEach(function (setor) {
        porSetor[setor.idSetor] = { passagens: gradeVazia(), paradas: gradeVazia() };
    });

    linhas.forEach(function (linha) {
        var hora = Number(linha.hora) - HORA_ABRE;
        var setor = porSetor[linha.idSetor];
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
        var melhorDia = -1;
        var melhorTaxa = -1;
        for (var dia = 0; dia < 7; dia++) {
            var passagensDia = 0;
            var paradasDia = 0;
            for (var hora = 0; hora < HORAS_ABERTAS; hora++) {
                passagensDia += grades.passagens[dia][hora];
                paradasDia += grades.paradas[dia][hora];
            }
            var taxa = porcentagem(paradasDia, passagensDia);
            if (passagensDia > 0 && taxa > melhorTaxa) {
                melhorTaxa = taxa;
                melhorDia = dia;
            }
        }

        var picosSetor = picos(grades.passagens);
        resultadoSetores[setor.idSetor] = {
            melhorDia: DIAS[melhorDia] || null,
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
function textoFaixa(resultado) {
    if (resultado.min == resultado.max) {
        return resultado.min + "%";
    }
    return resultado.min + "% a " + resultado.max + "%";
}
function acao(tipo, etiqueta, icone, titulo, texto, idSetor) {
    var linha = { tipo: tipo, etiqueta: etiqueta, icone: icone, titulo: titulo, texto: texto };
    if (idSetor) {
        linha.idSetor = idSetor;
    }
    return linha;
}
function avisoSemNota(evento) {
    if (evento) {
        return acao("normal", "Evento", "fa-calendar", evento,
            "semana de evento: os números aparecem sem nota, porque não há semana comum parecida para comparar.");
    }
    return acao("normal", "Aprendendo", "fa-hourglass-half", "Padrão da loja",
        "as notas aparecem depois de 4 semanas comuns de histórico. Até lá, os números aparecem sem nota.");
}
function avisoSensor(setor) {
    return acao("ruim", "Sensor", "fa-triangle-exclamation", setor.nome,
        "cobertura mínima do setor: " + setor.horasComLeitura + " de " + HORAS_ESPERADAS + " horas de loja aberta. " +
        "A semana pode estar em andamento ou o sensor pode estar sem leituras. " +
        "Os valores disponíveis entram nos totais; não há nota comparativa. Verificar a cobertura.", setor.id);
}
function acoesDaLoja(dashboard) {
    var acoes = [];
    var loja = dashboard.loja;

    function setorPorId(id) {
        return dashboard.setores.filter(function (setor) { return setor.id == id; })[0];
    }

    if (loja.pararam.veredito === null && loja.dadosCompletos) {
        acoes.push(avisoSemNota(dashboard.evento));
    }
    dashboard.setores.forEach(function (setor) {
        if (!setor.dadosCompletos) {
            acoes.push(avisoSensor(setor));
        }
    });

    if (dashboard.maisPerdeu) {
        var queda = setorPorId(dashboard.maisPerdeu);
        acoes.push(acao("ruim", "Corrigir", "fa-arrow-down", queda.nome,
            "a parte das paradas da loja " + queda.fatiaParadas.mudanca + " (normal: " + textoFaixa(queda.fatiaParadas) + "). " +
            "A variação sugere investigar o setor; o sensor não identifica a causa. Conferir a gôndola.", queda.id));
    }

    if (dashboard.maisGanhou) {
        var alta = setorPorId(dashboard.maisGanhou);
        acoes.push(acao("bom", "Aproveitar", "fa-arrow-up", alta.nome,
            "a parte das paradas da loja " + alta.fatiaParadas.mudanca + " (normal: " + textoFaixa(alta.fatiaParadas) + "). " +
            "Bom lugar para produtos de maior margem ou em oferta."));
    }

    if (loja.dadosCompletos && loja.passaram.atual > 0) acoes.push(acao("normal", "Planejar", "fa-clock", "Horários",
        "picos " + loja.picoFimDeSemana + " e " + loja.picoDiaUtil + ". " +
        "Equipe completa nesses horários; reposição " + loja.janelaReposicao + "."));

    return acoes;
}
function acoesDoSetor(setor, evento) {
    var acoes = [];
    var paradas = setor.fatiaParadas;
    var movimento = setor.fatiaMovimento;

    if (!setor.dadosCompletos) {
        acoes.push(avisoSensor(setor));
    } else if (paradas.veredito === null) {
        acoes.push(avisoSemNota(evento));
    }
    if (paradas.veredito == "ruim" && movimento.veredito != "ruim") {
        acoes.push(acao("ruim", "Corrigir", "fa-arrow-down", "Gôndola",
            "o setor recebe a mesma parte do movimento da loja (" + movimento.atual + "%), mas a parte das paradas " +
            paradas.mudanca + ". As pessoas chegam e param menos: conferir falta de produto, preço, etiqueta e posição."));
    }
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

    if (setor.dadosCompletos && setor.passagens > 0 && setor.melhorDia) acoes.push(acao("normal", "Planejar", "fa-clock", "Calendário",
        "promoção e degustação " + noDia(DIAS.indexOf(setor.melhorDia)) + " (melhor dia); " +
        "repor antes dos picos (" + setor.picoFimDeSemana + " e " + setor.picoDiaUtil + ")."));

    return acoes;
}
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

function agruparPassagens(leituras) {
    var passagens = [];
    var passagem;
    var sensorAnterior;
    var simuladoAnterior;
    var horaAnterior;
    for (var i = 0; i < leituras.length; i++) {
        var leitura = leituras[i];
        var hora = new Date(leitura.dataHora.replace(" ", "T")).getTime();
        if (i == 0 || sensorAnterior != leitura.fkSensor || simuladoAnterior != leitura.simulado || hora - horaAnterior > 2000) {
            passagem = { idSetor: leitura.idSetor, inicio: leitura.dataHora, horaInicio: hora, parou: 0 };
            passagens.push(passagem);
        }
        if (hora - passagem.horaInicio >= 2000) passagem.parou = 1;
        sensorAnterior = leitura.fkSensor;
        simuladoAnterior = leitura.simulado;
        horaAnterior = hora;
    }
    return passagens;
}

function contarPorSemana(passagens) {
    var grupos = {};
    var linhas = [];
    for (var i = 0; i < passagens.length; i++) {
        var passagem = passagens[i];
        var data = new Date(passagem.inicio.replace(" ", "T"));
        var semana = somarDias(textoData(data), -((data.getDay() + 6) % 7));
        var chave = passagem.idSetor + "-" + semana;
        if (!grupos[chave]) {
            grupos[chave] = { idSetor: passagem.idSetor, semana: semana, passagens: 0, paradas: 0 };
            linhas.push(grupos[chave]);
        }
        grupos[chave].passagens++;
        grupos[chave].paradas += passagem.parou;
    }
    return linhas;
}

function contarPorDiaHora(passagens) {
    var grupos = {};
    var linhas = [];
    for (var i = 0; i < passagens.length; i++) {
        var passagem = passagens[i];
        var data = new Date(passagem.inicio.replace(" ", "T"));
        var dia = (data.getDay() + 6) % 7;
        var hora = data.getHours();
        var chave = passagem.idSetor + "-" + dia + "-" + hora;
        if (!grupos[chave]) {
            grupos[chave] = { idSetor: passagem.idSetor, dia: dia, hora: hora, passagens: 0, paradas: 0 };
            linhas.push(grupos[chave]);
        }
        grupos[chave].passagens++;
        grupos[chave].paradas += passagem.parou;
    }
    return linhas;
}

module.exports = { agruparPassagens, contarPorSemana, contarPorDiaHora,
    EVENTOS, SEMANAS_EVENTO, MARGEM_PONTOS, MARGEM_PASSARAM,
    textoData, somarDias, ultimaSemanaCompleta, semanasDaBase, comparar, avaliarSensores,
    calcularIndicadores, calcularDiaHora, acoesDaLoja, acoesDoSetor, textoPeriodo
};
