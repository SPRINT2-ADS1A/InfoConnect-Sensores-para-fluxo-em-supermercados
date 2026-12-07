var ambiente_processo = 'desenvolvimento';
var caminho_env = ambiente_processo === 'producao' ? '.env' : '.env.dev';

require('dotenv').config({ path: caminho_env });

var express = require('express');
var path = require('path');

var PORTA_APP = process.env.APP_PORT || 3333;
var HOST_APP = '127.0.0.1';

var app = express();

var usuarioRouter = require('./src/routes/usuarios');
var medidasRouter = require('./src/routes/medidas');
var dashboardRouter = require('./src/routes/dashboard');

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/usuarios', usuarioRouter);
app.use('/medidas', medidasRouter);
app.use('/dashboard', dashboardRouter);

app.listen(PORTA_APP, HOST_APP, function () {
    console.log(`
    ##   ##  ######   #####             ####       ##     ######     ##              ##  ##    ####    ######
    ##   ##  ##       ##  ##            ## ##     ####      ##      ####             ##  ##     ##         ##
    ##   ##  ##       ##  ##            ##  ##   ##  ##     ##     ##  ##            ##  ##     ##        ##
    ## # ##  ####     #####    ######   ##  ##   ######     ##     ######   ######   ##  ##     ##       ##
    #######  ##       ##  ##            ##  ##   ##  ##     ##     ##  ##            ##  ##     ##      ##
    ### ###  ##       ##  ##            ## ##    ##  ##     ##     ##  ##             ####      ##     ##
    ##   ##  ######   #####             ####     ##  ##     ##     ##  ##              ##      ####    ######


    Servidor do seu site já está rodando!
    Acesse: http://${HOST_APP}:${PORTA_APP}
    Ambiente: ${ambiente_processo}
`);
});
