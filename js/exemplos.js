/* Projetos de exemplo embutidos (montados em JS, sem fetch, para funcionar por file://). */
(function () {
  'use strict';
  var BC = window.BC;

  function nova(titulo) { var m = BC.modelo.criar(); m.projeto.meta.titulo = titulo; return m; }
  /* Roteiros de NS2 da professora (gbcc_redes1/ns2): parâmetros iguais (taxa, atraso, fila de 50, CBR). ligaNs2 define placa nas duas pontas e atraso do enlace. */
  function ligaNs2(m, a, b, taxa, atrasoMs, fila) {
    var c = m.ligar(a.id, b.id, 'cat6', 10), k = m.projeto.cabos.filter(function (x) { return x.id === c.id; })[0];
    m.configurarPorta(k.a[0], k.a[1], { nic: taxa, fila: fila || 50 }); m.configurarPorta(k.b[0], k.b[1], { nic: taxa, fila: fila || 50 });
    if (atrasoMs) m.alterarCabo(c.id, { atraso: atrasoMs }); return c;
  }
  function cbr(id, de, para, inicio, fimT, taxa, tam) { return { id: id, tipo: 'fluxo', de: de.id, para: para.id, inicio: inicio, duracao: +(fimT - inicio).toFixed(3), taxa: taxa, tamanhoPacote: tam || 1000, transporte: 'udp' }; }
  /* Roteadores ligados por enlaces (pares de índices), com IP em cada enlace e em cada PC. hosts = [{ r: índice do roteador, nome }]. */
  function redeRoteadores(titulo, nomes, pos, lig, hosts, taxa, atrasoMs) {
    var m = nova(titulo), r = nomes.map(function (n, i) { var x = m.adicionar('roteador', pos[i][0], pos[i][1]); x.nome = n; return x; }), uso = {}, cabos = {}, hs = [];
    var grau = r.map(function (_, i) { return lig.filter(function (l) { return l[0] === i || l[1] === i; }).length + hosts.filter(function (h) { return h.r === i; }).length; });
    r.forEach(function (x, i) { if (grau[i] > 4) m.definirPortas(x.id, grau[i]); uso[i] = 0; });
    hosts.forEach(function (h, k) {
      var cx = pos[h.r][0] - 520, cy = pos[h.r][1] - 250, n = Math.hypot(cx, cy) || 1, pc = m.adicionar('pc', pos[h.r][0] + cx / n * 130, pos[h.r][1] + cy / n * 130); pc.nome = h.nome; hs.push(pc);
      ligaNs2(m, pc, r[h.r], taxa, atrasoMs); var rede = '10.0.' + (k + 1) + '.';
      m.configurarPorta(pc.id, 'p0', { ip: rede + '10', prefixo: 24 }); m.configurarDispositivo(pc.id, { gateway: rede + '1' }); m.configurarPorta(r[h.r].id, 'p' + (uso[h.r]++), { ip: rede + '1', prefixo: 24 });
    });
    lig.forEach(function (l, j) {
      var c = ligaNs2(m, r[l[0]], r[l[1]], typeof taxa === 'function' ? taxa(l) : taxa, typeof atrasoMs === 'function' ? atrasoMs(l) : atrasoMs); cabos[l.join('-')] = c; var rede = '10.1.' + (j + 1) + '.';
      m.configurarPorta(r[l[0]].id, 'p' + (uso[l[0]]++), { ip: rede + '1', prefixo: 24 }); m.configurarPorta(r[l[1]].id, 'p' + (uso[l[1]]++), { ip: rede + '2', prefixo: 24 });
    });
    return { m: m, r: r, hs: hs, cabos: cabos };
  }
  /* Estrela com roteador no centro (como o n2 do NS2, que encaminha): cada ponta tem IP próprio. spokes = [{ nome, pos, taxa, ms }]. */
  function estrelaRoteador(titulo, centro, spokes) {
    var m = nova(titulo), c = m.adicionar('roteador', centro[0], centro[1]), h = {}; c.nome = 'n2'; if (spokes.length > 4) m.definirPortas(c.id, spokes.length);
    spokes.forEach(function (sp, k) { var pc = m.adicionar('pc', sp.pos[0], sp.pos[1]); pc.nome = sp.nome; h[sp.nome] = pc; ligaNs2(m, pc, c, sp.taxa, sp.ms); var rede = '10.0.' + (k + 1) + '.';
      m.configurarPorta(pc.id, 'p0', { ip: rede + '10', prefixo: 24 }); m.configurarDispositivo(pc.id, { gateway: rede + '1' }); m.configurarPorta(c.id, 'p' + k, { ip: rede + '1', prefixo: 24 }); });
    return { m: m, h: h };
  }
  function circulo(n, rx, ry) { var o = []; for (var i = 0; i < n; i++) { var ang = -Math.PI / 2 + i * 2 * Math.PI / n; o.push([Math.round(520 + rx * Math.cos(ang)), Math.round(250 + ry * Math.sin(ang))]); } return o; }
  function vlanExemplo(comRoteador) {
    var m = nova(comRoteador ? 'VLAN com roteador-on-a-stick' : 'VLAN: redes virtuais isoladas'), sw = m.adicionar('switch', 520, 250), r = comRoteador ? m.adicionar('roteador', 520, 60) : null;
    var xy = [[260, 140], [260, 380], [780, 140], [780, 380]], ips = [['192.168.10.11', 10], ['192.168.10.12', 10], ['192.168.20.11', 20], ['192.168.20.12', 20]], pcs = [];
    function porta(c, d) { var cb = m.projeto.cabos.filter(function (x) { return x.id === c.id; })[0]; return cb.a[0] === d.id ? cb.a[1] : cb.b[1]; }
    ips.forEach(function (x, i) {
      var pc = m.adicionar('pc', xy[i][0], xy[i][1]), c = m.ligar(pc.id, sw.id, 'cat6', 10); pcs.push(pc);
      m.configurarPorta(sw.id, porta(c, sw), { vlan: { modo: 'access', id: x[1] } }); m.configurarPorta(pc.id, 'p0', { ip: x[0], prefixo: 24 }); m.configurarDispositivo(pc.id, { gateway: x[1] === 10 ? '192.168.10.1' : '192.168.20.1' });
    });
    if (r) { var c = m.ligar(r.id, sw.id, 'cat6', 10); m.configurarPorta(sw.id, porta(c, sw), { vlan: { modo: 'trunk', nativa: 1, permitidas: [10, 20] } }); m.configurarPorta(r.id, porta(c, r), { subs: [{ vlan: 10, ip: '192.168.10.1', prefixo: 24 }, { vlan: 20, ip: '192.168.20.1', prefixo: 24 }] }); }
    m.adicionarEnvio({ tipo: 'ping', de: pcs[0].id, para: pcs[1].id, repeticoes: 2, intervalo: 0.5, inicio: 0 });
    m.adicionarEnvio({ tipo: 'ping', de: pcs[0].id, para: pcs[2].id, repeticoes: 2, intervalo: 0.5, inicio: 1.5 });
    return fim(m);
  }
  function angelWan(modo) {
    var m = nova(modo === 'vpn' ? 'AngelCorp em 3 escalas (VPN)' : 'AngelCorp com link dedicado'); m.definirEscala('mapa');
    function porta(c, d) { var cb = m.projeto.cabos.filter(function (x) { return x.id === c.id; })[0]; return cb.a[0] === d.id ? cb.a[1] : cb.b[1]; }
    function ipp(d, c, ip, pre) { m.configurarPorta(d.id, porta(c, d), { ip: ip, prefixo: pre || 24 }); }
    var sm = m.adicionar('switch', 120, 130), pm = m.adicionar('pc', 40, 40), sv = m.adicionar('servidor', 40, 220), rm = m.adicionar('roteador', 300, 130);
    var sf = m.adicionar('switch', 1080, 130), pf = m.adicionar('pc', 1160, 40), pf2 = m.adicionar('pc', 1160, 220), rf = m.adicionar('roteador', 900, 130);
    pm.nome = 'PC matriz'; sv.nome = 'Servidor matriz'; rm.nome = 'Roteador matriz'; sm.nome = 'Switch matriz'; pf.nome = 'PC filial'; pf2.nome = 'PC filial 2'; rf.nome = 'Roteador filial'; sf.nome = 'Switch filial';
    var c1 = m.ligar(pm.id, sm.id, 'cat6', 10), c2 = m.ligar(sv.id, sm.id, 'cat6', 10), c3 = m.ligar(sm.id, rm.id, 'cat6', 15), c4 = m.ligar(pf.id, sf.id, 'cat6', 10), c5 = m.ligar(pf2.id, sf.id, 'cat6', 10), c6 = m.ligar(sf.id, rf.id, 'cat6', 15);
    m.configurarPorta(pm.id, 'p0', { ip: '192.168.10.11', prefixo: 24 }); m.configurarDispositivo(pm.id, { gateway: '192.168.10.1' }); m.configurarPorta(sv.id, 'p0', { ip: '192.168.10.10', prefixo: 24 }); m.configurarDispositivo(sv.id, { gateway: '192.168.10.1' });
    m.configurarPorta(pf.id, 'p0', { ip: '192.168.20.11', prefixo: 24 }); m.configurarDispositivo(pf.id, { gateway: '192.168.20.1' }); m.configurarPorta(pf2.id, 'p0', { ip: '192.168.20.12', prefixo: 24 }); m.configurarDispositivo(pf2.id, { gateway: '192.168.20.1' });
    ipp(rm, c3, '192.168.10.1'); ipp(rf, c6, '192.168.20.1');
    if (modo === 'dedicado') {
      var cd = m.ligar(rm.id, rf.id, 'link-dedicado', 300000); ipp(rm, cd, '10.0.0.1', 30); ipp(rf, cd, '10.0.0.2', 30);
      m.adicionarEnvio({ tipo: 'ping', de: pm.id, para: pf.id, repeticoes: 3, intervalo: 0.5, inicio: 0.5 });
      m.adicionarEnvio({ tipo: 'arquivo', de: pf.id, para: sv.id, tamanho: 5e6, inicio: 2 });
      return fim(m);
    }
    var ontm = m.adicionar('ont', 480, 130), oltm = m.adicionar('olt', 560, 130), pe1 = m.adicionar('pe', 640, 130), nuvem = m.adicionar('man', 600, 20), pe2 = m.adicionar('pe', 760, 130), oltf = m.adicionar('olt', 840, 20), ontf = m.adicionar('ont', 870, 20);
    ontm.nome = 'ONT matriz'; oltm.nome = 'OLT (POP A)'; pe1.nome = 'PE do POP A'; nuvem.nome = 'Nuvem MAN'; pe2.nome = 'PE do POP B'; oltf.nome = 'OLT (POP B)'; ontf.nome = 'ONT filial';
    oltf.x = 760; oltf.y = 260; ontf.x = 840; ontf.y = 260; nuvem.x = 700; nuvem.y = 20;
    var d1 = m.ligar(rm.id, ontm.id, 'cat6', 3), d2 = m.ligar(ontm.id, oltm.id, 'fibra-mono', 4000), d3 = m.ligar(oltm.id, pe1.id, 'fibra-mono', 1000);
    var d4 = m.ligar(pe1.id, nuvem.id, 'metro-ethernet', 20000), d5 = m.ligar(nuvem.id, pe2.id, 'metro-ethernet', 25000), d6 = m.ligar(pe2.id, oltf.id, 'fibra-mono', 1000), d7 = m.ligar(oltf.id, ontf.id, 'fibra-mono', 6000), d8 = m.ligar(ontf.id, rf.id, 'cat6', 3);
    ipp(rm, d1, '203.0.113.2'); ipp(pe1, d3, '203.0.113.1'); ipp(pe1, d4, '10.99.0.1', 29); ipp(pe2, d5, '10.99.0.2', 29); ipp(pe2, d6, '198.51.100.1'); ipp(rf, d8, '198.51.100.2');
    m.configurarDispositivo(rm.id, { modoRota: 'manual', rotas: [{ rede: '0.0.0.0', prefixo: 0, via: '203.0.113.1' }], vpn: { ativo: true, par: '198.51.100.2', redes: [{ rede: '192.168.20.0', prefixo: 24 }] } });
    m.configurarDispositivo(rf.id, { modoRota: 'manual', rotas: [{ rede: '0.0.0.0', prefixo: 0, via: '198.51.100.1' }], vpn: { ativo: true, par: '203.0.113.2', redes: [{ rede: '192.168.10.0', prefixo: 24 }] } });
    m.adicionarEnvio({ tipo: 'ping', de: pm.id, para: pf.id, repeticoes: 3, intervalo: 0.5, inicio: 0.5 });
    m.adicionarEnvio({ tipo: 'arquivo', de: pf.id, para: sv.id, tamanho: 2e6, inicio: 2 });
    return fim(m);
  }
  function fim(m) { var p = JSON.parse(JSON.stringify(m.projeto)); p.meta.seq = p.meta.seq || 0; return p; }
  /* ajusta a placa dos dois lados do cabo */
  function limitar(m, c, taxa) { m.configurarPorta(c.a[0], c.a[1], { nic: taxa }); m.configurarPorta(c.b[0], c.b[1], { nic: taxa }); }


  function ip(m, d, porta, ipv4, pf) { m.configurarPorta(d.id, porta, { ip: ipv4, prefixo: pf || 24 }); }
  /* Casa com fibra: computador, roteador do cliente (CPE), ONT, splitter, OLT, roteador do provedor (POP) e servidor na Internet. */
  function acessoBase(titulo, cgnat, publicar) {
    var m = nova(titulo); m.definirEscala('acesso');
    var pc = m.adicionar('pc', 120, 200), cpe = m.adicionar('roteador-domestico', 320, 200), ont = m.adicionar('ont', 520, 200), spl = m.adicionar('splitter', 720, 200), olt = m.adicionar('olt', 920, 200), pop = m.adicionar('roteador', 1120, 200), sv = m.adicionar('servidor', 1320, 200);
    pc.nome = 'PC da casa'; cpe.nome = 'Roteador do cliente'; ont.nome = 'ONT (demarcação)'; pop.nome = 'Roteador do provedor'; sv.nome = 'Servidor na Internet';
    m.ligar(pc.id, cpe.id, 'cat6', 5); m.ligar(cpe.id, ont.id, 'cat6', 3); m.ligar(ont.id, spl.id, 'fibra-mono', 300); m.ligar(spl.id, olt.id, 'fibra-mono', 5000); m.ligar(olt.id, pop.id, 'fibra-mono', 2000); m.ligar(pop.id, sv.id, 'cat6', 10);
    ip(m, pc, 'p0', '192.168.0.10'); m.configurarDispositivo(pc.id, { gateway: '192.168.0.1' }); ip(m, cpe, 'p0', '192.168.0.1');
    m.configurarDispositivo(cpe.id, { wan: { modo: 'pppoe', porta: 'p1' }, nat: { ativo: true, fora: 'p1' }, redirecionamentos: publicar ? [{ portaExterna: 8080, ipInterno: '192.168.0.10', portaInterna: 80 }] : [] });
    ip(m, pop, 'p0', cgnat ? '100.64.0.1' : '203.0.113.1'); ip(m, pop, 'p1', '198.51.100.1');
    m.configurarDispositivo(pop.id, { servidorPppoe: { ativo: true, inicio: 10, quantidade: 20 }, nat: cgnat ? { ativo: true, fora: 'p1' } : { ativo: false } });
    ip(m, sv, 'p0', '198.51.100.10'); m.configurarDispositivo(sv.id, { gateway: '198.51.100.1' });
    m.adicionarEnvio({ tipo: 'ping', de: pc.id, para: sv.id, repeticoes: 3, intervalo: 0.5, inicio: 1 });
    m.adicionarEnvio({ tipo: 'arquivo', de: pc.id, para: sv.id, tamanho: 3e6, inicio: 2 });
    if (publicar) m.adicionarEnvio({ tipo: 'arquivo', de: sv.id, para: pc.id, tamanho: 1e6, inicio: 4 });
    return fim(m);
  }

  var LISTA = [
    { id: 'switch-aprende', nome: 'Switch aprendendo os MACs (passo a passo)', nivel: 'Técnico e Graduação',
      descricao: 'Três computadores num switch. Na vista Tempo, aperte "Próximo passo explicado" várias vezes: o primeiro quadro é inundado porque o switch ainda não conhece ninguém; depois ele aprende e passa a encaminhar só pela porta certa. Observe a tabela mudar a cada quadro.',
      montar: function () {
        var m = nova('Switch aprendendo os MACs'), sw = m.adicionar('switch', 520, 250), a = m.adicionar('pc', 300, 130), b = m.adicionar('pc', 740, 130), c = m.adicionar('pc', 520, 420);
        [a, b, c].forEach(function (d) { m.ligar(d.id, sw.id, 'cat5e', 10); });
        m.adicionarEnvio({ tipo: 'ping', de: a.id, para: b.id, repeticoes: 2, intervalo: 0.01, inicio: 0 });
        m.adicionarEnvio({ tipo: 'ping', de: c.id, para: a.id, repeticoes: 1, intervalo: 0.01, inicio: 0.05 });
        return fim(m);
      } },
    { id: 'hub-csmacd', nome: 'Hub e CSMA/CD: duas estações brigando pelo meio', nivel: 'Técnico e Graduação',
      descricao: 'Dois computadores começam a enviar no mesmo instante num hub. Use "Próximo passo explicado": escuta do meio, colisão, sinal de reforço (jam) e recuo aleatório até um deles conseguir.',
      montar: function () {
        var m = nova('Hub e CSMA/CD'), h = m.adicionar('hub', 520, 250), a = m.adicionar('pc', 300, 130), b = m.adicionar('pc', 740, 130), c = m.adicionar('pc', 520, 420);
        [a, b, c].forEach(function (d) { m.ligar(d.id, h.id, 'cat5e', 20); });
        m.adicionarEnvio({ tipo: 'pacote', de: a.id, para: c.id, tamanho: 1500, inicio: 0 });
        m.adicionarEnvio({ tipo: 'pacote', de: b.id, para: c.id, tamanho: 1500, inicio: 0 });
        return fim(m);
      } },
    { id: 'vlan-isoladas', nome: 'VLAN: duas redes virtuais no mesmo switch', nivel: 'Técnico e Graduação',
      descricao: 'Quatro computadores num switch, dois na VLAN 10 e dois na VLAN 20. Os da mesma VLAN se falam; entre VLANs, o ARP não tem resposta: sem roteador, não há caminho. Use "Próximo passo explicado" para ver o switch inundar só dentro da VLAN.',
      montar: function () { return vlanExemplo(false); } },
    { id: 'vlan-roteador', nome: 'VLAN: roteador numa porta de tronco (router-on-a-stick)', nivel: 'Técnico e Graduação',
      descricao: 'O mesmo switch, agora com um tronco até o roteador, que tem uma subinterface por VLAN. O ping entre VLANs funciona passando pelo roteador. Abra um pacote no tronco e veja a etiqueta 802.1Q.',
      montar: function () { return vlanExemplo(true); } },
    { id: 'tcp-conexao-janela', nome: 'TCP: conexão, janela do receptor e congestionamento', nivel: 'Graduação',
      descricao: 'Um arquivo de 1,5 MB passando por um trecho de 10 Mb/s, com fila curta no switch. Veja o handshake (SYN, SYN-ACK, ACK), a partida lenta, as perdas, a janela do receptor (buffer de 6 segmentos, programa que lê 150 segmentos por segundo) e o encerramento (FIN, ACK, FIN, ACK). Abra Medições: cwnd, ssthresh, janela anunciada e fila. Exercício: edite o envio, troque Reno por CUBIC, zere o buffer e a leitura do receptor e compare a curva de cwnd.',
      montar: function () {
        var m = nova('TCP: conexão e janelas'), a = m.adicionar('pc', 120, 200), sw = m.adicionar('switch', 460, 200), b = m.adicionar('servidor', 800, 200); a.nome = 'Cliente'; b.nome = 'Servidor';
        m.ligar(a.id, sw.id, 'cat6', 10); var c2 = m.ligar(sw.id, b.id, 'cat6', 10), k2 = m.projeto.cabos.filter(function (k) { return k.id === c2.id; })[0];
        m.configurarPorta(k2.a[0], k2.a[1], { nic: 10e6, fila: 10 }); m.configurarPorta(k2.b[0], k2.b[1], { nic: 10e6 });
        m.projeto.envios.push({ id: 'e1', tipo: 'arquivo', de: a.id, para: b.id, tamanho: 1500000, inicio: 0.1, transporte: 'tcp', handshake: true, fechamento: true, algoritmo: 'reno', rwnd: 6, leitura: 150 });
        return fim(m); } },
    { id: 'wifi-csma-ca', nome: 'Wi-Fi: CSMA/CA, ACK e alcance do ponto de acesso', nivel: 'Técnico e Graduação',
      descricao: 'Um ponto de acesso e dois notebooks perto dele mandam dados ao servidor ao mesmo tempo. Use "Próximo passo explicado": escuta do ar, espera de DIFS, recuo sorteado, quadro e ACK. Depois, no desenho, arraste um notebook para longe: a taxa cai (54, 24, 6 Mb/s) e, fora do círculo tracejado, ele perde o sinal.',
      montar: function () {
        var m = nova('Wi-Fi: CSMA/CA'), ap = m.adicionar('ap', 520, 220), a = m.adicionar('notebook', 440, 140), b = m.adicionar('notebook', 600, 140), sv = m.adicionar('servidor', 520, 420); a.nome = 'Notebook A'; b.nome = 'Notebook B'; sv.nome = 'Servidor';
        m.ligar(ap.id, sv.id, 'cat6', 5); [a, b].forEach(function (x) { m.configurarDispositivo(x.id, { wifi: { ativo: true, alcance: 30 } }); });
        m.projeto.envios.push({ id: 'e1', tipo: 'fluxo', de: a.id, para: sv.id, inicio: 0, taxa: 2e6, duracao: 0.2, transporte: 'udp' }, { id: 'e2', tipo: 'fluxo', de: b.id, para: sv.id, inicio: 0, taxa: 2e6, duracao: 0.2, transporte: 'udp' });
        return fim(m); } },
    { id: 'wifi-terminal-escondido', nome: 'Wi-Fi: terminal escondido e RTS/CTS', nivel: 'Graduação',
      descricao: 'Dois notebooks em lados opostos do ponto de acesso: cada um alcança o AP, mas um não ouve o outro (cerca de 57 m entre eles, alcance de 30 m). Os quadros colidem no AP e há muitas retransmissões. Exercício: no ponto de acesso, ligue "RTS/CTS" e rode de novo. O CTS do AP faz o outro notebook esperar (NAV) e as entregas sobem. Compare com o CSMA/CD do hub: lá a colisão é detectada; no ar só o ACK avisa.',
      montar: function () {
        var m = nova('Wi-Fi: terminal escondido'), ap = m.adicionar('ap', 520, 220), a = m.adicionar('notebook', 350, 220), b = m.adicionar('notebook', 690, 220), sv = m.adicionar('servidor', 520, 420); a.nome = 'Notebook A'; b.nome = 'Notebook B'; sv.nome = 'Servidor';
        m.ligar(ap.id, sv.id, 'cat6', 5); [a, b].forEach(function (x) { m.configurarDispositivo(x.id, { wifi: { ativo: true, alcance: 30 } }); });
        m.projeto.envios.push({ id: 'e1', tipo: 'fluxo', de: a.id, para: sv.id, inicio: 0, taxa: 2e6, duracao: 0.5, transporte: 'udp' }, { id: 'e2', tipo: 'fluxo', de: b.id, para: sv.id, inicio: 0, taxa: 2e6, duracao: 0.5, transporte: 'udp' });
        return fim(m); } },
    { id: 'topo-estrela', nome: 'Topologia em estrela (roteiro NS2: estrela.tcl)', nivel: 'Técnico e Graduação',
      descricao: 'Mesmos parâmetros do roteiro estrela.tcl: cinco nós ligados ao n2 (aqui um roteador, como no NS2, onde todo nó encaminha), enlaces de 2 Mb/s e 10 ms, fila DropTail de 50 pacotes. O n1 envia ao n3 um CBR de 1 Mb/s com pacotes de 1000 bytes, de 0,1 a 4,5 s. Se um cabo cai, só aquele nó sai; se o centro cai, todos saem.',
      montar: function () {
        var P = { n0: [260, 130], n1: [260, 370], n3: [780, 130], n4: [780, 370], n5: [520, 440] }, x = estrelaRoteador('Estrela (NS2)', [520, 250], Object.keys(P).map(function (k) { return { nome: k, pos: P[k], taxa: 2e6, ms: 10 }; }));
        x.m.projeto.envios.push(cbr('e1', x.h.n1, x.h.n3, 0.1, 4.5, 1e6)); return fim(x.m); } },
    { id: 'topo-barramento', nome: 'Topologia em barramento (roteiro NS2: barramento.tcl)', nivel: 'Técnico e Graduação',
      descricao: 'Do roteiro barramento.tcl: sete nós numa LAN compartilhada de 1 Mb/s com atraso de 40 ms e CSMA/CD (aqui um hub; cada cabo leva 20 ms), mais o n0 ligado ao n2 por 2 Mb/s e 10 ms. O n1 envia ao n5 um CBR de 0,05 Mb/s (pacotes de 1000 bytes) de 0,1 a 25 s. Exercício: ponha um segundo emissor e veja as colisões.',
      montar: function () {
        var m = nova('Barramento (NS2)'), hub = m.adicionar('hub', 520, 250); hub.nome = 'LAN'; var pos = { 1: [200, 110], 2: [520, 80], 3: [840, 110], 4: [880, 250], 5: [840, 400], 6: [520, 440], 7: [200, 400] }, n = {};
        [1, 2, 3, 4, 5, 6, 7].forEach(function (i) { var x = m.adicionar(i === 2 ? 'roteador' : 'pc', pos[i][0], pos[i][1]); x.nome = 'n' + i; n[i] = x; ligaNs2(m, x, hub, 1e6, 20); });
        var n0 = m.adicionar('pc', 520, -40); n0.nome = 'n0'; ligaNs2(m, n0, n[2], 2e6, 10);
        m.projeto.envios.push(cbr('e1', n[1], n[5], 0.1, 25, 0.05e6)); return fim(m); } },
    { id: 'topo-anel', nome: 'Topologia em anel (roteiro NS2: anel.tcl)', nivel: 'Graduação',
      descricao: 'Do roteiro anel.tcl: seis nós em anel, enlaces de 2 Mb/s e 10 ms. A origem (no n1) envia ao destino (no n4) um CBR de 1 Mb/s, pacotes de 1000 bytes, de 0,1 a 4,5 s. Acrescentamos uma falha que o roteiro não tem: o cabo n0–n1, que o tráfego usa, cai em 2 s e as rotas são recalculadas cerca de 0,5 s depois e o tráfego dá a volta pelo outro lado do anel.',
      montar: function () {
        var x = redeRoteadores('Anel (NS2)', ['n0', 'n1', 'n2', 'n3', 'n4', 'n5'], circulo(6, 250, 150), [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]], [{ r: 1, nome: 'Origem' }, { r: 4, nome: 'Destino' }], 2e6, 10);
        x.m.projeto.envios.push(cbr('e1', x.hs[0], x.hs[1], 0.1, 4.5, 1e6)); x.m.projeto.falhas = [{ t: 2, alvo: 'cabo', id: x.cabos['0-1'].id, estado: 'cai' }]; return fim(x.m); } },
    { id: 'topo-malha', nome: 'Topologia em malha (roteiro NS2: malha.tcl)', nivel: 'Graduação',
      descricao: 'Do roteiro malha.tcl: sete nós, todos ligados a todos (21 enlaces de 1 Mb/s e 10 ms). O n1 envia ao n5 um CBR de 0,05 MB/s (400 kb/s) com pacotes de 10000 bytes, de 0,1 a 5 s. Acrescentamos uma falha que o roteiro não tem: o cabo direto n1–n5 cai em 2 s e o tráfego passa por outro nó. Os roteadores têm 6 portas (7 no n1 e no n5, que ligam o computador).',
      montar: function () {
        var lig = [], i, j; for (i = 0; i < 7; i++) for (j = i + 1; j < 7; j++) lig.push([i, j]);
        var x = redeRoteadores('Malha (NS2)', ['n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6'], circulo(7, 270, 170), lig, [{ r: 1, nome: 'Origem' }, { r: 5, nome: 'Destino' }], 1e6, 10);
        x.m.projeto.envios.push(cbr('e1', x.hs[0], x.hs[1], 0.1, 5, 0.4e6, 10000)); x.m.projeto.falhas = [{ t: 2, alvo: 'cabo', id: x.cabos['1-5'].id, estado: 'cai' }]; return fim(x.m); } },
    { id: 'atraso-enlace', nome: 'Atraso do enlace (roteiro NS2: atraso.tcl)', nivel: 'Técnico e Graduação',
      descricao: 'Do roteiro atraso.tcl: o n2 (roteador) liga cinco nós a 2 Mb/s. Os enlaces de n0, n1 e n3 têm 10 ms; os de n4 e n5 têm 50 ms. Dois CBR de 1 Mb/s (n1 para n3 e n4 para n5), de 0,1 a 4,5 s. Compare o atraso dos dois envios nas Medições. Exercício: selecione um cabo e mude o "Atraso extra do enlace".',
      montar: function () {
        var P = { n0: [240, 120, 10], n1: [240, 380, 10], n3: [800, 120, 10], n4: [800, 380, 50], n5: [520, 440, 50] }, x = estrelaRoteador('Atraso (NS2)', [520, 250], Object.keys(P).map(function (k) { return { nome: k, pos: [P[k][0], P[k][1]], taxa: 2e6, ms: P[k][2] }; }));
        x.m.projeto.envios.push(cbr('e1', x.h.n1, x.h.n3, 0.1, 4.5, 1e6), cbr('e2', x.h.n4, x.h.n5, 0.1, 4.5, 1e6)); return fim(x.m); } },
    { id: 'largura-de-banda', nome: 'Largura de banda (roteiro NS2: larguradebanda.tcl)', nivel: 'Técnico e Graduação',
      descricao: 'Do roteiro larguradebanda.tcl: o n0 liga ao n2 (roteador) por 4 Mb/s, o n1 e o n3 por 1 Mb/s, todos com 50 ms e fila de 50 pacotes. O n0 envia ao n3 pacotes de 1000 bytes a cada 5 ms (1,6 Mb/s) de 0,2 a 4,7 s. O enlace de 1 Mb/s até o n3 é o gargalo: a fila enche e há perdas (mais algumas poucas no ARP do início, que o NS2 não tem). Exercício: mude a placa do n3 e a da porta do roteador que liga a ele para 2 Mb/s.',
      montar: function () {
        var x = estrelaRoteador('Largura de banda (NS2)', [520, 250], [{ nome: 'n0', pos: [240, 130], taxa: 4e6, ms: 50 }, { nome: 'n1', pos: [240, 370], taxa: 1e6, ms: 50 }, { nome: 'n3', pos: [800, 250], taxa: 1e6, ms: 50 }]);
        x.m.projeto.envios.push(cbr('e1', x.h.n0, x.h.n3, 0.2, 4.7, 1.6e6)); return fim(x.m); } },
    { id: 'largura-de-banda-2', nome: 'Largura de banda com dois emissores (roteiro NS2: larguradebanda2.tcl)', nivel: 'Técnico e Graduação',
      descricao: 'Do roteiro larguradebanda2.tcl: o n0 (2 Mb/s, 150 ms) e o n1 (1 Mb/s, 50 ms) enviam ao n3 pacotes de 500 bytes a cada 5 ms (0,8 Mb/s cada). O n0 envia de 0,5 a 4,5 s e o n1 de 1,0 a 4,0 s. Juntos passam de 1 Mb/s e disputam o enlace do n3: veja quem perde e como o atraso muda quando o segundo entra (há também algumas perdas no ARP do início, que o NS2 não tem). Exercício: no roteador n2, mude a fila da porta que liga ao n3 para SFQ (aba Configuração).',
      montar: function () {
        var x = estrelaRoteador('Largura de banda 2 (NS2)', [520, 250], [{ nome: 'n0', pos: [240, 130], taxa: 2e6, ms: 150 }, { nome: 'n1', pos: [240, 370], taxa: 1e6, ms: 50 }, { nome: 'n3', pos: [800, 250], taxa: 1e6, ms: 50 }]);
        x.m.projeto.envios.push(cbr('e1', x.h.n0, x.h.n3, 0.5, 4.5, 0.8e6, 500), cbr('e2', x.h.n1, x.h.n3, 1.0, 4.0, 0.8e6, 500)); return fim(x.m); } },
    { id: 'roteamento-4-roteadores', nome: 'Quatro roteadores e caminho mais curto (roteiro NS2: shortest_path.tcl)', nivel: 'Graduação',
      descricao: 'Do roteiro shortest_path.tcl: quatro roteadores em anel (r1-r2 e r3-r4 de 2 Mb/s e 20 ms; r2-r3 e r4-r1 de 10 Mb/s e 40 ms), cada um com dois computadores a 10 Mb/s e 1 ms. O roteiro só define a topologia e rotas explícitas; os dois CBR de 1 Mb/s (x para z e c para a, de 0,1 a 4,5 s) são nossos. Os dois caminhos entre r1 e r3 empatam em saltos e em custo OSPF, então o desempate decide a rota. Exercício do roteiro: escolher o caminho de cada fluxo. Aqui, em cada roteador, troque o roteamento entre "menos saltos" e "OSPF (menor custo)" e use o traceroute para ver a diferença.',
      montar: function () {
        var m = nova('Quatro roteadores (NS2)'), P = { r1: [380, 130], r2: [660, 130], r3: [660, 370], r4: [380, 370] }, R = {}, H = {}, uso = { r1: 0, r2: 0, r3: 0, r4: 0 };
        Object.keys(P).forEach(function (k) { var x = m.adicionar('roteador', P[k][0], P[k][1]); x.nome = k; R[k] = x; });
        var dono = { x: 'r1', c: 'r1', y: 'r2', d: 'r2', z: 'r3', a: 'r3', w: 'r4', b: 'r4' }, desl = { x: [-90, -90], c: [-150, 0], y: [90, -90], d: [150, 0], z: [90, 90], a: [150, 0], w: [-90, 90], b: [-150, 0] }, k = 0;
        Object.keys(dono).forEach(function (h) { var r = dono[h], pc = m.adicionar('pc', P[r][0] + desl[h][0], P[r][1] + desl[h][1]); pc.nome = h; H[h] = pc; ligaNs2(m, pc, R[r], 10e6, 1); k++; var rede = '10.0.' + k + '.';
          m.configurarPorta(pc.id, 'p0', { ip: rede + '10', prefixo: 24 }); m.configurarDispositivo(pc.id, { gateway: rede + '1' }); m.configurarPorta(R[r].id, 'p' + (uso[r]++), { ip: rede + '1', prefixo: 24 }); });
        [['r1', 'r2', 2e6, 20], ['r2', 'r3', 10e6, 40], ['r3', 'r4', 2e6, 20], ['r4', 'r1', 10e6, 40]].forEach(function (l, j) { ligaNs2(m, R[l[0]], R[l[1]], l[2], l[3]); var rede = '10.1.' + (j + 1) + '.'; m.configurarPorta(R[l[0]].id, 'p' + (uso[l[0]]++), { ip: rede + '1', prefixo: 24 }); m.configurarPorta(R[l[1]].id, 'p' + (uso[l[1]]++), { ip: rede + '2', prefixo: 24 }); });
        m.projeto.envios.push(cbr('e1', H.x, H.z, 0.1, 4.5, 1e6), cbr('e2', H.c, H.a, 0.1, 4.5, 1e6)); return fim(m); } },
    { id: 'fila-sfq', nome: 'Fila SFQ: um fluxo pesado não esmaga o leve', nivel: 'Graduação',
      descricao: 'Um fluxo de 12 Mb/s e outro de 0,5 Mb/s passam por uma porta de 10 Mb/s. Com FIFO o fluxo leve espera atrás do pesado (atraso alto). Exercício: no switch, aba Configuração, mude a disciplina da fila da porta de saída para SFQ e compare o atraso do fluxo leve nas Medições.',
      montar: function () {
        var m = nova('Fila SFQ'), a = m.adicionar('pc', 150, 140), b = m.adicionar('pc', 150, 360), sw = m.adicionar('switch', 460, 250), sv = m.adicionar('servidor', 820, 250); a.nome = 'Pesado'; b.nome = 'Leve';
        m.ligar(a.id, sw.id, 'cat6', 20); m.ligar(b.id, sw.id, 'cat6', 20); var c3 = m.ligar(sw.id, sv.id, 'cat6', 20), k = m.projeto.cabos.filter(function (x) { return x.id === c3.id; })[0];
        m.configurarPorta(k.a[0], k.a[1], { nic: 10e6, fila: 40, disc: 'fifo' }); m.configurarPorta(k.b[0], k.b[1], { nic: 10e6 });
        m.projeto.envios.push({ id: 'e1', tipo: 'fluxo', de: a.id, para: sv.id, inicio: 0, taxa: 12e6, duracao: 1, transporte: 'udp' }, { id: 'e2', tipo: 'fluxo', de: b.id, para: sv.id, inicio: 0, taxa: 0.5e6, duracao: 1, transporte: 'udp' });
        return fim(m); } },
    { id: 'sdn-tres-switches', nome: 'SDN: controlador, packet-in e regra que muda o caminho', nivel: 'Graduação',
      descricao: 'Três switches SDN em triângulo. O primeiro ping vai ao controlador (packet-in), que instala regras (flow-mod) pelo caminho mais curto: S1 → S3. Exercício: no S1, crie uma regra manual de prioridade 100 (destino = PC B, encaminhar pela porta que liga ao S2) e rode de novo: o caminho passa a ser S1 → S2 → S3, mesmo havendo um caminho mais curto. Veja a tabela de fluxos na aba Tabelas.',
      montar: function () {
        var m = nova('SDN: três switches'), a = m.adicionar('pc', 80, 200), b = m.adicionar('pc', 880, 200), s1 = m.adicionar('switch-sdn', 300, 200), s3 = m.adicionar('switch-sdn', 660, 200), s2 = m.adicionar('switch-sdn', 480, 380);
        a.nome = 'PC A'; b.nome = 'PC B'; s1.nome = 'S1'; s2.nome = 'S2'; s3.nome = 'S3';
        m.ligar(a.id, s1.id, 'cat6', 10); m.ligar(b.id, s3.id, 'cat6', 10); m.ligar(s1.id, s3.id, 'cat6', 10); m.ligar(s1.id, s2.id, 'cat6', 10); m.ligar(s2.id, s3.id, 'cat6', 10);
        m.definirSdn({ controlador: 'caminho', latencia: 0.005 });
        m.projeto.envios.push({ id: 'e1', tipo: 'ping', de: a.id, para: b.id, repeticoes: 4, intervalo: 0.3, inicio: 0.1 });
        return fim(m); } },
    { id: 'angelcorp-vpn', nome: 'AngelCorp em 3 escalas: matriz e filial por VPN pela Internet', nivel: 'Técnico e Graduação',
      descricao: 'LAN (switch e computadores) → Acesso (roteador, ONT, OLT) → Mapa (roteadores do provedor e nuvem MAN). Os computadores usam endereços privados e só se falam porque os roteadores abrem um túnel VPN. Abra um pacote no meio do caminho: o endereço visível é o do túnel. Clique na nuvem MAN e abra "Abrir a nuvem".',
      montar: function () { return angelWan('vpn'); } },
    { id: 'angelcorp-dedicado', nome: 'AngelCorp: filial ligada por link dedicado de 300 km', nivel: 'Técnico e Graduação',
      descricao: 'Os dois roteadores são ligados por um link dedicado (circuito alugado) de 100 Mb/s e 300 km. Veja que a vazão do arquivo é limitada pelo link e que cada pacote leva 1,5 ms só de propagação. Troque o cabo por Metro Ethernet no painel do cabo: passa de 100 km e a Bancada avisa que está fora de alcance.',
      montar: function () { return angelWan('dedicado'); } },
    { id: 'traceroute-estatico', nome: 'Rotas estáticas e traceroute (três roteadores)', nivel: 'Técnico e Graduação',
      descricao: 'Três roteadores em fila, cada um com rotas estáticas escritas à mão (veja a aba Tabelas de cada um). O traceroute mostra cada salto. Depois, APAGUE a rota do roteador 2 para a rede do fundo e rode de novo: o rastro para no salto que não sabe o caminho.',
      montar: function () {
        var m = nova('Rotas estáticas e traceroute'), a = m.adicionar('pc', 60, 250), r1 = m.adicionar('roteador', 300, 250), r2 = m.adicionar('roteador', 560, 250), r3 = m.adicionar('roteador', 820, 250), b = m.adicionar('pc', 1060, 250);
        r1.nome = 'Roteador 1'; r2.nome = 'Roteador 2'; r3.nome = 'Roteador 3'; a.nome = 'PC de origem'; b.nome = 'PC de destino';
        m.ligar(a.id, r1.id, 'cat6', 10); m.ligar(r1.id, r2.id, 'cat6', 50); m.ligar(r2.id, r3.id, 'cat6', 80); m.ligar(r3.id, b.id, 'cat6', 10);
        function pt(x, y) { var cb = m.projeto.cabos.filter(function (k) { return (k.a[0] === x.id && k.b[0] === y.id) || (k.b[0] === x.id && k.a[0] === y.id); })[0]; return cb.a[0] === x.id ? cb.a[1] : cb.b[1]; }
        m.configurarPorta(a.id, 'p0', { ip: '10.0.1.10', prefixo: 24 }); m.configurarDispositivo(a.id, { gateway: '10.0.1.1' }); m.configurarPorta(b.id, 'p0', { ip: '10.0.4.10', prefixo: 24 }); m.configurarDispositivo(b.id, { gateway: '10.0.4.1' });
        m.configurarPorta(r1.id, pt(r1, a), { ip: '10.0.1.1', prefixo: 24 }); m.configurarPorta(r1.id, pt(r1, r2), { ip: '10.0.2.1', prefixo: 24 });
        m.configurarPorta(r2.id, pt(r2, r1), { ip: '10.0.2.2', prefixo: 24 }); m.configurarPorta(r2.id, pt(r2, r3), { ip: '10.0.3.1', prefixo: 24 });
        m.configurarPorta(r3.id, pt(r3, r2), { ip: '10.0.3.2', prefixo: 24 }); m.configurarPorta(r3.id, pt(r3, b), { ip: '10.0.4.1', prefixo: 24 });
        m.configurarDispositivo(r1.id, { modoRota: 'manual', rotas: [{ rede: '10.0.3.0', prefixo: 24, via: '10.0.2.2' }, { rede: '10.0.4.0', prefixo: 24, via: '10.0.2.2' }] });
        m.configurarDispositivo(r2.id, { modoRota: 'manual', rotas: [{ rede: '10.0.1.0', prefixo: 24, via: '10.0.2.1' }, { rede: '10.0.4.0', prefixo: 24, via: '10.0.3.2' }] });
        m.configurarDispositivo(r3.id, { modoRota: 'manual', rotas: [{ rede: '10.0.1.0', prefixo: 24, via: '10.0.3.1' }, { rede: '10.0.2.0', prefixo: 24, via: '10.0.3.1' }] });
        m.adicionarEnvio({ tipo: 'traceroute', de: a.id, para: b.id, saltos: 8, intervalo: 0.5, inicio: 0.5 });
        return fim(m);
      } },
    { id: 'bgp-cinco-as', nome: 'BGP: cinco sistemas autônomos e um enlace que cai', nivel: 'Graduação',
      descricao: 'Cada roteador é um AS (100 a 500). O PC do AS100 acessa o servidor do AS400. O BGP escolhe o caminho de menor AS-PATH (AS100 → AS200 → AS400). Aos 3 s o enlace R2–R4 cai; ~0,5 s depois o BGP reconverge e o segundo traceroute passa por AS300 e AS500. Abra o botão BGP para ver os UPDATEs e o AS-PATH passo a passo.',
      montar: function () {
        var m = nova('BGP: cinco sistemas autônomos'), A = {}, pos = { R1: [200, 250], R2: [450, 100], R3: [450, 400], R5: [700, 400], R4: [950, 250] };
        var pc = m.adicionar('pc', 60, 250), srv = m.adicionar('servidor', 1090, 250); pc.nome = 'PC (AS100)'; srv.nome = 'Servidor (AS400)';
        ['R1', 'R2', 'R3', 'R4', 'R5'].forEach(function (n) { A[n] = m.adicionar('roteador', pos[n][0], pos[n][1]); A[n].nome = n + ' (AS' + n.slice(1) + '00)'; });
        function pt(x, y, c) { var cb = m.projeto.cabos.filter(function (k) { return k.id === c.id; })[0]; return cb.a[0] === x.id ? cb.a[1] : cb.b[1]; }
        var c1 = m.ligar(pc.id, A.R1.id, 'cat6', 10), c2 = m.ligar(srv.id, A.R4.id, 'cat6', 10), enl = {};
        [['R1', 'R2', '172.16.12'], ['R2', 'R4', '172.16.24'], ['R1', 'R3', '172.16.13'], ['R3', 'R5', '172.16.35'], ['R5', 'R4', '172.16.54']].forEach(function (e) {
          var c = m.ligar(A[e[0]].id, A[e[1]].id, 'fibra-mono', 2000); enl[e[0] + e[1]] = c; m.configurarPorta(A[e[0]].id, pt(A[e[0]], A[e[1]], c), { ip: e[2] + '.1', prefixo: 30 }); m.configurarPorta(A[e[1]].id, pt(A[e[1]], A[e[0]], c), { ip: e[2] + '.2', prefixo: 30 }); });
        m.configurarPorta(pc.id, 'p0', { ip: '10.1.0.10', prefixo: 24 }); m.configurarDispositivo(pc.id, { gateway: '10.1.0.1' }); m.configurarPorta(A.R1.id, pt(A.R1, pc, c1), { ip: '10.1.0.1', prefixo: 24 });
        m.configurarPorta(srv.id, 'p0', { ip: '10.4.0.10', prefixo: 24 }); m.configurarDispositivo(srv.id, { gateway: '10.4.0.1' }); m.configurarPorta(A.R4.id, pt(A.R4, srv, c2), { ip: '10.4.0.1', prefixo: 24 });
        [['R1', 100, '10.1.0.0'], ['R2', 200], ['R3', 300], ['R4', 400, '10.4.0.0'], ['R5', 500]].forEach(function (x) { m.configurarDispositivo(A[x[0]].id, { bgp: { as: x[1], redes: x[2] ? [{ rede: x[2], prefixo: 24 }] : [] } }); });
        m.adicionarEnvio({ tipo: 'traceroute', de: pc.id, para: srv.id, saltos: 8, intervalo: 0.3, inicio: 1 });
        m.adicionarEnvio({ tipo: 'traceroute', de: pc.id, para: srv.id, saltos: 8, intervalo: 0.3, inicio: 6 });
        m.definirFalhas([{ t: 3, alvo: 'cabo', id: enl.R2R4.id, estado: 'cai' }]);
        return fim(m);
      } },
    { id: 'bgp-transito', nome: 'BGP: política de trânsito (cliente, par e provedor)', nivel: 'Graduação',
      descricao: 'O AS10 (A) é cliente de dois provedores, AS20 (P) e AS30 (Q), que são pares entre si. O traceroute do PC de Q até o servidor de P vai direto Q → P. Exercício: abra o roteador A (seção BGP) e APAGUE as relações de P e Q (deixe "sem relação"). A passa a repassar as rotas de um provedor ao outro e Q prefere o caminho por A (cliente, preferência 200): o cliente virou trânsito grátis! Recoloque "provedor" e o desvio some. Veja também no botão BGP.',
      montar: function () {
        var m = nova('BGP: política de trânsito'), A = m.adicionar('roteador', 560, 90), P = m.adicionar('roteador', 300, 330), Q = m.adicionar('roteador', 820, 330);
        A.nome = 'A (AS10, cliente)'; P.nome = 'P (AS20, provedor)'; Q.nome = 'Q (AS30, provedor)';
        var pcA = m.adicionar('pc', 560, 10), srvP = m.adicionar('servidor', 150, 440), pcQ = m.adicionar('pc', 970, 440); pcA.nome = 'PC de A'; srvP.nome = 'Servidor de P'; pcQ.nome = 'PC de Q';
        function pt(x, y, c) { var cb = m.projeto.cabos.filter(function (k) { return k.id === c.id; })[0]; return cb.a[0] === x.id ? cb.a[1] : cb.b[1]; }
        var cA = m.ligar(pcA.id, A.id, 'cat6', 10), cP = m.ligar(srvP.id, P.id, 'cat6', 10), cQ = m.ligar(pcQ.id, Q.id, 'cat6', 10);
        [[A, P, '172.16.1'], [A, Q, '172.16.2'], [P, Q, '172.16.3']].forEach(function (e) { var c = m.ligar(e[0].id, e[1].id, 'fibra-mono', 3000); m.configurarPorta(e[0].id, pt(e[0], e[1], c), { ip: e[2] + '.1', prefixo: 30 }); m.configurarPorta(e[1].id, pt(e[1], e[0], c), { ip: e[2] + '.2', prefixo: 30 }); });
        [[pcA, A, cA, '10.10.0'], [srvP, P, cP, '10.20.0'], [pcQ, Q, cQ, '10.30.0']].forEach(function (x) { m.configurarPorta(x[0].id, 'p0', { ip: x[3] + '.10', prefixo: 24 }); m.configurarDispositivo(x[0].id, { gateway: x[3] + '.1' }); m.configurarPorta(x[1].id, pt(x[1], x[0], x[2]), { ip: x[3] + '.1', prefixo: 24 }); });
        m.configurarDispositivo(A.id, { bgp: { as: 10, redes: [{ rede: '10.10.0.0', prefixo: 24 }], vizinhos: {} } }); m.configurarDispositivo(P.id, { bgp: { as: 20, redes: [{ rede: '10.20.0.0', prefixo: 24 }], vizinhos: {} } }); m.configurarDispositivo(Q.id, { bgp: { as: 30, redes: [{ rede: '10.30.0.0', prefixo: 24 }], vizinhos: {} } });
        var bg = function (r, v) { var c = JSON.parse(JSON.stringify(r.config.bgp)); c.vizinhos = v; m.configurarDispositivo(r.id, { bgp: c }); };
        var a = m.dispositivo(A.id), p = m.dispositivo(P.id), q = m.dispositivo(Q.id), vA = {}, vP = {}, vQ = {}; vA[P.id] = { relacao: 'provedor' }; vA[Q.id] = { relacao: 'provedor' }; vP[A.id] = { relacao: 'cliente' }; vP[Q.id] = { relacao: 'par' }; vQ[A.id] = { relacao: 'cliente' }; vQ[P.id] = { relacao: 'par' };
        bg(a, vA); bg(p, vP); bg(q, vQ);
        m.adicionarEnvio({ tipo: 'traceroute', de: pcQ.id, para: srvP.id, saltos: 8, intervalo: 0.3, inicio: 1 });
        return fim(m);
      } },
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
    { id: 'duas-redes-ipv6', nome: 'IPv6: duas redes e um roteador (SLAAC e NDP)', nivel: 'Técnico e Graduação',
      descricao: 'Os computadores montam o próprio endereço IPv6 a partir do prefixo /64 do roteador (SLAAC). Na vista Tempo, veja a pergunta NDP (quem tem este endereço?) antes do primeiro ping e olhe a aba Tabelas. Não há ARP nem DHCP aqui: o IPv6 usa NDP.',
      montar: function () {
        var m = nova('IPv6: duas redes e um roteador');
        var a = m.adicionar('pc', 220, 260), s1 = m.adicionar('switch', 420, 260), r = m.adicionar('roteador', 620, 260), s2 = m.adicionar('switch', 820, 260), b = m.adicionar('pc', 1020, 260);
        var c2 = m.ligar(s1.id, r.id, 'cat6', 10), c3 = m.ligar(r.id, s2.id, 'cat6', 10); m.ligar(a.id, s1.id, 'cat6', 10); m.ligar(s2.id, b.id, 'cat6', 10);
        function pt(c) { var cb = m.projeto.cabos.filter(function (x) { return x.id === c.id; })[0]; return cb.a[0] === r.id ? cb.a[1] : cb.b[1]; }
        m.configurarPorta(r.id, pt(c2), { v6: '2001:db8:1::/64' }); m.configurarPorta(r.id, pt(c3), { v6: '2001:db8:2::/64' });
        m.adicionarEnvio({ tipo: 'ping', de: a.id, para: b.id, repeticoes: 3, intervalo: 1, ipv6: true });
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
    { id: 'acesso-pppoe', nome: 'Acesso: casa com fibra e IP público', nivel: 'Técnico e Graduação',
      descricao: 'Do computador da casa até a Internet: roteador do cliente, ONT (ponto de demarcação), splitter, OLT e roteador do provedor. Na vista Tempo veja o PPPoE (PADI, PADO, PADR, PADS) dar o IP público ao roteador do cliente. Depois olhe a tabela NAT dele.',
      montar: function () { return acessoBase('Acesso: casa com fibra e IP público', false, false); } },
    { id: 'acesso-cgnat', nome: 'Acesso: provedor com CGNAT e porta publicada', nivel: 'Técnico e Graduação',
      descricao: 'O provedor usa CGNAT: o cliente recebe um IP 100.64.x.x e passa por duas traduções (veja as tabelas NAT dos dois roteadores). O último envio tenta acessar o computador da casa pela porta publicada 8080 e falha: IP privado não é roteado na Internet. Troque o provedor para IP público (desligue o NAT do roteador do provedor e use 203.0.113.1) e compare.',
      montar: function () { return acessoBase('Acesso: CGNAT e porta publicada', true, true); } },
    { id: 'angelcorp-provedor', nome: 'AngelCorp: matriz e filial ligadas ao provedor', nivel: 'Técnico e Graduação',
      descricao: 'Matriz (com servidor web publicado na porta 8080) e filial, cada uma com seu roteador, ONT e fibra até a OLT do provedor. A filial acessa o servidor da matriz pela Internet, sem VPN. Veja o PPPoE de cada lado, o NAT e a porta publicada. A Internet é um servidor ligado ao roteador do provedor.',
      montar: function () {
        var m = nova('AngelCorp: matriz e filial pelo provedor'); m.definirEscala('acesso');
        var sm = m.adicionar('switch', 140, 120), ws = m.adicionar('servidor', 40, 40), pm = m.adicionar('pc', 40, 200), rm = m.adicionar('roteador', 340, 120), om = m.adicionar('ont', 540, 120);
        var sf = m.adicionar('switch', 140, 380), pf1 = m.adicionar('pc', 40, 340), pf2 = m.adicionar('pc', 40, 440), rf = m.adicionar('roteador', 340, 380), of = m.adicionar('ont', 540, 380);
        var olt = m.adicionar('olt', 760, 250), pop = m.adicionar('roteador', 960, 250), net = m.adicionar('servidor', 1160, 250);
        ws.nome = 'Servidor web (matriz)'; pm.nome = 'PC matriz'; rm.nome = 'Roteador matriz'; om.nome = 'ONT matriz'; sm.nome = 'Switch matriz'; pf1.nome = 'PC filial 1'; pf2.nome = 'PC filial 2'; rf.nome = 'Roteador filial'; of.nome = 'ONT filial'; sf.nome = 'Switch filial'; olt.nome = 'OLT do provedor'; pop.nome = 'Roteador do provedor'; net.nome = 'Servidor na Internet';
        m.ligar(ws.id, sm.id, 'cat6', 10); m.ligar(pm.id, sm.id, 'cat6', 15); m.ligar(sm.id, rm.id, 'cat6', 20); m.ligar(rm.id, om.id, 'cat6', 3); m.ligar(om.id, olt.id, 'fibra-mono', 4000);
        m.ligar(pf1.id, sf.id, 'cat6', 10); m.ligar(pf2.id, sf.id, 'cat6', 15); m.ligar(sf.id, rf.id, 'cat6', 15); m.ligar(rf.id, of.id, 'cat6', 3); m.ligar(of.id, olt.id, 'fibra-mono', 6000);
        m.ligar(olt.id, pop.id, 'fibra-mono', 2000); m.ligar(pop.id, net.id, 'cat6', 10);
        ip(m, ws, 'p0', '192.168.10.10'); m.configurarDispositivo(ws.id, { gateway: '192.168.10.1' }); ip(m, pm, 'p0', '192.168.10.11'); m.configurarDispositivo(pm.id, { gateway: '192.168.10.1' }); ip(m, rm, 'p0', '192.168.10.1');
        m.configurarDispositivo(rm.id, { wan: { modo: 'pppoe', porta: 'p1' }, nat: { ativo: true, fora: 'p1' }, redirecionamentos: [{ portaExterna: 8080, ipInterno: '192.168.10.10', portaInterna: 80 }] });
        ip(m, pf1, 'p0', '192.168.20.11'); m.configurarDispositivo(pf1.id, { gateway: '192.168.20.1' }); ip(m, pf2, 'p0', '192.168.20.12'); m.configurarDispositivo(pf2.id, { gateway: '192.168.20.1' }); ip(m, rf, 'p0', '192.168.20.1');
        m.configurarDispositivo(rf.id, { wan: { modo: 'pppoe', porta: 'p1' }, nat: { ativo: true, fora: 'p1' } });
        ip(m, pop, 'p0', '203.0.113.1'); ip(m, pop, 'p1', '198.51.100.1'); m.configurarDispositivo(pop.id, { servidorPppoe: { ativo: true, inicio: 10, quantidade: 20 } });
        ip(m, net, 'p0', '198.51.100.10'); m.configurarDispositivo(net.id, { gateway: '198.51.100.1' });
        m.adicionarEnvio({ tipo: 'ping', de: pf1.id, para: net.id, repeticoes: 3, intervalo: 0.5, inicio: 1 });
        m.adicionarEnvio({ tipo: 'arquivo', de: pf1.id, para: ws.id, tamanho: 2e6, inicio: 2 });
        m.adicionarEnvio({ tipo: 'arquivo', de: pm.id, para: net.id, tamanho: 2e6, inicio: 2.5 });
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
