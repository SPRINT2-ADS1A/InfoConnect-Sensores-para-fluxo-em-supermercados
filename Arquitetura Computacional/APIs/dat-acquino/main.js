require('dotenv').config({ path: require('path').join(__dirname, '.env.dev') });
var serialport = require('serialport');
var express = require('express');
var mysql = require('mysql2');
var SERIAL_BAUD_RATE = 9600;
var SERVIDOR_PORTA = Number(process.env.APP_PORT || 3300);
var HABILITAR_OPERACAO_INSERIR = true;
var SUPERMERCADOS = [];
var mercados = (process.env.SUPERMERCADOS || "1").split(",");
for (var i = 0; i < mercados.length; i++) {
    var id = Number(mercados[i]);
    if (Number.isInteger(id) && id > 0) SUPERMERCADOS.push(id);
}
var SENSOR_REAL = Number(process.env.SENSOR_REAL || 1);
var SIMULAR_SETORES = process.env.SIMULAR_SETORES === "true";
var DISTANCIA_PASSAGEM = 90;
var CHANCES_VER = [1.0, 0.85, 0.7, 0.55, 0.45, 0.35];
var VARIACAO_CM = 8;
function sortear(min, max) {
    return Math.floor(min + Math.random() * (max - min + 1));
}
function limitar(valor, min, max) {
    return Math.min(max, Math.max(min, valor));
}
var serial = async (
    valoresSensorDigital,
) => {
    var poolBancoDados = mysql.createPool(
        {
            host: process.env.DB_HOST || '127.0.0.1',
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_DATABASE || 'infoconnect',
            port: Number(process.env.DB_PORT || 3306),
            allowPublicKeyRetrieval: ["127.0.0.1", "localhost", "::1"].includes(process.env.DB_HOST || "127.0.0.1"),
            connectionLimit: 3
        }
    ).promise();
    if (!SUPERMERCADOS.length) throw new Error("Informe SUPERMERCADOS com IDs válidos.");
    
    var [linhasSensores] = await poolBancoDados.query(
        `SELECT sensor.idSensor, setor.fkSupermercado FROM sensor
         JOIN setor ON setor.idSetor = sensor.fkSetor
         WHERE sensor.status = 'Ativo' AND setor.fkSupermercado IN (?)
         ORDER BY setor.fkSupermercado, sensor.idSensor`,
        [SUPERMERCADOS]
    );
    var sensorFisico = linhasSensores.find(linha => linha.idSensor === SENSOR_REAL);
    if (!sensorFisico) { await poolBancoDados.end(); throw new Error("SENSOR_REAL não existe, está inativo ou não pertence aos mercados selecionados."); }
    var idsSensores = [];
    for (var i = 0; i < linhasSensores.length; i++) {
        if (SIMULAR_SETORES || linhasSensores[i].idSensor == SENSOR_REAL) idsSensores.push(linhasSensores[i].idSensor);
    }
    console.log(SIMULAR_SETORES ? "Modo demonstração: sensores secundários simulados." : "Modo real: apenas sensor " + SENSOR_REAL);
    var posicoesNoMercado = [];
    var contagemPorMercado = {};
    linhasSensores.forEach((linha) => {
        var posicao = contagemPorMercado[linha.fkSupermercado] || 0;
        posicoesNoMercado.push(posicao);
        contagemPorMercado[linha.fkSupermercado] = posicao + 1;
    });
    function chanceDoSensor(i) {
        return CHANCES_VER[posicoesNoMercado[i] % CHANCES_VER.length];
    }

    if (idsSensores.length == 0) {
        var alvo = SUPERMERCADOS.join(", ");
        console.log(`Nenhum sensor ativo encontrado ${alvo}: as leituras não serão gravadas no banco`);
    } else {
        console.log(`Gravando cada leitura em ${idsSensores.length} sensores de ${Object.keys(contagemPorMercado).length} supermercado(s)`);
        linhasSensores.filter(linha => idsSensores.includes(linha.idSensor)).forEach((linha, i) => {
            console.log(`  mercado ${linha.fkSupermercado} / sensor ${linha.idSensor}: vê ${Math.round(chanceDoSensor(i) * 100)}% das passagens`);
        });
    }
    var quemVe = null;
    function leiturasVariadas(distanciaReal) {
        var alguemPassando = distanciaReal < DISTANCIA_PASSAGEM;

        if (alguemPassando && quemVe == null) {
            quemVe = [];
            for (var i = 0; i < idsSensores.length; i++) quemVe.push(Math.random() < chanceDoSensor(i));
        } else if (!alguemPassando) {
            quemVe = null;
        }

        var leituras = [];
        for (var i = 0; i < idsSensores.length; i++) {
            var idSensor = idsSensores[i];
            var distancia;
            if (alguemPassando && quemVe[i]) {
                distancia = limitar(distanciaReal + sortear(-VARIACAO_CM, VARIACAO_CM), 2, DISTANCIA_PASSAGEM - 1);
            } else if (alguemPassando) {
                distancia = sortear(120, 250);
            } else {
                distancia = limitar(distanciaReal + sortear(-VARIACAO_CM, VARIACAO_CM), DISTANCIA_PASSAGEM, 400);
            }
            leituras.push({ idSensor: idSensor, distancia: idSensor === SENSOR_REAL ? distanciaReal : distancia, simulado: idSensor === SENSOR_REAL ? 0 : 1 });
        }
        return leituras;
    }
    var portas = await serialport.SerialPort.list();
    var portaArduino = process.env.SERIAL_PORT ? { path: process.env.SERIAL_PORT } : portas.find(porta => ['2341','2a03','1a86','10c4'].includes(String(porta.vendorId || '').toLowerCase()));
    if (!portaArduino) {
        throw new Error('O arduino não foi encontrado em nenhuma porta serial');
    }
    var arduino = new serialport.SerialPort(
        {
            path: portaArduino.path,
            baudRate: SERIAL_BAUD_RATE
        }
    );
    arduino.on('open', () => {
        console.log(`A leitura do arduino foi iniciada na porta ${portaArduino.path} utilizando Baud Rate de ${SERIAL_BAUD_RATE}`);
    });
    arduino.pipe(new serialport.ReadlineParser({ delimiter: '\n' })).on('data', async (data) => {
        console.log(data);
        var valores = data.split(';');
        var sensorDigital = Number(valores[0].trim());
        if (!valores[0].trim() || !Number.isFinite(sensorDigital) || sensorDigital < 2 || sensorDigital > 400) return;
        valoresSensorDigital.push(sensorDigital);
        if (valoresSensorDigital.length > 300) valoresSensorDigital.shift();
        if (HABILITAR_OPERACAO_INSERIR && idsSensores.length > 0 && !isNaN(sensorDigital)) {
            var leituras = leiturasVariadas(sensorDigital);
            var marcadores = [];
            var valoresInsert = [];
            for (var i = 0; i < leituras.length; i++) {
                marcadores.push('(UTC_TIMESTAMP(3) - INTERVAL 3 HOUR, ?, ?, ?)');
                valoresInsert.push(leituras[i].distancia, leituras[i].idSensor, leituras[i].simulado);
            }
            try {
                await poolBancoDados.execute(`INSERT INTO registro (dataHora, distanciaCm, fkSensor, simulado) VALUES ${marcadores.join(", ")}`, valoresInsert);
            } catch (erro) { console.error("Erro ao gravar leitura:", erro.code || erro.message); return; }
            console.log(`leitura real ${sensorDigital} cm -> ` +
                leituras.map((leitura) => `sensor ${leitura.idSensor}: ${leitura.distancia}`).join(' | '));
        }

    });
    arduino.on('error', (mensagem) => {
        console.error(`Erro no arduino (Mensagem: ${mensagem}`)
    }); 
}
var servidor = (
    valoresSensorDigital
) => {
    var app = express();
    app.use((request, response, next) => {
        response.header('Access-Control-Allow-Origin', '*');
        response.header('Access-Control-Allow-Headers', 'Origin, Content-Type, Accept');
        next();
    });
    app.listen(SERVIDOR_PORTA, "127.0.0.1", () => {
        console.log(`API executada com sucesso na porta ${SERVIDOR_PORTA}`);
    });
    app.get('/', (_, response) => response.sendFile(require('path').join(__dirname, 'index.html')));
    app.get('/sensores/digital', (_, response) => {
        return response.json(valoresSensorDigital);
    });
}
(async () => {
    var valoresSensorDigital = [];
    await serial(
        valoresSensorDigital
    );
    servidor(
        valoresSensorDigital
    );
})().catch(erro => { console.error("Falha ao iniciar captura:", erro.message); process.exit(1); });