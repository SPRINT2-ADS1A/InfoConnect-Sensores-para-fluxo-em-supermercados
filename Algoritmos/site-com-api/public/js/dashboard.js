      var graficoDiario;
      var graficoHorarios;

      function dataSql(data) {
        var ano = data.getFullYear();
        var mes = String(data.getMonth() + 1).padStart(2, "0");
        var dia = String(data.getDate()).padStart(2, "0");
        return ano + "-" + mes + "-" + dia;
      }

      function iniciarDashboard() {
        if (validarSessao()) {
          nome_supermercado.textContent = sessionStorage.NOME_SUPERMERCADO;
          carregarDados();
        }
      }

      function carregarDados() {
        var hoje = new Date();
        var inicio = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 6);
        var fim = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);
        texto_periodo.textContent = "Período: " + inicio.toLocaleDateString("pt-BR") + " a " + hoje.toLocaleDateString("pt-BR");

        fetch("/medidas/setores/" + sessionStorage.FK_SUPERMERCADO)
          .then(function (resposta) {
            if (!resposta.ok) { throw new Error("Erro ao carregar setores."); }
            return resposta.json();
          }).then(function (setores) {
            var url = "/medidas/aproximacoes/" + sessionStorage.FK_SUPERMERCADO +
                      "?inicio=" + dataSql(inicio) + "&fim=" + dataSql(fim);
            return fetch(url).then(function (resposta) {
              if (!resposta.ok) { throw new Error("Erro ao carregar aproximacoes."); }
              return resposta.json();
            }).then(function (leituras) {
              var filtro = document.getElementById("filtro_setor");
              filtro.replaceChildren(new Option("Visão geral", ""));
              setores.forEach(function (setor) {
                filtro.add(new Option(setor.nomeSetor, setor.idSetor));
              });
              filtro.onchange = function () {
                if (filtro.value === "") {
                  montarDashboard(setores, leituras, inicio);
                } else {
                  var id = Number(filtro.value);
                  montarDashboard(setores.filter(s => s.idSetor === id), leituras.filter(r => r.idSetor === id), inicio);
                }
              };
              filtro.onchange();
            });
          }).catch(function (erro) {
            texto_periodo.textContent = erro.message;
          });
      }

      function montarDashboard(setores, leituras, inicio) {
        var dias = [0, 0, 0, 0, 0, 0, 0];
        var nomesDias = [];
        var datasDias = [];
        var horarios = [0, 0, 0, 0];
        var nomesHorarios = ["08h–12h", "12h–16h", "16h–20h", "Outros horários"];
        var pontos = [];

        for (var i = 0; i < 7; i++) {
          var data = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i);
          datasDias.push(dataSql(data));
          nomesDias.push(data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }));
        }
        for (var i = 0; i < setores.length; i++) {
          pontos.push({
            idSetor: setores[i].idSetor,
            nomeSetor: setores[i].nomeSetor,
            gondola: setores[i].gondola,
            total: 0
          });
        }
        for (var i = 0; i < leituras.length; i++) {
          var dataLeitura = leituras[i].dataHora.substring(0, 10);
          var horaLeitura = Number(leituras[i].dataHora.substring(11, 13));

          for (var d = 0; d < 7; d++) {
            if (dataLeitura == datasDias[d]) { dias[d]++; }
          }
          if (horaLeitura >= 8 && horaLeitura < 12) { horarios[0]++; }
          else if (horaLeitura >= 12 && horaLeitura < 16) { horarios[1]++; }
          else if (horaLeitura >= 16 && horaLeitura < 20) { horarios[2]++; }
          else { horarios[3]++; }

          for (var p = 0; p < pontos.length; p++) {
            if (leituras[i].idSetor == pontos[p].idSetor) { pontos[p].total++; }
          }
        }

        total_aproximacoes.textContent = leituras.length.toLocaleString("pt-BR");
        total_setores.textContent = setores.length;

        var totalComLeitura = 0;
        for (var p = 0; p < pontos.length; p++) {
          if (pontos[p].total > 0) { totalComLeitura++; }
        }
        setores_ativos.textContent = totalComLeitura + " de " + setores.length;

        var maiorHorario = 0;
        for (var i = 1; i < horarios.length; i++) {
          if (horarios[i] > horarios[maiorHorario]) { maiorHorario = i; }
        }
        if (leituras.length > 0) {
          var faixas = [];
          for (var i = 0; i < horarios.length; i++) {
            if (horarios[i] === horarios[maiorHorario]) faixas.push(nomesHorarios[i]);
          }
          faixa_maior.textContent = faixas.join(" e ");
          total_faixa.textContent = horarios[maiorHorario] + (faixas.length > 1 ? " leituras em cada faixa" : " leituras nessa faixa");
        } else {
          faixa_maior.textContent = "Sem leituras";
          total_faixa.textContent = "Nenhuma aproximação no período";
        }

        if (graficoDiario) { graficoDiario.destroy(); }
        if (graficoHorarios) { graficoHorarios.destroy(); }
        graficoDiario = new Chart(document.getElementById("myChart1"), {
          type: "bar",
          data: {
            labels: nomesDias,
            datasets: [{ label: "Leituras de aproximação", data: dias, backgroundColor: "#318B2F" }]
          },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
        });
        graficoHorarios = new Chart(document.getElementById("myChart2"), {
          type: "pie",
          data: {
            labels: nomesHorarios,
            datasets: [{ data: horarios, backgroundColor: ["#1688F0", "#318B2F", "#88C9FF", "#F5A623"] }]
          },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
        });

        legenda_horarios.innerHTML = "";
        for (var i = 0; i < nomesHorarios.length; i++) {
          var paragrafo = document.createElement("p");
          paragrafo.textContent = nomesHorarios[i] + ": " + horarios[i] + " leituras";
          legenda_horarios.appendChild(paragrafo);
        }

        div_pontos.innerHTML = "";
        texto_pontos.textContent = "Setores cadastrados: " + setores.length + ". Período selecionado: últimos 7 dias.";
        for (var i = 0; i < pontos.length; i++) {
          var cartao = document.createElement("div");
          cartao.className = "cardPonto";
          var titulo = document.createElement("h3");
          titulo.textContent = pontos[i].nomeSetor;
          var gondola = document.createElement("p");
          gondola.textContent = "Gôndola: " + pontos[i].gondola;
          var total = document.createElement("p");
          total.textContent = pontos[i].total + " leituras abaixo de 90 cm";
          var observacao = document.createElement("p");
          observacao.textContent = "Não representa clientes únicos.";
          cartao.appendChild(titulo);
          cartao.appendChild(gondola);
          cartao.appendChild(total);
          cartao.appendChild(observacao);
          div_pontos.appendChild(cartao);
        }
      }

      iniciarDashboard();

      document.getElementById("sair").onclick = limparSessao;
