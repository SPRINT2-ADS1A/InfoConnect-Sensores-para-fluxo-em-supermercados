# Roteiro de validação para a banca

## Instalação
- Faça backup do banco anterior se houver. Em um MySQL novo, execute apenas `Banco de dados/01-infoconnect-local.sql` (local) ou `02-infoconnect-vm.sql` (VM). Não execute os dois.
- Entre em `Algoritmos/web-data-viz`, execute `npm ci` e `npm start`. Abra http://127.0.0.1:3333.

## Acessos
1. Ana: `ana@gmail.com` / `Ana@1234`. Deve listar Aurora e Bela Vista.
2. Bruno: `bruno@gmail.com` / `Bruno@123`. Deve listar Central e Primavera.
3. Funcionários: Bia, Leo, Julia e Pedro (ver README). Cada um deve entrar diretamente em sua unidade, sem gerenciamento de equipe.
4. Teste a troca de mercado entre as duas unidades autorizadas de um gerente. A dashboard deve mudar o nome, indicadores e setores.
5. Confirme que consultas a mercados sem vínculo retornam 403 e que requisições sem sessão retornam 401. Rode `npm test` para conferir esses casos isoladamente.
6. Clique em Sair e tente voltar à dashboard. Deve exigir um novo login.

## Cadastro
Abra o cadastro e confirme o Mercado Sol fictício. Os dados já estão preenchidos; clique em Finalizar Cadastro. Entre como `carla@example.com` / `Carla@123`. O novo mercado ainda não tem sensores ou setores: configure-os no banco antes de esperar KPIs. O formulário não registra um mercado automaticamente ao abrir.

## Captura
Verifique IDs 1, 2 e 5 no banco, conecte o Arduino e rode a API de captura. Confira novos INSERTs em registro. A primeira leitura é física; as outras duas são derivadas para demonstração. Nenhuma delas utiliza uma coluna simulado.

## O que mudou
- Sessão de servidor em `src/sessao.js`; as rotas existentes validam a sessão e a relação em acesso. O navegador não decide a identidade.
- SQL com quatro mercados e seis contas demonstrativas, validação de senha e cadastro pré-preenchido.
- Remoção da coluna simulado em SQL, Workbench, consultas, dashboard e captura. A regra dos demais KPIs foi preservada.

## Limite
Os testes automatizados usam respostas de models substituídas em memória e verificam o fluxo HTTP. MySQL, VM, Workbench e Arduino devem ser validados no equipamento do grupo. O ZIP não inclui node_modules; reinstale as dependências.
