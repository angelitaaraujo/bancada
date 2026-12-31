/* Ajuda (Como usar) e Tabela da rede (alternativa em texto ao desenho). */
(function () {
  'use strict';
  var BC = window.BC, U = BC.util;
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function criar(ctx) {
    var modelo = ctx.modelo;
    /* ---------- Tabela da rede ---------- */
    var sec = document.createElement('details'); sec.id = 'tabela-rede';
    sec.innerHTML = '<summary>Tabela da rede (a rede em texto)</summary><div id="tr-corpo"></div>';
    ctx.corpo.appendChild(sec);
    var corpo = sec.querySelector('#tr-corpo');
    function desenhar() {
      var p = modelo.projeto, nome = function (id) { var d = modelo.dispositivo(id); return d ? d.nome : '?'; }, u = BC.emBits;
      var h = '<p class="suave">É a mesma rede do desenho, em forma de lista. Serve para quem usa leitor de tela ou prefere ler.</p>';
      h += '<table class="med"><caption>Dispositivos</caption><thead><tr><th scope="col">Nome</th><th scope="col">Tipo</th><th scope="col">Camadas</th><th scope="col">Ligado a</th><th scope="col">Trava</th></tr></thead><tbody>';
      p.dispositivos.forEach(function (d) {
        var t = BC.catalogo.dispositivo(d.tipo), lig = p.cabos.filter(function (c) { return c.a[0] === d.id || c.b[0] === d.id; }).map(function (c) { var o = c.a[0] === d.id ? c.b[0] : c.a[0], r = modelo.taxaCabo(c), pt = BC.estadoCabo.pontas(p, c, null); return nome(o) + ' (' + (BC.catalogo.cabo(c.tipo) || { nome: c.tipo }).nome + ', ' + c.comprimento + ' m, ' + U.fmtTaxa(r.taxa) + ', ' + BC.estadoCabo.texto((c.a[0] === d.id ? pt.a : pt.b).estado).toLowerCase() + ')'; });
        h += '<tr><th scope="row">' + esc(d.nome) + '</th><td>' + esc(t ? t.nome : d.tipo) + '</td><td>' + (t ? t.camadas.join(', ') : '') + '</td><td>' + (lig.length ? lig.map(esc).join('<br>') : 'sem cabos') + '</td><td>' + esc(d.trava || 'editável') + '</td></tr>';
      });
      if (!p.dispositivos.length) h += '<tr><td colspan="5">A rede está vazia.</td></tr>';
      h += '</tbody></table><table class="med"><caption>Envios</caption><thead><tr><th scope="col">Nº</th><th scope="col">Tipo</th><th scope="col">De</th><th scope="col">Para</th><th scope="col">O quê</th><th scope="col">Começa em</th></tr></thead><tbody>';
      p.envios.forEach(function (e, i) {
        var q = e.tipo === 'arquivo' || e.tipo === 'pacote' ? U.fmtTamanho(e.tamanho || 1000, u) : e.tipo === 'fluxo' ? U.fmtTaxa(e.taxa) + ' por ' + U.fmtTempo(e.duracao || 10) : e.tipo === 'rajadas' ? (e.rajadas || 5) + ' rajadas de ' + (e.pacotes || 10) + ' pacotes' : (e.repeticoes || 1) + ' ping(s)';
        h += '<tr><th scope="row">' + (i + 1) + '</th><td>' + esc(e.tipo) + '</td><td>' + esc(nome(e.de)) + '</td><td>' + esc(nome(e.para)) + '</td><td>' + esc(q) + '</td><td>' + esc(U.fmtTempo(e.inicio || 0)) + '</td></tr>';
      });
      if (!p.envios.length) h += '<tr><td colspan="6">Nenhum envio.</td></tr>';
      corpo.innerHTML = h + '</tbody></table>';
    }
    sec.addEventListener('toggle', function () { if (sec.open) desenhar(); });
    modelo.aoMudar(function (que) { if (sec.open && que !== 'posicao') desenhar(); });

    /* ---------- Ajuda ---------- */
    var aj = document.createElement('section'); aj.id = 'ajuda'; aj.className = 'acess'; aj.hidden = true; aj.setAttribute('role', 'region'); aj.setAttribute('aria-labelledby', 'aj-t');
    aj.innerHTML = '<h2 id="aj-t">Como usar a Bancada</h2>' +
      '<ol><li><strong>Monte a rede.</strong> Clique num equipamento da paleta (à esquerda) e depois na área de desenho. Com o teclado, aperte Enter no equipamento.</li>' +
      '<li><strong>Ligue com cabos.</strong> Use a ferramenta <em>Cabo</em>: clique no primeiro equipamento (uma ponta) e no segundo (a outra ponta); depois o cabo é solto. A Bancada escolhe o cabo certo. Em cada ponta aparece um marcador: círculo verde (enlace estabelecido), triângulo laranja (ligado, ainda não funciona), quadrado vermelho (erro) e triângulo invertido (cabo caído). A linha mostra o tipo: reta (direto), tracejada (crossover), vazada (fibra), grossa com pontos (coaxial).</li>' +
      '<li><strong>Crie um envio.</strong> Use a ferramenta <em>Envio ✉</em>: clique em quem envia e em quem recebe, e escolha arquivo, fluxo, rajadas, pacote ou ping.</li>' +
      '<li><strong>Veja acontecer.</strong> Abra a vista <em>Tempo</em> e use Tocar, Passo ou "Ir ao fim". Clique num pacote para ver as camadas.</li>' +
      '<li><strong>Entenda os números.</strong> Abra "Medições, gargalo e previsão" no rodapé. Em Graduação, faça a previsão antes.</li>' +
      '<li><strong>Entregue.</strong> Se a professora passou uma atividade, use "Conferir meu trabalho" e depois <em>Entregar</em>.</li></ol>' +
      '<h3>Recursos da fase 2</h3><ul><li><strong>Endereçamento:</strong> botão Endereçamento planeja sub-redes IPv4 e IPv6 a partir do seu bloco individual.</li><li><strong>Planta:</strong> vista Planta mede o cabo pelo teto ou rodapé, confere 90 m + 10 m, calhas, rótulos e lista de materiais.</li><li><strong>Falhas e captura:</strong> na vista Tempo, derrube cabos ou equipamentos e baixe o pcap para o Wireshark.</li><li><strong>Acesso:</strong> botão de escala Acesso mostra ONT, modem, PPPoE, CGNAT e porta publicada.</li><li><strong>Passo a passo:</strong> na vista Tempo, "Próximo passo explicado" avança um acontecimento por vez (escuta do meio, colisão, recuo, switch aprendendo MAC) e explica em texto.</li><li><strong>Políticas BGP:</strong> em cada vizinho eBGP defina a relação (cliente, par, provedor), preferência local, MED, prepend e prefix-lists. A regra de trânsito (valley-free) vem da relação.</li><li><strong>BGP:</strong> no roteador informe o número do AS e as redes anunciadas; o botão BGP mostra os UPDATEs, o AS-PATH e o caminho escolhido, e permite derrubar uma sessão. Falhas de cabo na vista Tempo fazem o BGP reconvergir cerca de 0,5 s depois.</li><li><strong>TCP avançado:</strong> no envio de arquivo, marque abrir/encerrar a conexão para ver SYN, SYN-ACK, ACK e FIN. Escolha Reno ou CUBIC, e dê ao receptor um buffer e uma velocidade de leitura para ver a janela anunciada chegar a zero (controle de fluxo). Em Medições há cwnd, ssthresh, janela do receptor e fila.</li><li><strong>SDN:</strong> o Switch SDN só encaminha pelo que está na tabela de fluxos. O que não casa vai ao controlador (packet-in), que instala regras (flow-mod). Na seção SDN do switch escolha o controlador e crie regras manuais; a aba Tabelas mostra a tabela de fluxos com os contadores.</li><li><strong>Roteamento:</strong> o botão Roteamento mostra, passo a passo, Dijkstra, vetor de distância (com falha de enlace e contagem até o infinito) e OSPF. No roteador, escolha entre menos saltos e OSPF.</li><li><strong>Traceroute:</strong> crie um envio do tipo Traceroute entre dois computadores com IP. A tabela em "Medições" mostra cada salto; se faltar uma rota, o rastro para ali.</li><li><strong>Mapa e WAN:</strong> o botão de escala Mapa mostra a nuvem MAN, o roteador do provedor e os cabos link dedicado, Metro Ethernet e MPLS (centenas de km). No roteador, ligue a VPN para ligar duas filiais pela Internet.</li><li><strong>VLAN:</strong> no painel do switch (aba Configuração) escolha porta de acesso ou tronco; no roteador, escreva as subinterfaces (VLAN:IP/prefixo).</li><li><strong>IPv6:</strong> dê prefixo /64 às portas do roteador, marque "Usar IPv6" no envio e veja SLAAC e NDP na vista Tempo.</li><li><strong>DHCP e NAT:</strong> configure no painel do equipamento e veja as tabelas na aba Tabelas.</li></ul>' +
      '<h3>Atalhos</h3><ul><li>Alt+A: acessibilidade · Alt+1, Alt+2, Alt+3: abrir ou fechar os painéis · Alt+0: restaurar painéis</li><li>Ctrl+Z / Ctrl+Y: desfazer e refazer · Esc: cancelar a ferramenta · Espaço: tocar ou pausar (vista Tempo)</li><li>Setas movem o equipamento selecionado · Delete apaga · botão direito (ou tecla Menu): trocar por outro tipo</li></ul>' +
      '<h3>Precisa de ajuda para ler?</h3><p>O botão Acessibilidade muda cores (inclusive para daltonismo), tamanho do texto, fonte de leitura fácil e reduz o movimento. A "Tabela da rede" no rodapé mostra a rede em texto.</p>' +
      '<div class="linha"><button type="button" id="aj-fechar">Fechar</button></div>';
    document.body.appendChild(aj);
    function abrir(a) { aj.hidden = !a; ctx.botao.setAttribute('aria-expanded', a); if (a) aj.querySelector('#aj-fechar').focus(); else ctx.botao.focus(); }
    ctx.botao.addEventListener('click', function () { abrir(aj.hidden); });
    aj.querySelector('#aj-fechar').addEventListener('click', function () { abrir(false); });
    aj.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); abrir(false); } });
    return { abrir: abrir };
  }
  BC.ajuda = { criar: criar };
})();
