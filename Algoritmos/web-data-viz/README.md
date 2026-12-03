# InfoConnect

1. Execute `src/database/scriptbanco.sql` em um banco novo. Ele cria as tabelas e insere os dois supermercados de exemplo. Para experimentar o cadastro de um supermercado pela página, execute apenas a parte anterior a “Dados de teste”.
2. Copie `.env.dev.exemplo` para `.env.dev` e preencha o host, a porta e as credenciais do seu MySQL.
3. Na pasta de app.js, execute `npm ci` e depois `npm start`. Acesse http://localhost:3333/login.html.

| Mercado | Perfil | E-mail | Senha de teste |
|---|---|---|---|
| Aurora | Gerente | ana@example.com | TesteAurora01 |
| Aurora | Funcionário | bruno@example.com | TesteAurora02 |
| Central | Gerente | pedro@example.com | TesteCentral01 |
| Central | Funcionário | julia@example.com | TesteCentral02 |

A dashboard consulta os setores e registros do supermercado do login. O filtro de setor atualiza os indicadores e os gráficos. Cada leitura abaixo de 90 cm conta como uma aproximação. As leituras de exemplo recebem a data da execução do SQL para aparecerem no período de sete dias. O resultado inicial esperado é de duas aproximações em cada mercado. Os gráficos carregam Chart.js por CDN.

O gerente pode cadastrar, editar e excluir funcionários. Conforme o padrão de aula, esta versão usa sessionStorage e verifica o perfil no navegador. A API não autentica as requisições de gerenciamento e o banco usa senhas em texto simples. Use contas fictícias no ambiente de aula.
