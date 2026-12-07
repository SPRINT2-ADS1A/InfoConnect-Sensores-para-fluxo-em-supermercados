// Testes HTTP com models substituídos em memória. Não utilizam MySQL.
var test = require('node:test');
var assert = require('node:assert/strict');
var express = require('express');
var fs = require('fs');
var path = require('path');
var usuarios = require('../src/models/usuarioModel');
var medidas = require('../src/models/medidaModel');
var dashboard = require('../src/models/dashboardModel');
var sql = fs.readFileSync(path.join(__dirname, '../src/database/01-infoconnect-local.sql'), 'utf8');
var contas = Array.from(sql.match(/INSERT INTO usuario[^;]+;/)[0].matchAll(/\('([^']+)', '([^']+)', '([^']+)'\)/g), function (m, i) { return { id: i+1, nome: m[1], email: m[2], senha: m[3] }; });
var acessos = Array.from(sql.match(/INSERT INTO acesso[^;]+;/)[0].matchAll(/\((\d+),\s*(\d+),\s*(\d+)\)/g), function (m) { return { id: Number(m[1]), fkSupermercado: Number(m[2]), administrador: Number(m[3]) }; });
var mercados = ['', 'Mercado Aurora', 'Mercado Central', 'Mercado Bela Vista', 'Mercado Primavera'];
function lojas(id) { return acessos.filter(a => a.id === Number(id)).map(a => ({fkSupermercado:a.fkSupermercado, mercado:mercados[a.fkSupermercado], administrador:a.administrador})); }
usuarios.autenticar = async (email, senha) => {var u=contas.find(c=>c.email===email&&c.senha===senha); return u ? lojas(u.id).map(l=>({...l,id:u.id,nome:u.nome,email:u.email})) : [];};
usuarios.buscarAcesso = async (id, mercado) => lojas(id).filter(a=>a.fkSupermercado===Number(mercado));
usuarios.listarLojas = async id => lojas(id);
usuarios.listar = async () => [];
usuarios.criarFuncionario = async () => ({insertId: 7});
usuarios.editar = async () => ({affectedRows: 1});
usuarios.excluir = async () => ({affectedRows: 1});
usuarios.cadastrar = async () => ({fkSupermercado: 5});
medidas.listarSetores = async id => [{idSetor: 1, fkSupermercado: id}];
medidas.buscarAproximacoes = async () => [];
dashboard.buscarMercado = async id => [{nomeFantasia:mercados[id]}];
dashboard.listarSetores = async () => [];
dashboard.buscarLeituras = async () => [];
dashboard.buscarSensores = async () => [];
dashboard.buscarCobertura = async () => [];
var app = express();app.use(express.json());
app.use('/usuarios', require('../src/routes/usuarios'));
app.use('/medidas', require('../src/routes/medidas'));
app.use('/dashboard', require('../src/routes/dashboard'));
test('login, vínculos, autorização e logout usando os dados do SQL', async function(t){
 var server = app.listen(0,'127.0.0.1'); await new Promise(r=>server.once('listening',r)); t.after(()=>server.close());
 var base='http://127.0.0.1:'+server.address().port;
 function req(url,cookie,method='GET',body){return fetch(base+url,{method,headers:{...(cookie?{cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});}
 async function login(email,senha){var r=await req('/usuarios/autenticar',null,'POST',{emailServer:email,senhaServer:senha});assert.equal(r.status,200);assert.match(r.headers.get('set-cookie'),/HttpOnly/i);return {cookie:r.headers.get('set-cookie').split(';')[0],data:await r.json()};}
 var ana,bruno,bia;
 await t.test('login válido e senha inválida',async()=>{ana=await login('ana@gmail.com','Ana@1234');bruno=await login('bruno@gmail.com','Bruno@123');bia=await login('bia@gmail.com','Bia@1234');assert.equal((await req('/usuarios/autenticar',null,'POST',{emailServer:'ana@gmail.com',senhaServer:'errada'})).status,403);});
 await t.test('cada gerente vê exatamente duas lojas',async()=>{assert.deepEqual(ana.data.lojas.map(l=>l.fkSupermercado),[1,3]);assert.deepEqual(bruno.data.lojas.map(l=>l.fkSupermercado),[2,4]);assert.deepEqual(bia.data.lojas.map(l=>l.fkSupermercado),[1]);});
 await t.test('requisição sem sessão e consulta de usuário alheio são bloqueadas',async()=>{assert.equal((await req('/medidas/setores/1')).status,401);assert.equal((await req('/dashboard/1')).status,401);assert.equal((await req('/usuarios/2/lojas',ana.cookie)).status,403);assert.equal((await req('/usuarios/1/lojas',ana.cookie)).status,200);});
 await t.test('medidas e dashboard verificam o vínculo real, ignorando ID enviado',async()=>{assert.equal((await req('/medidas/setores/1',ana.cookie)).status,200);assert.equal((await req('/medidas/setores/2?idUsuario=2',ana.cookie)).status,403);assert.equal((await req('/medidas/aproximacoes/2?inicio=2026-11-01&fim=2026-12-01',ana.cookie)).status,403);assert.equal((await req('/dashboard/2?idUsuario=2',ana.cookie)).status,403);assert.equal((await req('/dashboard/1',ana.cookie)).status,200);assert.equal((await req('/dashboard/3',ana.cookie)).status,200);assert.equal((await req('/dashboard/4',bruno.cookie)).status,200);});
 await t.test('funcionário não ganha permissão de gerente alterando o ID',async()=>{assert.equal((await req('/usuarios/funcionarios?fkSupermercado=1&idUsuario=1',bia.cookie)).status,403);assert.equal((await req('/usuarios/funcionarios?fkSupermercado=2&idUsuario=2',ana.cookie)).status,403);assert.equal((await req('/usuarios/funcionarios?fkSupermercado=1',ana.cookie)).status,200);assert.equal((await req('/usuarios/funcionarios?fkSupermercado=1',bia.cookie,'POST',{nome:'Teste',email:'teste@example.com',senha:'Teste@12'})).status,403);assert.equal((await req('/usuarios/funcionarios/7?fkSupermercado=2',ana.cookie,'PUT',{nome:'Teste',email:'teste@example.com'})).status,403);assert.equal((await req('/usuarios/funcionarios/7?fkSupermercado=2',ana.cookie,'DELETE')).status,403);});
 await t.test('cadastro aceita senha simples válida e recusa senha fraca',async()=>{var novo={nomeFantasiaServer:'Mercado Sol',cnpjServer:'66777888000199',nomeServer:'Carla Souza',cpfServer:'34567890123',telefoneServer:'11988880009',emailServer:'carla@example.com',senhaServer:'Carla@123',cepServer:'04100000',ufServer:'SP',cidadeServer:'São Paulo',logradouroServer:'Rua do Sol',numeroServer:'100'};assert.equal((await req('/usuarios/cadastrar',null,'POST',{...novo,senhaServer:'12345678'})).status,400);assert.equal((await req('/usuarios/cadastrar',null,'POST',novo)).status,201);});
 await t.test('logout invalida a sessão no servidor',async()=>{assert.equal((await req('/usuarios/sair',ana.cookie,'POST')).status,204);assert.equal((await req('/medidas/setores/1',ana.cookie)).status,401);});
});
