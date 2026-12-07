require('dotenv').config({ path: process.env.AMBIENTE_PROCESSO == 'producao' ? '.env' : '.env.dev' });

const serialport = require('serialport');
const express = require('express');
const mysql = require('mysql2');

const SERIAL_BAUD_RATE = 9600;
const SERVIDOR_PORTA = 3300;
const HABILITAR_OPERACAO_INSERIR = true;

const serial = async (
    valoresSensorDigital,
) => {
    let poolBancoDados = mysql.createPool(
        {
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_DATABASE,
            port: Number(process.env.DB_PORT),
            allowPublicKeyRetrieval: true
        }
    ).promise();
    const portas = await serialport.SerialPort.list();
    const portaArduino = portas.find((porta) => porta.vendorId == 2341 && porta.productId == 43);
    if (!portaArduino) {
        throw new Error('O arduino não foi encontrado em nenhuma porta serial');
    }
    const arduino = new serialport.SerialPort(
        {
            path: portaArduino.path,
            baudRate: SERIAL_BAUD_RATE
        }
    );

    arduino.on('open', () => {
        console.log(`A leitura do arduino foi iniciada na porta ${portaArduino.path} utilizando Baud Rate de ${SERIAL_BAUD_RATE}`);
    });
    arduino.pipe(new serialport.ReadlineParser({ delimiter: '\r\n' })).on('data', async (data) => {
        console.log(data);
        const valores = data.split(';');
        const sensorDigital = parseFloat(valores[0]);
        if (isNaN(sensorDigital)) return;

        valoresSensorDigital.push(sensorDigital);
        if (HABILITAR_OPERACAO_INSERIR) {
            // Uma leitura real e duas leituras simuladas.
            await poolBancoDados.execute(
                'INSERT INTO registro (dataHora, distanciaCm, fkSensor) VALUES (UTC_TIMESTAMP(3) - INTERVAL 3 HOUR, ?, ?)',
                [sensorDigital, 1]
            );
            await poolBancoDados.execute(
                'INSERT INTO registro (dataHora, distanciaCm, fkSensor) VALUES (UTC_TIMESTAMP(3) - INTERVAL 3 HOUR, ?, ?)',
                [Math.min(400, sensorDigital + 20), 2]
            );
            await poolBancoDados.execute(
                'INSERT INTO registro (dataHora, distanciaCm, fkSensor) VALUES (UTC_TIMESTAMP(3) - INTERVAL 3 HOUR, ?, ?)',
                [Math.max(2, sensorDigital - 30), 5]
            );
            console.log('valores inseridos no banco: ', sensorDigital + ', ' + Math.min(400, sensorDigital + 20) + ', ' + Math.max(2, sensorDigital - 30));
        }

    });
    arduino.on('error', (mensagem) => {
        console.error(`Erro no arduino (Mensagem: ${mensagem})`)
    });
}

const servidor = (
    valoresSensorDigital
) => {
    const app = express();
    app.use((request, response, next) => {
        response.header('Access-Control-Allow-Origin', '*');
        response.header('Access-Control-Allow-Headers', 'Origin, Content-Type, Accept');
        next();
    });

    app.listen(SERVIDOR_PORTA, () => {
        console.log(`API executada com sucesso na porta ${SERVIDOR_PORTA}`);
    });
    app.get('/', (_, response) => {
        return response.sendFile(__dirname + '/index.html');
    });
    app.get('/sensores/digital', (_, response) => {
        return response.json(valoresSensorDigital);
    });
};
(async () => {
    const valoresSensorDigital = [];

    await serial(
        valoresSensorDigital
    );

    servidor(
        valoresSensorDigital
    );
})();
