// importa os bibliotecas necessários
const serialport = require('serialport');
const express = require('express');
const mysql = require('mysql2');

// constantes para configurações
const SERIAL_BAUD_RATE = 9600;
const SERVIDOR_PORTA = 3300;

// habilita ou desabilita a inserção de dados no banco de dados
const HABILITAR_OPERACAO_INSERIR = true;

// supermercados cujos setores recebem as leituras
// lista vazia = todos os supermercados cadastrados; para limitar, coloque os ids: [1, 3, 4]
const SUPERMERCADOS = [];

// ---------- Variação entre setores ----------
// Só existe um sensor físico. Para simular setores diferentes, cada setor recebe
// a leitura real com uma variação própria:
//   * quando alguém passa (< 90 cm), cada setor "vê" a pessoa ou não, sorteado uma vez
//     por passagem, com a chance daquele setor (setores mais movimentados veem mais);
//   * a distância de cada setor varia um pouco em volta da leitura real;
//   * o setor que não viu a pessoa recebe uma leitura de corredor vazio.
// A decisão vale até a pessoa sair (leitura >= 90), para não quebrar uma parada em várias passagens.
const DISTANCIA_PASSAGEM = 90;          // mesma regra da dashboard
const CHANCES_VER = [1.0, 0.85, 0.7, 0.55, 0.45, 0.35]; // por ordem dos sensores dentro de cada mercado; o 1º sempre vê
const VARIACAO_CM = 8;                  // até 8 cm a mais ou a menos em cada setor

// número inteiro aleatório entre min e max
function sortear(min, max) {
    return Math.floor(min + Math.random() * (max - min + 1));
}

// mantém a distância entre min e max
function limitar(valor, min, max) {
    return Math.min(max, Math.max(min, valor));
}

