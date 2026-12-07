# InfoConnect — Versão de demonstração | Padrão Web Data Viz

Versão acadêmica local. A estrutura segue HTML → routes → controllers → models → config.js → MySQL. A estrutura do site foi preservada. Esta versão contém novos dados de demonstração e remove a coluna simulado de registro. Os scripts são para uma instalação nova; faça backup de um banco anterior antes de substituir dados.

## 1. Instalação local (recomendada para a banca)

1. Instale MySQL 8.0+ e Node.js 20 ou 22. Use MySQL Workbench ou o cliente `mysql`.
2. Execute **apenas** `Banco de dados/01-infoconnect-local.sql`, como administrador, em um servidor onde ainda não exista o banco `infoconnect`. O arquivo cria o banco, tabelas, uma view, usuário de aplicação, quatro mercados e histórico fictício. Não execute os dois scripts na mesma instância. Se houver uma instalação antiga, faça backup primeiro; os scripts são para uma instalação nova, não uma migração. Não há DROP DATABASE automático.
3. No terminal, entre em `Algoritmos/web-data-viz`. O `.env.dev` incluído utiliza MySQL local na porta 3306 e credenciais fictícias de laboratório. Se a porta for 3307, altere `DB_PORT` nos dois projetos. Se alterar a senha SQL, altere os dois `.env.dev`. A recuperação da chave pública do MySQL é habilitada nas duas APIs apenas para endereços locais (incluindo o túnel SSH local), evitando `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` nesse ambiente.

```bash
npm install
npm start
```

Abra http://127.0.0.1:3333 (não abra os HTMLs pelo explorador de arquivos). A primeira instalação das dependências e o carregamento dos gráficos via CDN precisam de internet.

## 2. Contas fictícias de demonstração

| Usuário | E-mail | Senha | Acesso |
|---|---|---|---|
| Ana | ana@gmail.com | Ana@1234 | Gerente Aurora e Bela Vista |
| Bruno | bruno@gmail.com | Bruno@123 | Gerente Central e Primavera |
| Bia | bia@gmail.com | Bia@1234 | Funcionária Aurora (Ana) |
| Leo | leo@gmail.com | Leo@1234 | Funcionário Bela Vista (Ana) |
| Julia | julia@gmail.com | Julia@123 | Funcionária Central (Bruno) |
| Pedro | pedro@gmail.com | Pedro@123 | Funcionário Primavera (Bruno) |

Todas são contas fictícias para a demonstração. O cadastro abre preenchido com o Mercado Sol e a conta `carla@example.com` / `Carla@123`, ainda ausentes em uma instalação nova. Os campos continuam editáveis e passam pelas validações (8 a 72 caracteres, maiúscula, minúscula, número e símbolo). Se cadastrar o exemplo uma segunda vez, altere o CNPJ e o e-mail.

Quem possui mais de uma unidade seleciona a loja e pode alternar por **Trocar loja**. A interface mantém o sessionStorage para exibir a conta e a unidade selecionada. O servidor cria uma sessão temporária no login, usando um cookie HttpOnly com identificador aleatório e verificando o vínculo na tabela `acesso` a cada consulta protegida. A sessão expira em 8 horas ou ao reiniciar o servidor; o logout a invalida. Alterar o ID do navegador não concede acesso a outras lojas. Somente gerentes podem gerenciar funcionários da própria unidade. O cadastro continua gerando IDs automaticamente; setores e sensores de mercados recém-cadastrados são configurados pelo responsável no banco.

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
3. A captura identifica automaticamente o Arduino Uno pela porta serial. Confira os IDs de sensores no banco; o código original usa 1, 2 e 5. Abra http://localhost:3300 para o gráfico das leituras.
4. Para demonstração, foi mantido o comportamento de uma leitura física e duas derivadas (+20 cm e -30 cm). A tabela registro não possui coluna de origem: as três leituras são gravadas apenas com dataHora, distanciaCm e fkSensor. Não apresente as leituras derivadas como medições físicas independentes.
5. Confira no banco: `SELECT idRegistro, dataHora, distanciaCm, fkSensor FROM registro ORDER BY idRegistro DESC LIMIT 20;`. A dashboard atualiza a cada 5 segundos. A medição não identifica pessoas únicas. Passagem: leituras abaixo de 90 cm agrupadas quando o intervalo é de até 2 segundos; parada: duração estimada conforme a regra em regrasDashboard.js.

## 5. Indicadores e limites

Os registros iniciais são fictícios, gerados para oito semanas anteriores e dias já encerrados da semana atual. O SQL usa duas tabelas temporárias apenas para criar o histórico, sem adicionar tabelas permanentes. A dashboard avisa que é um ambiente demonstrativo. Não há mais classificação de origem no banco: dados físicos e demonstrativos não podem ser separados pelo campo registro. Os cálculos de KPIs, cobertura e histórico foram preservados; o agrupamento usa sensor e dataHora. A comparação é uma heurística, não comprova causa, venda, conversão ou pessoas únicas.

O modelo Workbench foi ajustado para retirar a coluna simulado. Abra o arquivo no Workbench para conferir o diagrama; o SQL é a referência de instalação. As senhas são texto puro para fins acadêmicos, como na versão original. Não publique esta versão na internet. A sessão em memória é suficiente para o servidor local de demonstração, não para um ambiente distribuído ou de produção.

## 6. Testes

Em `Algoritmos/web-data-viz`, rode `npm test` (testes HTTP com models simulados, sem banco real). Depois confira os passos em `VALIDACAO.md` com MySQL e Arduino. Os testes isolados não substituem a execução integral.
