# dat-acquino — InfoConnect

`npm install` e `npm start` para o banco local (`.env.dev`).

Na VM via túnel SSH, no PowerShell: `$env:AMBIENTE_PROCESSO="producao"; npm start` (`.env`, porta 3307). Para retornar ao local: `Remove-Item Env:AMBIENTE_PROCESSO`.

Cada leitura gera três INSERTs: sensor 1 real, sensor 2 +20 cm e sensor 5 -30 cm (simulados). Confira os IDs no seu banco. Gráfico: http://localhost:3300.

Base: https://github.com/BandTec/dat-acqu-ino (MIT). Use apenas credenciais de demonstração nos arquivos versionados.