// função para comunicação serial
const serial = async (
    valoresSensorDigital,
) => {

    // conexão com o banco de dados MySQL
    let poolBancoDados = mysql.createPool(
        {
            host: '127.0.0.1',
            user: 'infoconnect_app',
            password: 'Arduino123@',
            database: 'infoconnect',
            port: 3307
        }
    ).promise();

    // busca os sensores ativos de todos os setores dos supermercados
    // (o único sensor físico grava em todos eles, com a variação de cada setor)
    const filtrarMercados = SUPERMERCADOS.length > 0;
    const [linhasSensores] = await poolBancoDados.query(
        `SELECT sensor.idSensor, setor.fkSupermercado FROM sensor
         JOIN setor ON setor.idSetor = sensor.fkSetor
         WHERE sensor.status = 'Ativo' ${filtrarMercados ? 'AND setor.fkSupermercado IN (?)' : ''}
         ORDER BY setor.fkSupermercado, sensor.idSensor`,
        filtrarMercados ? [SUPERMERCADOS] : []
    );
    const idsSensores = linhasSensores.map((linha) => linha.idSensor);

    // posição de cada sensor dentro do seu próprio mercado (0 = principal, sempre vê)
    const posicoesNoMercado = [];
    const contagemPorMercado = {};
    linhasSensores.forEach((linha) => {
        const posicao = contagemPorMercado[linha.fkSupermercado] || 0;
        posicoesNoMercado.push(posicao);
        contagemPorMercado[linha.fkSupermercado] = posicao + 1;
    });

    // chance de o sensor na posição i (da lista geral) ver uma passagem
    function chanceDoSensor(i) {
        return CHANCES_VER[posicoesNoMercado[i] % CHANCES_VER.length];
    }

    if (idsSensores.length == 0) {
        const alvo = filtrarMercados ? `nos supermercados ${SUPERMERCADOS.join(', ')}` : 'em nenhum supermercado';
        console.log(`Nenhum sensor ativo encontrado ${alvo}: as leituras não serão gravadas no banco`);
    } else {
        console.log(`Gravando cada leitura em ${idsSensores.length} sensores de ${Object.keys(contagemPorMercado).length} supermercado(s)`);
        linhasSensores.forEach((linha, i) => {
            console.log(`  mercado ${linha.fkSupermercado} / sensor ${linha.idSensor}: vê ${Math.round(chanceDoSensor(i) * 100)}% das passagens`);
        });
    }

    // sensores que estão vendo a passagem atual (vazio = ninguém passando)
    let quemVe = null;

    // transforma a leitura real numa leitura diferente para cada sensor
    function leiturasVariadas(distanciaReal) {
        const alguemPassando = distanciaReal < DISTANCIA_PASSAGEM;

        if (alguemPassando && quemVe == null) {
            // começou uma passagem: sorteia uma vez quais setores veem a pessoa
            quemVe = idsSensores.map((_, i) => Math.random() < chanceDoSensor(i));
        } else if (!alguemPassando) {
            quemVe = null;
        }

        return idsSensores.map((idSensor, i) => {
            let distancia;
            if (alguemPassando && quemVe[i]) {
                // vê a pessoa: perto da leitura real, sem passar de 89 cm
                distancia = limitar(distanciaReal + sortear(-VARIACAO_CM, VARIACAO_CM), 2, DISTANCIA_PASSAGEM - 1);
            } else if (alguemPassando) {
                // não viu: corredor vazio naquele setor
                distancia = sortear(120, 250);
            } else {
                // ninguém passando: leitura real com variação, sem cair abaixo de 90 cm
                distancia = limitar(distanciaReal + sortear(-VARIACAO_CM, VARIACAO_CM), DISTANCIA_PASSAGEM, 400);
            }
            return { idSensor, distancia };
        });
    }

    // lista as portas seriais disponíveis e procura pelo Arduino
    const portas = await serialport.SerialPort.list();
    const portaArduino = portas.find((porta) => porta.vendorId == 2341 && porta.productId == 43);
    if (!portaArduino) {
        throw new Error('O arduino não foi encontrado em nenhuma porta serial');
    }

    // configura a porta serial com o baud rate especificado
    const arduino = new serialport.SerialPort(
        {
            path: portaArduino.path,
            baudRate: SERIAL_BAUD_RATE
        }
    );

    // evento quando a porta serial é aberta
    arduino.on('open', () => {
        console.log(`A leitura do arduino foi iniciada na porta ${portaArduino.path} utilizando Baud Rate de ${SERIAL_BAUD_RATE}`);
    });

    // processa os dados recebidos do Arduino
    arduino.pipe(new serialport.ReadlineParser({ delimiter: '\r\n' })).on('data', async (data) => {
        console.log(data);
        const valores = data.split(';');
        const sensorDigital = parseInt(valores[0]);

        // armazena os valores dos sensores nos arrays correspondentes
        valoresSensorDigital.push(sensorDigital);

        // insere os dados no banco de dados (se habilitado)
        if (HABILITAR_OPERACAO_INSERIR && idsSensores.length > 0 && !isNaN(sensorDigital)) {

            // um único INSERT grava a leitura variada de cada sensor
            const leituras = leiturasVariadas(sensorDigital);
            const marcadores = leituras.map(() => '(?, ?)').join(', ');
            const valoresInsert = leituras.flatMap((leitura) => [leitura.distancia, leitura.idSensor]);
            await poolBancoDados.execute(
                `INSERT INTO registro (distanciaCm, fkSensor) VALUES ${marcadores}`,
                valoresInsert
            );
            console.log(`leitura real ${sensorDigital} cm -> ` +
                leituras.map((leitura) => `sensor ${leitura.idSensor}: ${leitura.distancia}`).join(' | '));
        }

    });

    // evento para lidar com erros na comunicação serial
    arduino.on('error', (mensagem) => {
        console.error(`Erro no arduino (Mensagem: ${mensagem}`)
    }); 
}

// função para criar e configurar o servidor web
const servidor = (
    valoresSensorDigital
) => {
    const app = express();

    // configurações de requisição e resposta
    app.use((request, response, next) => {
        response.header('Access-Control-Allow-Origin', '*');
        response.header('Access-Control-Allow-Headers', 'Origin, Content-Type, Accept');
        next();
    });

    // inicia o servidor na porta especificada
    app.listen(SERVIDOR_PORTA, () => {
        console.log(`API executada com sucesso na porta ${SERVIDOR_PORTA}`);
    });

    // define os endpoints da API para cada tipo de sensor
    app.get('/sensores/digital', (_, response) => {
        return response.json(valoresSensorDigital);
    });
}

// função principal assíncrona para iniciar a comunicação serial e o servidor web
(async () => {
    // arrays para armazenar os valores dos sensores
    const valoresSensorDigital = [];

    // inicia a comunicação serial
    await serial(
        valoresSensorDigital
    );

    // inicia o servidor web
    servidor(
        valoresSensorDigital
    );
})();