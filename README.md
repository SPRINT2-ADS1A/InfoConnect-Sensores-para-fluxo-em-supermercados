# InfoConnect — V5 | Padrão Web Data Viz

Versão acadêmica local. A estrutura segue HTML → routes → controllers → models → config.js → MySQL. O banco e as telas da V4 continuam compatíveis; preserve os arquivos `.env.dev`. Não recrie o banco se já estiver funcionando.

## 1. Instalação local (recomendada para a banca)

1. Instale MySQL 8.0+ e Node.js 20 ou 22. Use MySQL Workbench ou o cliente `mysql`.
2. Execute **apenas** `Banco de dados/01-infoconnect-local.sql`, como administrador, em um servidor onde ainda não exista o banco `infoconnect`. O arquivo cria o banco, tabelas, uma view, usuário de aplicação, sete mercados e histórico fictício. Não execute os dois scripts na mesma instância. Se houver uma instalação antiga, faça backup primeiro; os scripts são para uma instalação nova, não uma migração. Não há DROP DATABASE automático.
3. No terminal, entre em `Algoritmos/web-data-viz`. O `.env.dev` incluído utiliza MySQL local na porta 3306 e credenciais fictícias de laboratório. Se a porta for 3307, altere `DB_PORT` nos dois projetos. Se alterar a senha SQL, altere os dois `.env.dev`. A recuperação da chave pública do MySQL é habilitada nas duas APIs apenas para endereços locais (incluindo o túnel SSH local), evitando `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` nesse ambiente.

```bash
npm install
npm start
```

Abra http://127.0.0.1:3333 (não abra os HTMLs pelo explorador de arquivos). A primeira instalação das dependências e o carregamento dos gráficos via CDN precisam de internet.

## 2. Contas fictícias de demonstração

| Usuário | E-mail | Senha | Acesso |
|---|---|---|---|
| Ana | ana@example.com | TesteAurora01 | Gerente de seis mercados |
| Bruno | bruno@example.com | TesteAurora02 | Funcionário Aurora |
| Pedro | pedro@example.com | TesteCentral01 | Gerente Central |
| Julia | julia@example.com | TesteCentral02 | Funcionária Central |
| Rafael | rafael@example.com | TesteRede01 | Funcionário de Aurora e Central |

A dashboard usa a mesma página para todos os mercados. Quem possui acesso a mais de uma unidade seleciona a loja em `selecionar-loja.html` e pode trocar pela ação **Trocar loja**. Quem tem apenas uma unidade entra diretamente. O gerenciamento de funcionários possui página própria, acessível pela ação **Gerenciar equipe**. O site usa sessionStorage, como o Web Data Viz. O servidor consulta o vínculo do ID informado em `acesso`; o ID pode ser alterado pelo navegador e não é uma autenticação segura; `administrador=1` libera o gerenciamento de funcionários. O gerente não pode editar uma conta compartilhada com outros mercados: pode remover apenas o vínculo da própria loja. O novo cadastro gera o ID automaticamente. Setores e sensores de novos supermercados precisam ser cadastrados no banco pelo responsável pela instalação. A exclusão de um funcionário remove a conta apenas quando ela não possui mais vínculos.

## 3. VM Linux (alternativa ao banco local)

Na VM, instale MySQL Server 8.0+ e execute o script de VM em uma instalação nova. Transfira o arquivo para a VM (por SCP, por exemplo). Execute no Linux:

```bash
sudo mysql < 02-infoconnect-vm.sql
```

Se o root usa senha: `mysql -u root -p < 02-infoconnect-vm.sql`.

No computador que executará o site e a captura, abra um túnel SSH. Substitua USUARIO e IP_DA_VM pelos dados reais:

```bash
ssh -N -L 3307:127.0.0.1:3306 USUARIO@IP_DA_VM
```

Mantenha esse terminal aberto. Em `Algoritmos/web-data-viz` **e** `Arquitetura Computacional/APIs/dat-acquino`, copie o conteúdo do `.env.vm.exemplo` para `.env.dev` (a porta passa para 3307). Não é necessário liberar a porta 3306 na internet. Inicie o site e a captura no computador, com o túnel ativo. O site só escuta em 127.0.0.1; use a VM apenas como banco por túnel SSH.

## 4. Arduino e API de captura

1. Conecte o HC-SR04 ao Arduino conforme o código: Trigger D12, Echo D13, VCC 5V e GND (Arduino Uno). Instale a biblioteca Ultrasonic que fornece `distanceRead()` e carregue `Arquitetura Computacional/codigo-arduino/codigo-arduino.ino`.
2. Feche o monitor serial do Arduino IDE. Entre em `Arquitetura Computacional/APIs/dat-acquino` e execute `npm install` e `npm start`.
3. Se a porta serial não for encontrada, preencha `SERIAL_PORT=COM3` no Windows (ajuste o número), ou `SERIAL_PORT=/dev/ttyACM0` no Linux. O sensor real padrão é `SENSOR_REAL=1`, do Mercado Aurora. Configure `SUPERMERCADOS` e o ID de sensor conforme o banco. Abra http://127.0.0.1:3300 para o gráfico das últimas leituras.
4. Por padrão `SIMULAR_SETORES=false`: a captura grava somente o sensor físico. Para demonstrar outros setores, use `SIMULAR_SETORES=true`; as leituras derivadas são gravadas com `simulado=1`. O sensor físico recebe a leitura original, sem variação.
5. Confira no banco: `SELECT idRegistro, dataHora, distanciaCm, fkSensor, simulado FROM registro ORDER BY idRegistro DESC LIMIT 20;`. A dashboard atualiza a cada 5 segundos. A medição de distância não identifica pessoas únicas. Passagem: leituras abaixo de 90 cm agrupadas quando o intervalo é de até 2 segundos; parada: duração estimada de pelo menos 3 segundos.

## 5. Indicadores e limites

Os registros iniciais são fictícios, gerados para oito semanas anteriores e dias já encerrados da semana atual, com quantidade diferente da V4. Os dados de um banco existente não são modificados. O SQL agora usa duas tabelas temporárias apenas para criar o histórico, sem alterar as oito tabelas permanentes. A antiga view vw_passagem não é necessária: o agrupamento é feito com for em regrasDashboard.js. A dashboard avisa quando o período possui leituras simuladas. Exibe números parciais sem zerar os setores, mas não atribui nota de comparação se a cobertura semanal ou as quatro semanas históricas não estiverem completas. A leitura física é identificada separadamente. A comparação é uma heurística, não comprova causa, venda, conversão ou pessoas únicas. O calendário de eventos original contém datas de 2026/2027.

O modelo Workbench da V4 foi mantido porque as oito tabelas não mudaram; abra no Workbench e valide o diagrama. A view antiga, se presente, não é mais utilizada. O SQL é a referência de instalação. Senhas de usuários são armazenadas diretamente em texto puro, como no Web Data Viz original; isso não é adequado para produção. Não há cookies, tokens nem crypto. Apenas sessionStorage. Não publique esta versão na internet: o ID do usuário pode ser alterado manualmente. As credenciais de banco incluídas são apenas demonstrativas; troque-as em ambiente real. Esta versão é para laboratório, não um sistema homologado para exposição pública.

## 6. Testes

Em `Algoritmos/web-data-viz`, rode `npm test` (os testes isolados usam apenas Node, sem MySQL). Depois, com MySQL e Arduino reais, confira os passos em `VALIDACAO.md`. A execução integral com hardware, dependências e MySQL não foi realizada no ambiente de revisão.
