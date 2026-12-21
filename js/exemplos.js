/* Projetos de exemplo embutidos (montados em JS, sem fetch, para funcionar por file://). */
(function () {
  'use strict';
  var BC = window.BC;

  function nova(titulo) { var m = BC.modelo.criar(); m.projeto.meta.titulo = titulo; return m; }
  function fim(m) { var p = JSON.parse(JSON.stringify(m.projeto)); p.meta.seq = p.meta.seq || 0; return p; }
  /* ajusta a placa dos dois lados do cabo */
  function limitar(m, c, taxa) { m.configurarPorta(c.a[0], c.a[1], { nic: taxa }); m.configurarPorta(c.b[0], c.b[1], { nic: taxa }); }

  var LISTA = [
    { id: 'hub5', nome: 'Cinco computadores num hub', nivel: 'Técnico',
      descricao: 'Cinco computadores ligados a um hub, todos mandando arquivos ao mesmo tempo. Veja as colisões (⚡) na vista Tempo. Depois, troque o hub por um switch (botão direito no hub) e rode de novo.',
      montar: function () {
        var m = nova('Cinco computadores num hub'), h = m.adicionar('hub', 520, 260), pcs = [];
        [[300, 120], [740, 120], [260, 360], [780, 360], [520, 460]].forEach(function (xy) { var d = m.adicionar('pc', xy[0], xy[1]); m.ligar(d.id, h.id, 'cat5e', 15); pcs.push(d); });
        m.adicionarEnvio({ tipo: 'arquivo', de: pcs[0].id, para: pcs[1].id, tamanho: 1e6 });
        m.adicionarEnvio({ tipo: 'arquivo', de: pcs[2].id, para: pcs[3].id, tamanho: 1e6 });
        m.adicionarEnvio({ tipo: 'fluxo', de: pcs[4].id, para: pcs[0].id, taxa: 2e6, duracao: 1 });
        return fim(m);
      } },
    { id: 'switch-velocidades', nome: 'Switch com cabos e placas diferentes', nivel: 'Técnico',
      descricao: 'Um servidor de 1 Gb/s manda o mesmo arquivo para um computador de 1 Gb/s, um de 100 Mb/s e um de 10 Mb/s. Um cabo Cat5e de 150 m também perde velocidade. Descubra quem limita cada envio.',
      montar: function () {
        var m = nova('Switch com cabos e placas diferentes'), s = m.adicionar('switch', 520, 260), srv = m.adicionar('servidor', 260, 260);
        var a = m.adicionar('pc', 780, 100), b = m.adicionar('pc', 780, 260), c = m.adicionar('pc', 780, 420);
        m.ligar(srv.id, s.id, 'cat6', 10);
        m.ligar(a.id, s.id, 'cat6', 20);
        var cb = m.ligar(b.id, s.id, 'cat5e', 20); limitar(m, cb, 1e8);
        var cc = m.ligar(c.id, s.id, 'cat5e', 150);
        m.adicionarEnvio({ tipo: 'arquivo', de: srv.id, para: a.id, tamanho: 5e6 });
        m.adicionarEnvio({ tipo: 'arquivo', de: srv.id, para: b.id, tamanho: 5e6, inicio: 1 });
        m.adicionarEnvio({ tipo: 'arquivo', de: srv.id, para: c.id, tamanho: 5e6, inicio: 2 });
        return fim(m);
      } },
    { id: 'roteadores-cadeia', nome: 'Roteadores em cadeia com gargalo', nivel: 'Graduação',
      descricao: 'Três roteadores em fila. O trecho do meio é de 10 Mb/s e a fila é curta. Um arquivo TCP e um fluxo UDP disputam o gargalo: veja filas, perdas, retransmissões e a janela do TCP. Teste: aumente a fila do R1 e compare (botão Comparar).',
      montar: function () {
        var m = nova('Roteadores em cadeia'), r1 = m.adicionar('roteador', 420, 260), r2 = m.adicionar('roteador', 640, 260), r3 = m.adicionar('roteador', 860, 260);
        var a = m.adicionar('pc', 200, 180), b = m.adicionar('pc', 200, 340), d = m.adicionar('pc', 1080, 180), e = m.adicionar('pc', 1080, 340);
        m.ligar(a.id, r1.id, 'cat6', 10); m.ligar(b.id, r1.id, 'cat6', 10);
        var gargalo = m.ligar(r1.id, r2.id, 'cat6', 50); limitar(m, gargalo, 1e7); m.configurarPorta(r1.id, gargalo.a[0] === r1.id ? gargalo.a[1] : gargalo.b[1], { fila: 20 });
        m.ligar(r2.id, r3.id, 'cat6', 50);
        m.ligar(r3.id, d.id, 'cat6', 10); m.ligar(r3.id, e.id, 'cat6', 10);
        m.adicionarEnvio({ tipo: 'arquivo', de: a.id, para: d.id, tamanho: 5e6 });
        m.adicionarEnvio({ tipo: 'fluxo', de: b.id, para: e.id, taxa: 4e6, duracao: 4, inicio: 0.5 });
        return fim(m);
      } },
    { id: 'atividade-escritorio', nome: 'Atividade de exemplo: rede do escritório', nivel: 'Técnico (modelo de atividade)',
      descricao: 'Mostra como é uma atividade: instruções no rodapé, paleta restrita, itens com cadeado e o botão "Conferir meu trabalho". Monte a rede e mande um arquivo ao servidor.',
      montar: function () {
        var m = nova('Atividade: rede do escritório'), srv = m.adicionar('servidor', 700, 260), sw = m.adicionar('switch', 480, 260);
        var c = m.ligar(srv.id, sw.id, 'cat6', 10);
        srv.trava = 'travado'; sw.trava = 'travado'; c.trava = 'travado';
        var p = m.projeto; p.atividade = { id: 'exemplo-escritorio', titulo: 'Rede do escritório',
          instrucoes: ['Coloque 3 computadores na área de desenho.', 'Ligue cada computador ao switch com a ferramenta Cabo.', 'Crie um envio de arquivo de 5 MB de um computador para o servidor.', 'Vá na vista Tempo, use "Ir ao fim" e veja se chegou tudo.', 'Clique em "Conferir meu trabalho".'],
          paleta: ['pc', 'notebook', 'switch', 'servidor', 'impressora'],
          verificacoesAluno: [
            { id: 'v1', tipo: 'existe', dispositivo: 'pc', min: 3, texto: 'Há pelo menos 3 computadores', dica: 'Use a paleta à esquerda e clique na área de desenho.' },
            { id: 'v2', tipo: 'todosLigados', texto: 'Todos os dispositivos estão ligados por cabo', dica: 'Algum equipamento ficou sem cabo. Use a ferramenta Cabo.' },
            { id: 'v3', tipo: 'envio', envioTipo: 'arquivo', min: 1, texto: 'Existe um envio de arquivo', dica: 'Use a ferramenta Envio ✉: clique no computador e depois no servidor.' },
            { id: 'v4', tipo: 'entregueTudo', texto: 'O arquivo chegou inteiro', dica: 'Veja na vista Tempo se há perdas ou cabos longos demais.' }] };
        return fim(m);
      } },
    { id: 'duas-redes', nome: 'Duas redes e um roteador (IP e ARP)', nivel: 'Técnico e Graduação',
      descricao: 'Dois computadores em sub-redes diferentes, ligados por um roteador. Dê play na vista Tempo: veja o ARP (pergunta em broadcast e resposta) antes do primeiro ping, e a aba Tabelas dos equipamentos. O primeiro ping demora mais que o segundo: por quê?',
      montar: function () {
        var m = nova('Duas redes e um roteador');
        var a = m.adicionar('pc', 220, 260), s1 = m.adicionar('switch', 420, 260), r = m.adicionar('roteador', 620, 260), s2 = m.adicionar('switch', 820, 260), b = m.adicionar('pc', 1020, 260);
        m.ligar(a.id, s1.id, 'cat6', 10); m.ligar(s1.id, r.id, 'cat6', 10); m.ligar(r.id, s2.id, 'cat6', 10); m.ligar(s2.id, b.id, 'cat6', 10);
        m.enderecarAutomatico();
        m.adicionarEnvio({ tipo: 'ping', de: a.id, para: b.id, repeticoes: 3, intervalo: 1 });
        return fim(m);
      } },
    { id: 'casa-dhcp-nat', nome: 'Casa: DHCP e NAT', nivel: 'Técnico e Graduação',
      descricao: 'Computador e notebook sem IP fixo ligados ao roteador doméstico, que dá endereços (DHCP) e traduz os IPs para sair (NAT). Na vista Tempo veja discover, offer, request e ack; depois abra a aba Tabelas do roteador: concessões e tabela NAT. Quem o servidor enxerga?',
      montar: function () {
        var m = nova('Casa: DHCP e NAT');
        var pc = m.adicionar('pc', 200, 140), nb = m.adicionar('notebook', 200, 340), sw = m.adicionar('switch', 400, 240), rd = m.adicionar('roteador-domestico', 620, 240), pv = m.adicionar('roteador', 840, 240), sv = m.adicionar('servidor', 1060, 240);
        m.ligar(pc.id, sw.id, 'cat6', 5); m.ligar(nb.id, sw.id, 'cat6', 5); m.ligar(sw.id, rd.id, 'cat6', 3); m.ligar(rd.id, pv.id, 'fibra-mono', 500); m.ligar(pv.id, sv.id, 'cat6', 10);
        m.configurarDispositivo(pc.id, { dhcp: true }); m.configurarDispositivo(nb.id, { dhcp: true });
        m.enderecarAutomatico();
        m.configurarDispositivo(rd.id, { servidorDhcp: { ativo: true, inicio: 100, quantidade: 20 }, nat: { ativo: true, fora: 'p1' } });
        m.adicionarEnvio({ tipo: 'ping', de: nb.id, para: sv.id, repeticoes: 3, intervalo: 0.5, inicio: 1 });
        m.adicionarEnvio({ tipo: 'arquivo', de: pc.id, para: sv.id, tamanho: 2e6, inicio: 1.5 });
        return fim(m);
      } },
    { id: 'angelcorp', nome: 'AngelCorp simplificada (matriz e filial)', nivel: 'Técnico e Graduação',
      descricao: 'Matriz com servidor e computadores, filial com dois computadores e um enlace de 10 Mb/s entre os roteadores (a Internet virá nas próximas fases). Quem limita o backup da filial para a matriz? E o ping?',
      montar: function () {
        var m = nova('AngelCorp simplificada');
        var sm = m.adicionar('switch', 360, 220), srv = m.adicionar('servidor', 200, 120), p1 = m.adicionar('pc', 200, 320), p2 = m.adicionar('pc', 360, 380), rm = m.adicionar('roteador', 560, 220);
        m.ligar(srv.id, sm.id, 'cat6', 10); m.ligar(p1.id, sm.id, 'cat6', 15); m.ligar(p2.id, sm.id, 'cat6', 15); m.ligar(sm.id, rm.id, 'cat6', 20);
        var rf = m.adicionar('roteador', 1000, 220), sf = m.adicionar('switch', 1200, 220), f1 = m.adicionar('pc', 1380, 120), f2 = m.adicionar('pc', 1380, 320);
        var wan = m.ligar(rm.id, rf.id, 'fibra-mono', 2000); limitar(m, wan, 1e7);
        m.ligar(rf.id, sf.id, 'cat6', 20); m.ligar(f1.id, sf.id, 'cat6', 15); m.ligar(f2.id, sf.id, 'cat6', 15);
        m.adicionarEnvio({ tipo: 'arquivo', de: f1.id, para: srv.id, tamanho: 20e6 });
        m.adicionarEnvio({ tipo: 'ping', de: f2.id, para: srv.id, repeticoes: 5, intervalo: 0.5 });
        m.adicionarEnvio({ tipo: 'fluxo', de: p1.id, para: f2.id, taxa: 2e6, duracao: 4, inicio: 1 });
        return fim(m);
      } }
  ];
  BC.exemplos = { lista: LISTA, montar: function (id) { var x = LISTA.filter(function (e) { return e.id === id; })[0]; return x ? x.montar() : null; } };
})();
