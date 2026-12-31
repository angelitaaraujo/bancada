/* Motor de simulação por eventos discretos (sem DOM). Seção 6 da especificação.
   Uso: var sim = BC.motor.criar(projeto); sim.avancarAte(t, orcamento); sim.medicoes(); sim.registro; sim.estado(). */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  var C = function () { return BC.catalogo; };

  var TAM_ACK = 64, TAM_PING = 64, TAM_UDP = 1000, MSS = 1460, CAB_TCP = 40, VPN_CAB = 73, MAX_PONTOS = 4000, JAM_BITS = 32, SLOT_BITS = 512, MAX_TENTATIVAS = 16;

  function criar(projeto, opcoes) {
    opcoes = opcoes || {};
    var U = BC.util, rng = U.criarRNG((projeto.simulacao && projeto.simulacao.semente) || 1), heap = U.criarHeap();
    var agora = 0, registro = [], limiteReg = opcoes.limiteRegistro || 200000, idPacote = 0, processados = 0;
    var disp = {}, portas = {}, enlaces = [], voo = {}, fluxos = {}, dominios = [], capturas = [], capturar = !!opcoes.captura, ordemDisp = {};

    function log(ev, dados) { dados.t = agora; dados.ev = ev; if (opcoes.aoLog) opcoes.aoLog(dados); if (registro.length < limiteReg) registro.push(dados); }
    function agendar(t, f) { heap.inserir(t, f); }

    /* ---------- Construção ---------- */
    var BROADCAST = 'ff:ff:ff:ff:ff:ff', IPN = BC.ip, arp = {}, pend = {}, ipModo = false, bgpReinstalar = null, refazerRotas = null;
    function macRoteador(base, i) { var s = String(base || '02:bc:00:00:00:00').split(':'); s[2] = '01'; s[3] = ('0' + (i + 1).toString(16)).slice(-2); return s.join(':'); }
    projeto.dispositivos.forEach(function (d) {
      var t = C().dispositivo(d.tipo);
      disp[d.id] = { id: d.id, nome: d.nome, tipo: d.tipo, comp: t.comportamento, mac: d.config.mac, portas: [], tabela: {}, gateway: d.config.gateway || '', modoRota: d.config.modoRota === 'manual' ? 'manual' : 'automatico', rotasCfg: d.config.rotas || [], rotas: [], dhcpCli: !!d.config.dhcp, dhcpSrv: d.config.servidorDhcp && d.config.servidorDhcp.ativo ? { inicio: +d.config.servidorDhcp.inicio || 100, quantidade: +d.config.servidorDhcp.quantidade || 50 } : null, leases: {}, natCfg: d.config.nat && d.config.nat.ativo ? d.config.nat : null, natTab: [], dhcpEstado: null, wanModo: d.config.wan && (d.config.wan.modo === 'dhcp' || d.config.wan.modo === 'pppoe') ? d.config.wan.modo : null, wanPorta: (d.config.wan && d.config.wan.porta) || 'p1', pppoeSrv: d.config.servidorPppoe && d.config.servidorPppoe.ativo ? { inicio: +d.config.servidorPppoe.inicio || 100, quantidade: +d.config.servidorPppoe.quantidade || 50 } : null, redir: (d.config.redirecionamentos || []).filter(function (x) { return x && x.portaExterna && x.ipInterno; }), protocolo: d.config.protocolo === 'ospf' ? 'ospf' : 'saltos', sdn: t.id === 'switch-sdn' ? { regras: ((d.config.sdn && d.config.sdn.regras) || []).map(function (x) { return { fonte: 'manual', prioridade: +x.prioridade || 100, match: { destino: x.destino || '', origem: x.origem || '', proto: x.proto || '', entrada: x.entrada || '' }, acao: x.acao || 'encaminhar', porta: x.porta || '', pacotes: 0, bytes: 0 }; }), fluxos: [] } : null, bgpAs: d.config.bgp && +d.config.bgp.as > 0 ? +d.config.bgp.as : 0, bgpViz: (d.config.bgp && d.config.bgp.vizinhos) || {}, bgpRedes: d.config.bgp && d.config.bgp.as ? (d.config.bgp.redes || []).filter(function (x) { return x && IPN.valido(x.rede); }).map(function (x) { return { rede: IPN.paraTexto(IPN.rede(x.rede, +x.prefixo)), prefixo: +x.prefixo }; }) : [], vpn: d.config.vpn && d.config.vpn.ativo && d.config.vpn.par ? { par: String(d.config.vpn.par).trim(), redes: (d.config.vpn.redes || []).filter(function (x) { return x && IPN.valido(x.rede); }).map(function (x) { return { rede: x.rede, prefixo: +x.prefixo }; }) } : null };
      arp[d.id] = {};
      d.portas.forEach(function (p) {
        var port = { chave: d.id + '/' + p.id, dev: d.id, pid: p.id, nic: p.nic, fila: p.fila, fifo: [], ocupada: false, enlace: null, par: null, dom: null,
          mac: t.comportamento === 'roteador' ? macRoteador(d.config.mac, disp[d.id].portas.length) : d.config.mac, v6: p.v6 || null, vlan: p.vlan || null, subsCfg: p.subs || null, ip: p.ip || null, prefixo: p.prefixo === undefined ? 24 : p.prefixo, tentativas: 0, serie: [[0, 0]], espera: [], st: { filaMax: 0, descartes: 0, colisoes: 0, enviados: 0 }, wifi: !!p.wifi, disc: p.disc === 'sfq' ? 'sfq' : 'fifo' };
        portas[port.chave] = port; disp[d.id].portas.push(port);
      });
    });
    function taxaDe(c) {
      var da = projeto.dispositivos.filter(function (x) { return x.id === c.a[0]; })[0], db = projeto.dispositivos.filter(function (x) { return x.id === c.b[0]; })[0];
      var na = da.portas.filter(function (p) { return p.id === c.a[1]; })[0].nic, nb = db.portas.filter(function (p) { return p.id === c.b[1]; })[0].nic;
      var cap = C().capacidadeCabo(c.tipo, c.comprimento);
      var errado = C().caboErrado ? C().caboErrado(c.tipo, da.tipo, db.tipo) : false;
      return { taxa: errado ? 0 : Math.min(na, nb, cap.taxa), perdaErro: cap.perdaErro, errado: errado };
    }
    projeto.cabos.forEach(function (c) {
      var r = taxaDe(c), pa = portas[c.a[0] + '/' + c.a[1]], pb = portas[c.b[0] + '/' + c.b[1]];
      if (!pa || !pb) return;
      var e = { id: c.id, a: pa, b: pb, taxa: r.taxa, perdaErro: r.perdaErro, errado: r.errado, prop: c.comprimento / C().VELOCIDADE_SINAL + (+c.atraso || 0), comprimento: c.comprimento, atraso: +c.atraso || 0 };
      enlaces.push(e); pa.enlace = e; pb.enlace = e; pa.par = pb; pb.par = pa;
    });

    /* ---------- Wi-Fi (L31): associação por distância e meio compartilhado com CSMA/CA ---------- */
    var Wf = BC.wifi, radios = {}, ar = [], rtsCts = !!(projeto.wifi && projeto.wifi.rtscts);
    var W_SIFS = 16e-6, W_SLOT = 9e-6, W_DIFS = 34e-6, W_PRE = 20e-6, W_CWMIN = 15, W_CWMAX = 1023, W_TENT = 7, W_RTS = 20, W_CTS = 14, W_ACK = 14;
    function radioDe(id) {
      if (radios[id]) return radios[id];
      var dm = projeto.dispositivos.filter(function (x) { return x.id === id; })[0];
      return (radios[id] = { id: id, x: dm.x / Wf.PX_POR_M, y: dm.y / Wf.PX_POR_M, alc: Wf.alcance(dm), portas: [], nav: 0, ocupado: false, p: null, tok: 0, cw: W_CWMIN, bo: 0, tent: 0, rr: 0, vistos: {} });
    }
    if (Wf) Wf.associar(projeto).forEach(function (as, k) {
      var ps = disp[as.sta] && disp[as.sta].portas.filter(function (x) { return x.wifi && !x.enlace; })[0]; if (!ps || !disp[as.ap]) return;
      var pa = { chave: as.ap + '/r' + (k + 1), dev: as.ap, pid: 'r' + (k + 1), nic: as.taxa, fila: 64, fifo: [], ocupada: false, enlace: null, par: null, dom: null, mac: disp[as.ap].mac, v6: null, vlan: null, subsCfg: null, ip: null, prefixo: 24, tentativas: 0, serie: [[0, 0]], espera: [], st: { filaMax: 0, descartes: 0, colisoes: 0, enviados: 0 }, wifi: true };
      portas[pa.chave] = pa; disp[as.ap].portas.push(pa); ps.nic = as.taxa;
      var e = { id: 'wifi-' + as.sta + '-' + as.ap, a: ps, b: pa, taxa: as.taxa, perdaErro: 0, prop: as.dist / C().VELOCIDADE_SINAL, comprimento: as.dist, wifi: true };
      enlaces.push(e); ps.enlace = e; pa.enlace = e; ps.par = pa; pa.par = ps;
      radioDe(as.sta).portas.push(ps); radioDe(as.ap).portas.push(pa);
    });

    /* VLAN (L22): subinterfaces do roteador (router-on-a-stick) e portas access/trunk do switch. */
    function vinfo(p) {
      var v = p.vlan; if (!v || v.modo !== 'trunk') return { modo: 'access', id: v && +v.id >= 1 ? +v.id : 1 };
      var perm = Array.isArray(v.permitidas) && v.permitidas.length ? v.permitidas.map(Number) : null;
      return { modo: 'trunk', nativa: +v.nativa >= 1 ? +v.nativa : 1, permitidas: perm };
    }
    function permitida(vi, vid) { return !vi.permitidas || vi.permitidas.indexOf(vid) >= 0; }
    Object.keys(disp).forEach(function (id) {
      var d = disp[id];
      if (d.comp === 'switch') d.vlanAtivo = d.portas.some(function (p) { return !!p.vlan; });
      if (d.comp !== 'roteador') return;
      d.portas.slice().forEach(function (ph) {
        if (!ph.subsCfg || !ph.enlace) return;
        ph.subsCfg.forEach(function (c) {
          var vid = +c.vlan; if (!(vid >= 1)) return;
          var sp = { chave: ph.chave + '.' + vid, dev: ph.dev, pid: ph.pid, nic: ph.nic, fila: ph.fila, fifo: ph.fifo, ocupada: false, enlace: ph.enlace, par: ph.par, dom: null, mac: ph.mac, v6: null, ip: c.ip || null, prefixo: c.prefixo === undefined ? 24 : +c.prefixo, tentativas: 0, serie: ph.serie, espera: ph.espera, st: ph.st, fisica: ph, vlanSub: vid };
          portas[sp.chave] = sp; d.portas.push(sp);
        });
      });
    });

    /* Domínios de colisão: hubs ligados entre si formam um canal compartilhado (meio duplex). */
    (function () {
      var visto = {};
      Object.keys(disp).forEach(function (id) {
        if (disp[id].comp !== 'hub' || visto[id]) return;
        var hubs = [], fila = [id], membros = [], cabos = [];
        visto[id] = 1;
        while (fila.length) {
          var h = fila.pop(); hubs.push(h);
          disp[h].portas.forEach(function (p) {
            if (!p.enlace) return;
            if (cabos.indexOf(p.enlace) < 0) cabos.push(p.enlace);
            var o = p.par;
            if (disp[o.dev].comp === 'hub') { if (!visto[o.dev]) { visto[o.dev] = 1; fila.push(o.dev); } }
            else if (membros.indexOf(o) < 0) membros.push(o);
          });
        }
        var taxa = Math.min.apply(null, cabos.map(function (e) { return e.taxa; })) || 0;
        /* Atraso de propagação entre membros: menor caminho pelo grafo de cabos do domínio. */
        var nos = {}, arestas = [];
        cabos.forEach(function (e) { arestas.push([disp[e.a.dev].comp === 'hub' ? e.a.dev : e.a.chave, disp[e.b.dev].comp === 'hub' ? e.b.dev : e.b.chave, e.prop]); });
        function dist(de) {
          var d = {}; d[de] = 0; var pend = [de];
          while (pend.length) {
            pend.sort(function (x, y) { return d[x] - d[y]; });
            var u = pend.shift();
            arestas.forEach(function (a) {
              var v = a[0] === u ? a[1] : a[1] === u ? a[0] : null;
              if (v !== null && (d[v] === undefined || d[u] + a[2] < d[v])) { d[v] = d[u] + a[2]; pend.push(v); }
            });
          }
          return d;
        }
        var props = {};
        membros.forEach(function (m) { props[m.chave] = dist(m.chave); });
        var dom = { membros: membros, taxa: taxa, txs: [], prop: function (a, b) { return props[a.chave][b.chave] || 0; }, hubs: hubs };
        membros.forEach(function (m) { m.dom = dom; });
        dominios.push(dom);
      });
    })();

    /* Segmentos L2 e rotas automáticas dos roteadores (BFS bipartido hosts/roteadores x segmentos). */
    var seg = {}, rotas = {};
    (function () {
      var pai = {};
      function achar(x) { while (pai[x] !== x) { pai[x] = pai[pai[x]]; x = pai[x]; } return x; }
      Object.keys(disp).forEach(function (id) { if (disp[id].comp === 'hub' || disp[id].comp === 'switch') pai[id] = id; });
      function l2(p) { return pai[p.dev] !== undefined; }
      enlaces.forEach(function (e) { if (l2(e.a) && l2(e.b)) pai[achar(e.a.dev)] = achar(e.b.dev); });
      enlaces.forEach(function (e) {
        var s = (l2(e.a) || l2(e.b)) ? 'L2:' + achar(l2(e.a) ? e.a.dev : e.b.dev) : 'c:' + e.id;
        [e.a, e.b].forEach(function (p) { if (!l2(p)) seg[p.chave] = s; });
      });
      var segs = {};
      Object.keys(seg).forEach(function (k) { var p = portas[k]; (segs[seg[k]] = segs[seg[k]] || []).push(p); });
      /* Para cada host destino, calcula onde cada roteador deve mandar. */
      Object.keys(disp).forEach(function (hid) {
        var h = disp[hid]; if (h.comp !== 'host') return;
        var pd = h.portas.filter(function (p) { return seg[p.chave]; })[0]; if (!pd) return;
        var r = rotas[hid] = { routers: {}, segDest: seg[pd.chave], macDest: pd.mac, dist: {} };
        var fila = [{ s: seg[pd.chave], prox: pd.mac, d: 0 }], visto = {};
        visto[seg[pd.chave]] = 1;
        while (fila.length) {
          var cur = fila.shift();
          (segs[cur.s] || []).forEach(function (pr) {
            var rt = disp[pr.dev]; if (rt.comp !== 'roteador' || r.routers[rt.id]) return;
            r.routers[rt.id] = { saida: pr, l2dst: cur.prox, d: cur.d + 1 };
            rt.portas.forEach(function (p2) {
              var s2 = seg[p2.chave]; if (!s2 || visto[s2]) return;
              visto[s2] = 1; fila.push({ s: s2, prox: p2.mac, d: cur.d + 1 });
            });
          });
        }
      });
    })();


    /* ---------- IPv6 (L20b): prefixo /64 por porta de roteador, SLAAC nos computadores, NDP e rotas ---------- */
    var v6Modo = false, fluxoV6 = {}, rotas6 = {};
    (function () {
      var I6 = BC.ip6, SEG = BC.enderecos; if (!I6 || !SEG) return;
      var temPrefixo = false; Object.keys(disp).forEach(function (id) { if (disp[id].comp === 'roteador') disp[id].portas.forEach(function (p) { if (p.v6 && I6.lerBloco(p.v6) && I6.lerBloco(p.v6).p === 64) temPrefixo = true; }); });
      if (!temPrefixo) return;
      var segs = SEG.segmentos(projeto), pref = {};
      segs.forEach(function (s) {
        var rs = s.filter(function (e) { return disp[e.dev].comp === 'roteador' && portas[e.dev + '/' + e.porta].v6; });
        var hosts = s.filter(function (e) { return disp[e.dev].comp === 'host'; }), prefixo = null, gw = null, n = 0;
        rs.forEach(function (e) {
          var po = portas[e.dev + '/' + e.porta], b = I6.lerBloco(po.v6); if (!b || b.p !== 64) return;
          var rede = I6.rede(b.n, 64); if (prefixo === null) prefixo = rede; if (rede !== prefixo) return;
          po.ip6 = I6.paraTexto(rede | BigInt(++n)); po.rede6 = I6.paraTexto(rede); po.seg6 = s; if (!gw) gw = po.ip6;
        });
        if (prefixo === null) return;
        hosts.forEach(function (e) { var po = portas[e.dev + '/' + e.porta]; po.ip6 = I6.slaac(I6.paraTexto(prefixo) + '/64', po.mac); po.rede6 = I6.paraTexto(prefixo); po.gw6 = gw; });
      });
      v6Modo = Object.keys(portas).some(function (k) { return portas[k].ip6; });
      var rot = Object.keys(disp).filter(function (id) { return disp[id].comp === 'roteador'; }).map(function (id) { return disp[id]; });
      function ifs6(r) { return r.portas.filter(function (p) { return p.ip6 && p.enlace && p.seg6; }); }
      rot.forEach(function (r) {
        r.rotas6 = []; var conh = {};
        ifs6(r).forEach(function (p) { conh[p.rede6] = 1; r.rotas6.push({ rede: p.rede6, prefixo: 64, via: null, porta: p, tipo: 'conectada' }); });
        var fila = ifs6(r).map(function (p) { return { porta: p, primeiro: null }; }), vis = {}; vis[r.id] = 1;
        while (fila.length) {
          var cur = fila.shift();
          rot.forEach(function (r2) {
            if (vis[r2.id]) return;
            var viz = ifs6(r2).filter(function (q) { return q.rede6 === cur.porta.rede6; })[0]; if (!viz) return;
            vis[r2.id] = 1; var primeiro = cur.primeiro || { via: viz.ip6, porta: cur.porta };
            ifs6(r2).forEach(function (q2) {
              if (!conh[q2.rede6]) { conh[q2.rede6] = 1; r.rotas6.push({ rede: q2.rede6, prefixo: 64, via: primeiro.via, porta: primeiro.porta, tipo: 'automática' }); }
              fila.push({ porta: q2, primeiro: primeiro });
            });
          });
        }
      });
    })();

    /* ---------- Modo IP (fase 2): ARP, gateway e tabelas de rotas ---------- */
    (function () {
      Object.keys(disp).forEach(function (id) { disp[id].portas.forEach(function (p) { if (p.ip && IPN.valido(p.ip)) ipModo = true; }); });
      if (!ipModo) return;
      var roteadores = Object.keys(disp).filter(function (id) { return disp[id].comp === 'roteador'; }).map(function (id) { return disp[id]; });
      roteadores.forEach(function (r) { r.portas.forEach(function (p) { p.ipIni = !!(p.ip && IPN.valido(p.ip)); }); });
      function ifs(r) { return r.desligado ? [] : r.portas.filter(function (p) { return p.ip && p.ipIni && IPN.valido(p.ip) && p.enlace && !p.enlace.caido; }); }
      function montarIGP() {
      roteadores.forEach(function (r) {
        var aprendidas = (r.rotas || []).filter(function (x) { return x.dhcp; });
        r.rotas = aprendidas.slice();
        ifs(r).forEach(function (p) { r.rotas.push({ rede: IPN.paraTexto(IPN.rede(p.ip, p.prefixo)), prefixo: p.prefixo, via: null, porta: p, tipo: 'conectada' }); });
        (r.rotasCfg || []).forEach(function (c) {
          var via = c.via, porta = ifs(r).filter(function (p) { return IPN.mesmaRede(p.ip, p.prefixo, via); })[0];
          if (porta && IPN.valido(c.rede)) r.rotas.push({ rede: c.rede, prefixo: +c.prefixo, via: via, porta: porta, tipo: (+c.prefixo === 0 ? 'padrão' : 'manual') });
        });
      });
      /* Modo automático: cada roteador aprende as redes dos vizinhos (busca em largura, menor número de saltos). */
      roteadores.forEach(function (r) {
        if (r.modoRota === 'manual') return;
        var conhecidas = {}; r.rotas.forEach(function (x) { conhecidas[x.rede + '/' + x.prefixo] = 1; });
        var fila = [], visitados = {}; visitados[r.id] = 1;
        ifs(r).forEach(function (p) { fila.push({ rot: r, porta: p, primeiro: null }); });
        while (fila.length) {
          var cur = fila.shift();
          roteadores.forEach(function (r2) {
            if (visitados[r2.id]) return;
            if (r.bgpAs && r2.bgpAs && r.bgpAs !== r2.bgpAs) return;
            var vizinho = ifs(r2).filter(function (q) { return IPN.mesmaRede(q.ip, q.prefixo, cur.porta.ip) && q.prefixo === cur.porta.prefixo; })[0]; if (!vizinho) return;
            visitados[r2.id] = 1; var primeiro = cur.primeiro || { via: vizinho.ip, porta: cur.porta };
            ifs(r2).forEach(function (q2) {
              var rede = IPN.paraTexto(IPN.rede(q2.ip, q2.prefixo)), k = rede + '/' + q2.prefixo;
              if (!conhecidas[k]) { conhecidas[k] = 1; r.rotas.push({ rede: rede, prefixo: q2.prefixo, via: primeiro.via, porta: primeiro.porta, tipo: 'automática' }); }
              fila.push({ rot: r2, porta: q2, primeiro: primeiro });
            });
          });
        }
      });
      /* OSPF: Dijkstra com custo = 10 Gb/s ÷ velocidade da interface (substitui as rotas automáticas por saltos). */
      roteadores.forEach(function (r) {
        if (r.protocolo !== 'ospf' || r.modoRota === 'manual') return;
        function custo(p) { return p.enlace && p.enlace.taxa > 0 ? Math.max(1, Math.round(1e10 / p.enlace.taxa)) : Infinity; }
        r.rotas = r.rotas.filter(function (x) { return x.tipo !== 'automática'; });
        var dist = {}, via = {}, feito = {}; dist[r.id] = 0;
        for (;;) {
          var u = null; roteadores.forEach(function (x) { if (!feito[x.id] && dist[x.id] !== undefined && (u === null || dist[x.id] < dist[u.id])) u = x; });
          if (!u) break; feito[u.id] = true;
          ifs(u).forEach(function (p) {
            roteadores.forEach(function (v) {
              if (v === u || feito[v.id] || (u.bgpAs && v.bgpAs && u.bgpAs !== v.bgpAs)) return;
              var vz = ifs(v).filter(function (q) { return IPN.mesmaRede(q.ip, q.prefixo, p.ip) && q.prefixo === p.prefixo; })[0]; if (!vz) return;
              var novo = dist[u.id] + custo(p); if (dist[v.id] === undefined || novo < dist[v.id]) { dist[v.id] = novo; via[v.id] = u === r ? { via: vz.ip, porta: p } : via[u.id]; }
            });
          });
        }
        var conhecidas = {}; r.rotas.forEach(function (x) { conhecidas[x.rede + '/' + x.prefixo] = { c: 0 }; });
        roteadores.forEach(function (v) {
          if (v === r || dist[v.id] === undefined) return;
          ifs(v).forEach(function (q) {
            var rede = IPN.paraTexto(IPN.rede(q.ip, q.prefixo)), k = rede + '/' + q.prefixo, total = dist[v.id] + custo(q), ex = conhecidas[k];
            if (ex && (ex.c === 0 || ex.c <= total)) return;
            if (ex) r.rotas = r.rotas.filter(function (x) { return !(x.rede === rede && x.prefixo === q.prefixo && x.tipo === 'automática'); });
            conhecidas[k] = { c: total }; r.rotas.push({ rede: rede, prefixo: q.prefixo, via: via[v.id].via, porta: via[v.id].porta, tipo: 'automática (OSPF, custo ' + total + ')' });
          });
        });
      });
      }
      montarIGP(); refazerRotas = function () { montarIGP(); if (bgpReinstalar) bgpReinstalar(); };
      /* BGP (L26): sessões eBGP entre roteadores de AS diferentes na mesma rede; as rotas escolhidas por AS-PATH entram na tabela. */
      var bgpRs = roteadores.filter(function (r) { return r.bgpAs; });
      if (bgpRs.length && BC.bgp) {
        var sess = [];
        bgpRs.forEach(function (r) { ifs(r).forEach(function (p) { bgpRs.forEach(function (r2) {
          if (r2 === r || r2.bgpAs === r.bgpAs || r.id > r2.id) return;
          var q = ifs(r2).filter(function (x) { return IPN.mesmaRede(x.ip, x.prefixo, p.ip) && x.prefixo === p.prefixo; })[0]; if (q) sess.push({ id: r.id + '|' + r2.id, a: r.id, b: r2.id, pa: p, pb: q });
        }); }); });
        bgpReinstalar = function () {
          roteadores.forEach(function (r) { r.rotas = r.rotas.filter(function (x) { return String(x.tipo).indexOf('BGP') !== 0; }); });
          var caidas = sess.filter(function (s) { return (s.pa.enlace && s.pa.enlace.caido) || (s.pb.enlace && s.pb.enlace.caido) || (disp[s.a].desligado) || (disp[s.b].desligado); }).map(function (s) { return s.id; });
          var res = BC.bgp.convergir({ roteadores: bgpRs.map(function (r) { return { id: r.id, nome: r.nome, as: r.bgpAs, redes: r.bgpRedes, viz: r.bgpViz }; }), sessoes: sess.map(function (s) { return { id: s.id, a: s.a, b: s.b }; }), caidas: caidas });
          bgpRs.forEach(function (r) {
            var tab = res.rib[r.id]; Object.keys(tab).forEach(function (k) {
              var x = tab[k]; if (x.tipo === 'local') return;
              if (r.rotas.some(function (rt) { return rt.rede + '/' + rt.prefixo === k && rt.tipo === 'conectada'; })) return;
              var via = null, porta = null;
              if (x.tipo === 'ebgp') { var s = sess.filter(function (z) { return (z.a === r.id && z.b === x.de) || (z.b === r.id && z.a === x.de); })[0]; if (s) { var meu = s.a === r.id; porta = meu ? s.pa : s.pb; via = (meu ? s.pb : s.pa).ip; } }
              else { var bd = disp[x.borda], ip0 = bd && ifs(bd)[0] ? ifs(bd)[0].ip : null, rt = ip0 ? buscarRota(r, ip0) : null; if (rt) { porta = rt.porta; via = rt.proximo; } }
              if (!porta || !via) return;
              r.rotas.push({ rede: k.split('/')[0], prefixo: x.prefixo, via: via, porta: porta, tipo: 'BGP (AS-PATH ' + (x.aspath.join(' ') || '—') + ', pref. ' + (x.lp || 100) + ')' });
            });
          });
        };
        bgpReinstalar();
      }
    })();
    function portaIP(d) { return d.portas.filter(function (p) { return p.enlace && p.ip && IPN.valido(p.ip); })[0] || null; }
    var natPorFluxo = {}, aguardaDhcp = {};
    function hashFluxo(id) { var h = 0; String(id).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) % 16000; }); return h; }
    /* ---------- DHCP simplificado: discover, offer, request, ack ---------- */
    function pacoteDhcp(dev, porta, op, campos) {
      var q = { id: ++idPacote, fluxo: 'dhcp', seq: 0, tipo: campos.tipo || 'dhcp', dhcpOp: op, tamanho: campos.tipo === 'pppoe' ? 64 : 342, origem: dev.id, destino: null, ttl: 1, tCriacao: agora, t0: agora, proto: 'udp', carga: 0, l2src: porta.mac };
      for (var k in campos) q[k] = campos[k];
      log('dhcp-' + op, { pacote: q.id, fluxo: 'dhcp', onde: porta.chave, de: dev.id, ip: q.oferta || q.pedido || null, pppoe: q.tipo === 'pppoe' });
      enfileirar(porta, q);
    }
    function iniciarDhcp(h) {
      var hp = h.comp === 'roteador' ? h.portas.filter(function (x) { return x.pid === h.wanPorta && x.enlace; })[0] : h.portas.filter(function (x) { return x.enlace; })[0]; if (!hp) return;
      var tp = h.comp === 'roteador' && h.wanModo === 'pppoe' ? 'pppoe' : 'dhcp'; h.dhcpEstado = 'procurando'; var tent = 1;
      function discover() { pacoteDhcp(h, hp, 'discover', { tipo: tp, ipSrc: '0.0.0.0', ipDst: '255.255.255.255', l2dst: BROADCAST, portaSrc: tp === 'dhcp' ? 68 : null, portaDst: tp === 'dhcp' ? 67 : null }); }
      discover();
      (function vigiar() {
        agendar(agora + 1, function () {
          if (h.dhcpEstado === 'ok') return;
          if (tent >= 3) {
            h.dhcpEstado = 'falhou'; log('dhcp-falhou', { de: h.id });
            (aguardaDhcp[h.id] || []).forEach(function (w) { var f = fluxo(w.base.fluxo); if (!w.base.semContar) f.enviados++; descartar({ id: ++idPacote, fluxo: w.base.fluxo }, 'DHCP sem resposta', hp); });
            aguardaDhcp[h.id] = []; return;
          }
          tent++; h.dhcpEstado = 'procurando'; discover(); vigiar();
        });
      })();
    }
    function alugar(r, p, mac, srv) {
      if (r.leases[mac]) return r.leases[mac].ip;
      var net = IPN.rede(p.ip, p.prefixo), tam = Math.pow(2, 32 - p.prefixo), usados = {};
      Object.keys(disp).forEach(function (id) { disp[id].portas.forEach(function (x) { if (x.ip) usados[x.ip] = 1; }); });
      Object.keys(r.leases).forEach(function (m) { usados[r.leases[m].ip] = 1; });
      for (var o = srv.inicio; o < srv.inicio + srv.quantidade && o < tam - 1; o++) {
        var ip = IPN.paraTexto(net + o); if (!usados[ip]) { r.leases[mac] = { ip: ip, prefixo: p.prefixo, porta: p.pid, desde: agora }; return ip; }
      }
      return null;
    }
    function dhcpRecebe(d, p, q) {
      if (d.comp === 'roteador' && (q.dhcpOp === 'discover' || q.dhcpOp === 'request')) {
        var srv = q.tipo === 'pppoe' ? d.pppoeSrv : d.dhcpSrv; if (!srv || !p.ip) return;
        if (q.dhcpOp === 'discover') {
          var ip = alugar(d, p, q.l2src, srv); if (!ip) { log('dhcp-esgotado', { de: d.id, onde: p.chave }); return; }
          pacoteDhcp(d, p, 'offer', { tipo: q.tipo, destino: q.origem, ipSrc: p.ip, ipDst: ip, oferta: ip, dhcpPrefixo: p.prefixo, dhcpGateway: p.ip, l2dst: q.l2src, portaSrc: 67, portaDst: 68 });
        } else if (q.dhcpOp === 'request') {
          var l = d.leases[q.l2src]; if (!l || l.ip !== q.pedido) return;
          pacoteDhcp(d, p, 'ack', { tipo: q.tipo, destino: q.origem, ipSrc: p.ip, ipDst: l.ip, oferta: l.ip, dhcpPrefixo: l.prefixo, dhcpGateway: p.ip, l2dst: q.l2src, portaSrc: 67, portaDst: 68 });
        }
      } else if (d.dhcpCli && q.destino === d.id && ((d.comp === 'roteador' && d.wanModo === 'pppoe') === (q.tipo === 'pppoe'))) {
        if (q.dhcpOp === 'offer' && d.dhcpEstado === 'procurando') {
          d.dhcpEstado = 'pedindo';
          pacoteDhcp(d, p, 'request', { tipo: q.tipo, ipSrc: '0.0.0.0', ipDst: '255.255.255.255', pedido: q.oferta, servidor: q.ipSrc, dhcpPrefixo: q.dhcpPrefixo, dhcpGateway: q.dhcpGateway, l2dst: BROADCAST, portaSrc: q.tipo === 'dhcp' ? 68 : null, portaDst: q.tipo === 'dhcp' ? 67 : null });
        } else if (q.dhcpOp === 'ack' && d.dhcpEstado === 'pedindo') {
          p.ip = q.oferta; p.prefixo = q.dhcpPrefixo; d.dhcpEstado = 'ok'; arp[d.id] = {};
          if (d.comp === 'roteador') d.rotas.push({ rede: '0.0.0.0', prefixo: 0, via: q.dhcpGateway, porta: p, tipo: 'padrão', dhcp: true }); else d.gateway = q.dhcpGateway;
          log('dhcp-ok', { de: d.id, onde: p.chave, ip: p.ip, gateway: d.gateway });
          var fila = aguardaDhcp[d.id] || []; aguardaDhcp[d.id] = []; fila.forEach(function (w) { enviarIP(w.de, w.para, w.base); });
        }
      }
    }
    /* Porta publicada: quem está fora fala com o IP de fora do roteador, na porta externa da regra. */
    function achaRedir(ipDestino, ipOrigem) {
      var res = null;
      Object.keys(disp).forEach(function (id) {
        var r = disp[id]; if (res || r.comp !== 'roteador' || !r.natCfg || !r.redir.length) return;
        var fora = r.portas.filter(function (x) { return x.pid === r.natCfg.fora && x.ip; })[0]; if (!fora) return;
        var atras = r.portas.some(function (x) { return x !== fora && x.ip && IPN.mesmaRede(x.ip, x.prefixo, ipOrigem); }); if (atras) return;
        r.redir.forEach(function (rg) { if (!res && rg.ipInterno === ipDestino) res = { ip: fora.ip, porta: +rg.portaExterna }; });
      });
      return res;
    }
    function ipPrivado(ip) { var n = IPN.paraNum(ip); if (n === null) return false; return IPN.mesmaRede(ip, 8, '10.0.0.0') || IPN.mesmaRede(ip, 12, '172.16.0.0') || IPN.mesmaRede(ip, 16, '192.168.0.0') || IPN.mesmaRede(ip, 10, '100.64.0.0'); }
    function ipDe(id) { var p = portaIP(disp[id]); return p ? p.ip : null; }
    /* Melhor rota (prefixo mais longo; conectada ganha empate). */
    function buscarRota(r, ipDst) {
      var melhor = null;
      r.rotas.forEach(function (x) { if (IPN.mesmaRede(x.rede, x.prefixo, ipDst) && (!melhor || x.prefixo > melhor.prefixo)) melhor = x; });
      return melhor ? { porta: melhor.porta, proximo: melhor.via || ipDst } : null;
    }
    function enviarARP(dev, porta, ipAlvo, fluxoId, v6) {
      var q = { id: ++idPacote, fluxo: fluxoId, seq: 0, tipo: 'arp', v6: !!v6, arpOp: 'pedido', tamanho: v6 ? 86 : 64, origem: dev.id, destino: null, ipSrc: v6 ? porta.ip6 : porta.ip, ipDst: ipAlvo, l2src: porta.mac, l2dst: BROADCAST, ttl: 1, tCriacao: agora, t0: agora, proto: null, carga: 0 };
      log('arp-pedido', { pacote: q.id, fluxo: fluxoId, onde: porta.chave, ip: ipAlvo, de: dev.id, v6: !!v6 });
      enfileirar(porta, q);
    }
    /* Entrega `q` ao próximo salto `proximo` pela `porta`; se o MAC ainda é desconhecido, pergunta com ARP e guarda o pacote. */
    function resolverEEnviar(dev, porta, proximo, q) {
      var mac = arp[dev.id][proximo];
      if (mac) { q.l2src = porta.mac; q.l2dst = mac; return enfileirar(porta, q); }
      var k = dev.id + '|' + proximo, e = pend[k];
      if (e) { if (e.lista.length >= 32) return descartar(q, 'fila do ARP cheia', porta); e.lista.push({ q: q, porta: porta }); return; }
      e = pend[k] = { lista: [{ q: q, porta: porta }], tent: 1, dev: dev, porta: porta, ip: proximo };
      enviarARP(dev, porta, proximo, q.fluxo, q.v6);
      (function tentar() {
        agendar(agora + 1, function () {
          if (pend[k] !== e) return;
          if (e.tent >= 3) { delete pend[k]; e.lista.forEach(function (x) { descartar(x.q, 'ARP sem resposta', x.porta); }); return; }
          e.tent++; enviarARP(dev, porta, proximo, q.fluxo, q.v6); tentar();
        });
      })();
    }
    function arpRecebe(d, p, q) {
      var meu = q.v6 ? p.ip6 : p.ip;
      if (!meu) return;
      if (q.arpOp === 'pedido') {
        if (q.ipDst !== meu) return;
        arp[d.id][q.ipSrc] = q.l2src;
        var r = { id: ++idPacote, fluxo: q.fluxo, seq: 0, tipo: 'arp', v6: !!q.v6, arpOp: 'resposta', tamanho: q.v6 ? 86 : 64, origem: d.id, destino: q.origem, ipSrc: meu, ipDst: q.ipSrc, l2src: p.mac, l2dst: q.l2src, ttl: 1, tCriacao: agora, t0: agora, proto: null, carga: 0 };
        log('arp-resposta', { pacote: r.id, fluxo: q.fluxo, onde: p.chave, ip: meu, mac: p.mac, de: d.id, v6: !!q.v6 });
        enfileirar(p, r);
      } else {
        arp[d.id][q.ipSrc] = q.l2src; var k = d.id + '|' + q.ipSrc, e = pend[k]; if (!e) return; delete pend[k];
        e.lista.forEach(function (x) { x.q.l2src = x.porta.mac; x.q.l2dst = q.l2src; enfileirar(x.porta, x.q); });
      }
    }
    function enviarIP(de, para, base) {
      var h = disp[de];
      if (h.dhcpCli && !portaIP(h) && h.dhcpEstado !== 'falhou') { (aguardaDhcp[de] = aguardaDhcp[de] || []).push({ de: de, para: para, base: base }); return; }
      var f = fluxo(base.fluxo);
      var q = { id: ++idPacote, fluxo: base.fluxo, seq: base.seq || 0, tipo: base.tipo, tamanho: base.tamanho, origem: de, destino: para, l2src: null, l2dst: null, ttl: base.ttl || 64, trace: base.trace, tCriacao: agora, t0: base.t0 !== undefined ? base.t0 : agora, proto: base.proto || null, carga: base.carga || base.tamanho, retrans: !!base.retrans, flag: base.flag, jan: base.jan, sack: base.sack, sonda: base.sonda };
      if (!base.semContar) { f.enviados++; if (f.primeiroEnvio === null) f.primeiroEnvio = agora; }
      var hp = portaIP(h), dst = ipDe(para);
      if (!hp) return descartar(q, h.portas.some(function (p) { return p.enlace; }) ? 'sem endereço IP' : 'porta sem cabo', null);
      if (!dst) return descartar(q, 'destino sem endereço IP', hp);
      q.ipSrc = hp.ip; q.ipDst = dst;
      var pc = 49152 + hashFluxo(base.fluxo), icmp = base.tipo === 'ping' || base.tipo === 'pong', ps = base.proto === 'tcp' ? 80 : icmp ? pc : 5000, resp = base.tipo === 'ack' || base.tipo === 'pong' || !!base.resp;
      q.portaSrc = resp ? ps : pc; q.portaDst = resp ? pc : ps;
      var cadeia = natPorFluxo[base.fluxo] || [];
      if (resp) {
        var deRedir = cadeia.filter(function (en) { return en.tipo === 'redir' && en.ipInt === hp.ip; })[0];
        if (deRedir) q.portaSrc = deRedir.portaInt;
        cadeia.forEach(function (en) { if (en.tipo !== 'redir' && en.ipInt === dst) { q.ipDst = dst = en.ipExt; q.portaDst = en.portaExt; } });
      } else {
        var al = achaRedir(dst, hp.ip); if (al) { q.ipDst = dst = al.ip; q.portaDst = al.porta; }
      }
      var prox = IPN.mesmaRede(hp.ip, hp.prefixo, dst) ? dst : h.gateway;
      if (!prox || !IPN.valido(prox) || !IPN.mesmaRede(hp.ip, hp.prefixo, prox)) return descartar(q, 'sem gateway', hp);
      log('envio', { pacote: q.id, fluxo: q.fluxo, de: de, para: para, tipo: q.tipo });
      resolverEEnviar(h, hp, prox, q);
    }

    /* ---------- Medições ---------- */
    function ponto(arr, t, v) {
      var u = arr[arr.length - 1];
      if (u && u[0] === t) { u[1] = v; return; }
      if (u && u[1] === v && arr.length > 1 && arr[arr.length - 2][1] === v) { u[0] = t; return; }
      arr.push([t, v]);
      if (arr.length > MAX_PONTOS) { var n = []; for (var i = 0; i < arr.length; i += 2) n.push(arr[i]); if (n[n.length - 1] !== arr[arr.length - 1]) n.push(arr[arr.length - 1]); arr.length = 0; Array.prototype.push.apply(arr, n); }
    }
    function fluxo(id) {
      return fluxos[id] || (fluxos[id] = { id: id, retransmissoes: 0, timeouts: 0, concluidoEm: null, serieCwnd: [], serieSsthresh: [], serieRwnd: [], conexao: null, serieEntrega: [[0, 0]], enviados: 0, entregues: 0, bytesEntregues: 0, perdas: {}, atrasoSoma: 0, atrasoMin: Infinity, atrasoMax: 0, primeiroEnvio: null, ultimaEntrega: null, rtts: [] });
    }
    function descartar(q, motivo, p) {
      var f = fluxo(q.fluxo); f.perdas[motivo] = (f.perdas[motivo] || 0) + 1;
      if (p) p.st.descartes++;
      log('descarte', { pacote: q.id, fluxo: q.fluxo, motivo: motivo, onde: p ? p.chave : null });
    }

    /* ---------- Transmissão ---------- */
    function clonar(q, mudar) { var n = {}; for (var k in q) n[k] = q[k]; for (var m in mudar) n[m] = mudar[m]; return n; }
    function tirar(p) {
      p.fifo.shift(); if (p.disc === 'sfq' && p.fifo.length) p.sfqRod = p.fifo[0].rodada; ponto(p.serie, agora, p.fifo.length);
      if (p.espera.length) { var w = p.espera; p.espera = []; w.forEach(function (f) { f(); }); }
    }
    function registrarCaptura(t, p, dir, q) {
      if (!capturar || capturas.length >= 60000 || q.v6 || q.encap) return;
      function ipf(id) { var x = disp[id]; return x && portaIP(x) ? portaIP(x).ip : '10.255.0.' + ((ordemDisp[id] || 0) + 1); }
      capturas.push({ t: t, porta: p.chave, dev: p.dev, dir: dir, tipo: q.tipo, proto: q.proto, dhcpOp: q.dhcpOp, arpOp: q.arpOp, seq: q.seq, tamanho: q.tamanho, carga: q.carga || 0, ttl: q.ttl,
        l2src: q.l2src || (dir === 'tx' ? p.mac : (p.par ? p.par.mac : p.mac)), l2dst: q.l2dst || (dir === 'tx' ? (p.par ? p.par.mac : '') : p.mac),
        ipSrc: q.ipSrc || ipf(q.origem), ipDst: q.ipDst || (q.destino ? ipf(q.destino) : '255.255.255.255'), portaSrc: q.portaSrc, portaDst: q.portaDst, flag: q.flag, oferta: q.oferta, pedido: q.pedido, retrans: !!q.retrans });
    }
    /* RED (Random Early Detection): descarta de forma aleatória, antes de a fila encher, conforme a fila média. */
    var redCfg = projeto.red || {}, red = { ativo: !!redCfg.ativo, min: Math.max(1, +redCfg.minTh || 5), max: Math.max(2, +redCfg.maxTh || 15), maxP: +redCfg.maxP > 0 ? Math.min(1, +redCfg.maxP) : 0.1, peso: 0.2 };
    if (red.max <= red.min) red.max = red.min + 1;
    function redAceita(p) {
      var n = p.fifo.length; p.redMedia = p.redMedia === undefined ? n : (1 - red.peso) * p.redMedia + red.peso * n;
      if (p.redMedia < red.min) return true;
      if (p.redMedia >= red.max) return false;
      return rng() >= red.maxP * (p.redMedia - red.min) / (red.max - red.min);
    }
    /* SFQ (Stochastic Fairness Queueing): os fluxos caem em 16 baldes (hash do fluxo) e a fila atende um pacote de cada balde por vez.
       Com a fila cheia, descarta do balde mais pesado, não de quem chegou. */
    function sfqInserir(p, q) {
      var ini = p.ocupada && p.fifo.length ? 1 : 0, b = hashFluxo(q.fluxo) % 16, cont = {}, i;
      for (i = ini; i < p.fifo.length; i++) cont[p.fifo[i].sfqB] = (cont[p.fifo[i].sfqB] || 0) + 1;
      if (p.fifo.length >= p.fila) {
        var maior = -1, bMaior = null; Object.keys(cont).forEach(function (k) { if (cont[k] > maior) { maior = cont[k]; bMaior = +k; } });
        if (bMaior === null || (cont[b] || 0) >= maior) { descartar(q, 'fila cheia', p); return false; }
        for (i = p.fifo.length - 1; i >= ini; i--) if (p.fifo[i].sfqB === bMaior) { descartar(p.fifo.splice(i, 1)[0], 'SFQ: descartou do fluxo mais pesado', p); if (p.sfqUlt && p.sfqUlt[bMaior] !== undefined) p.sfqUlt[bMaior]--; break; }
      }
      var ult = p.sfqUlt = p.sfqUlt || {}, rod = Math.max(ult[b] === undefined ? 0 : ult[b] + 1, (p.sfqRod || 0) + 1);
      q.sfqB = b; q.rodada = rod; ult[b] = rod; if (!p.fifo.length) p.sfqRod = rod;
      var pos = p.fifo.length; while (pos > ini && p.fifo[pos - 1].rodada > rod) pos--;
      p.fifo.splice(pos, 0, q); return true;
    }
    function enfileirar(p, q) {
      if (p.fisica) { q = clonar(q, { vlan: p.vlanSub, tamanho: q.tamanho + 4 }); p = p.fisica; }
      if (p.enlace && p.enlace.caido) return descartar(q, 'cabo caído', p);
      if (disp[p.dev] && disp[p.dev].desligado) return descartar(q, 'equipamento desligado', p);
      if (!p.enlace) return descartar(q, 'porta sem cabo', p);
      if (p.enlace.taxa <= 0) return descartar(q, p.enlace.errado ? 'cabo errado (crossover entre equipamentos de classes diferentes)' : 'cabo fora de alcance', p);
      if (p.disc !== 'sfq' && p.fifo.length >= p.fila) return descartar(q, 'fila cheia', p);
      if (red.ativo && disp[p.dev].comp !== 'host' && !redAceita(p)) return descartar(q, 'RED (descarte antecipado)', p);
      if (p.disc === 'sfq') { if (!sfqInserir(p, q)) return; } else p.fifo.push(q); ponto(p.serie, agora, p.fifo.length);
      if (p.fifo.length > p.st.filaMax) p.st.filaMax = p.fifo.length;
      log('enfileirou', { pacote: q.id, fluxo: q.fluxo, onde: p.chave, fila: p.fifo.length });
      if (!p.ocupada) iniciar(p);
    }
    function iniciar(p) {
      p.ocupada = true;
      if (p.enlace && p.enlace.wifi) { var rd0 = radios[p.dev]; if (rd0 && !rd0.ocupado) wifiProximo(rd0); return; }
      if (p.dom) return tentarHub(p);
      var q = p.fifo[0], e = p.enlace, dur = q.tamanho * 8 / e.taxa, t0 = agora, destino = p.par;
      var vid = ++idPacote + 'v'; voo[vid] = { id: q.id, fluxo: q.fluxo, tipo: q.tipo, tamanho: q.tamanho, enlace: e.id, de: p.chave, para: destino.chave, t0: t0, txDur: dur, prop: e.prop, seq: q.seq, proto: q.proto, retrans: !!q.retrans, origem: q.origem, destino: q.destino, ttl: q.ttl, v6: q.v6, vlan: q.vlan, encap: q.encap, interno: q.interno, carga: q.carga, ipSrc: q.ipSrc, ipDst: q.ipDst, arpOp: q.arpOp, l2src: q.l2src, l2dst: q.l2dst, dhcpOp: q.dhcpOp, oferta: q.oferta, pedido: q.pedido, portaSrc: q.portaSrc, portaDst: q.portaDst, flag: q.flag, natTraduzido: q.natTraduzido };
      log('tx', { pacote: q.id, fluxo: q.fluxo, onde: p.chave, dur: dur }); registrarCaptura(t0, p, 'tx', q);
      agendar(t0 + dur, function () { tirar(p); p.ocupada = false; p.st.enviados++; if (p.fifo.length) iniciar(p); });
      agendar(t0 + dur + e.prop, function () {
        delete voo[vid];
        if (e.caido) return descartar(q, 'cabo caído', p);
        if (e.perdaErro > 0 && rng() < e.perdaErro) return descartar(q, 'erro no cabo', p);
        receber(destino, q);
      });
    }


    /* Wi-Fi: CSMA/CA (escuta o ar, espera DIFS, sorteia o recuo, confirma com ACK) e RTS/CTS opcional. */
    function ouve(r, tx) { return tx.rd !== r && Math.hypot(tx.rd.x - r.x, tx.rd.y - r.y) <= tx.rd.alc + 1e-9; }
    function wifiOcupadoAte(rd) {
      var t = rd.nav; ar.forEach(function (x) { if (x.fim > agora && (x.rd === rd || (ouve(rd, x) && x.ini <= agora - W_SLOT + 1e-12))) t = Math.max(t, x.fim); }); return t;
    }
    function wifiSobreposto(tx, r) {
      return ar.some(function (t2) { return t2 !== tx && t2.ini < tx.fim - 1e-15 && t2.fim > tx.ini + 1e-15 && (t2.rd === r || ouve(r, t2)); });
    }
    function wifiProximo(rd) {
      var n = rd.portas.length, achou = null;
      for (var i = 0; i < n && !achou; i++) { var c = rd.portas[(rd.rr + i) % n]; if (c.fifo.length) { achou = c; rd.rr = (rd.rr + i + 1) % n; } }
      if (!achou) { rd.ocupado = false; return; }
      rd.ocupado = true; rd.p = achou; achou.ocupada = true; rd.tent = 0; rd.cw = W_CWMIN;
      rd.bo = wifiOcupadoAte(rd) > agora + 1e-12 ? Math.floor(rng() * (rd.cw + 1)) : (rd.posBo > agora ? Math.ceil((rd.posBo - agora) / W_SLOT) : 0);
      wifiEspera(rd);
    }
    function wifiEspera(rd) {
      var b = wifiOcupadoAte(rd), tok = ++rd.tok;
      if (b > agora + 1e-12) { log('espera-meio', { onde: rd.p.chave, pacote: rd.p.fifo[0].id, fluxo: rd.p.fifo[0].fluxo, ate: b, wifi: true }); agendar(b, function () { if (tok === rd.tok) wifiEspera(rd); }); return; }
      agendar(agora + W_DIFS, function () { if (tok !== rd.tok) return; if (wifiOcupadoAte(rd) > agora + 1e-12) return wifiEspera(rd); wifiSlot(rd, tok); });
    }
    function wifiSlot(rd, tok) {
      if (rd.bo <= 0) return wifiTx(rd);
      rd.bo--;
      agendar(agora + W_SLOT, function () { if (tok !== rd.tok) return; if (wifiOcupadoAte(rd) > agora + 1e-12) return wifiEspera(rd); wifiSlot(rd, tok); });
    }
    function wifiDur(bytes, taxa) { return W_PRE + bytes * 8 / taxa; }
    function wifiAr(rd, rr, tipo, bytes, enlace, extra) {
      var tx = { rd: rd, rr: rr, tipo: tipo, ini: agora, fim: agora + wifiDur(bytes, enlace.taxa), enlace: enlace, bytes: bytes, resolvido: false };
      for (var k in extra) tx[k] = extra[k];
      ar = ar.filter(function (x) { return x.fim > agora - 1e-3; }); ar.push(tx);
      var pEmite = tx.pEmite, pRecebe = tx.pRecebe, q = tx.q, dur = tx.fim - tx.ini, vid = ++idPacote + 'v';
      log('wifi-tx', { onde: pEmite.chave, tipo: tipo, dur: dur, pacote: q.id, fluxo: q.fluxo });
      if (tipo === 'dados') { log('tx', { pacote: q.id, fluxo: q.fluxo, onde: pEmite.chave, dur: dur, wifi: true }); registrarCaptura(agora, pEmite, 'tx', q); voo[vid] = { id: q.id, fluxo: q.fluxo, tipo: q.tipo, tamanho: q.tamanho, enlace: enlace.id, de: pEmite.chave, para: pRecebe.chave, t0: agora, txDur: dur, prop: enlace.prop, seq: q.seq, proto: q.proto, retrans: !!q.retrans, origem: q.origem, destino: q.destino, ttl: q.ttl, carga: q.carga, l2src: q.l2src, l2dst: q.l2dst, arpOp: q.arpOp, flag: q.flag }; }
      else voo[vid] = { id: ++idPacote, fluxo: q.fluxo, tipo: 'ack', tamanho: bytes, enlace: enlace.id, de: pEmite.chave, para: pRecebe.chave, t0: agora, txDur: dur, prop: enlace.prop, seq: 0, proto: 'wifi', flag: tipo, origem: pEmite.dev, destino: pRecebe.dev };
      agendar(tx.fim + enlace.prop, function () { delete voo[vid]; });
      agendar(tx.fim, function () { wifiFimAr(tx); });
      return tx;
    }
    /* No modo infraestrutura, tudo o que a estação envia vai para o ponto de acesso e é confirmado (ACK),
       mesmo com destino Ethernet de difusão. Só a difusão enviada pelo ponto de acesso fica sem ACK. */
    function comAck(p, q) { return q.l2dst !== BROADCAST || disp[p.dev].tipo !== 'ap'; }
    function wifiTx(rd) {
      var p = rd.p, q = p.fifo[0]; if (!q) return wifiProximo(rd);
      var e = p.enlace, rr = radios[p.par.dev], unicast = comAck(p, q), base = { q: q, pEmite: p, pRecebe: p.par };
      if (rtsCts && unicast) {
        var nav = W_SIFS + wifiDur(W_CTS, e.taxa) + W_SIFS + wifiDur(q.tamanho, e.taxa) + W_SIFS + wifiDur(W_ACK, e.taxa);
        base.nav = nav; wifiAr(rd, rr, 'rts', W_RTS, e, base);
      } else wifiAr(rd, rr, 'dados', q.tamanho, e, base);
    }
    function wifiLimparNav(rd, ate) { if (ate > rd.nav) rd.nav = ate; }
    function wifiFimAr(tx) {
      var rd = tx.rd, rr = tx.rr, q = tx.q, e = tx.enlace, ok = !wifiSobreposto(tx, rr) && !(disp[rr.id] && disp[rr.id].desligado);
      if (tx.tipo === 'rts' || tx.tipo === 'cts') Object.keys(radios).forEach(function (id) { var r = radios[id]; if (r !== rr && ouve(r, tx) && !wifiSobreposto(tx, r)) { wifiLimparNav(r, tx.fim + tx.nav); log('wifi-nav', { onde: r.portas[0] ? r.portas[0].chave : id, ate: tx.fim + tx.nav, tipo: tx.tipo }); } });
      if (tx.tipo === 'dados') {
        var unicast = comAck(tx.pEmite, q);
        if (!ok) { p0(rr).st.colisoes++; log('wifi-perdido', { pacote: q.id, fluxo: q.fluxo, onde: tx.pRecebe.chave, motivo: 'colisão no receptor' }); }
        if (!unicast) { if (ok) receber(tx.pRecebe, clonar(q)); return wifiSucesso(rd, tx); }
        if (ok) {
          if (!rr.vistos[q.id]) { rr.vistos[q.id] = 1; receber(tx.pRecebe, clonar(q)); }
          agendar(tx.fim + W_SIFS, function () { wifiAr(rr, rd, 'ack', W_ACK, e, { q: q, pEmite: tx.pRecebe, pRecebe: tx.pEmite, orig: tx }); });
        }
        agendar(tx.fim + W_SIFS + wifiDur(W_ACK, e.taxa) + 2 * W_SLOT, function () { if (!tx.resolvido) { tx.resolvido = true; wifiFalha(rd, 'sem ACK'); } });
      } else if (tx.tipo === 'ack') {
        if (ok && !tx.orig.resolvido) { tx.orig.resolvido = true; log('wifi-ack', { pacote: q.id, fluxo: q.fluxo, onde: tx.pRecebe.chave }); wifiSucesso(tx.orig.rd, tx.orig); }
      } else if (tx.tipo === 'rts') {
        if (ok) agendar(tx.fim + W_SIFS, function () { wifiAr(rr, rd, 'cts', W_CTS, e, { q: q, pEmite: tx.pRecebe, pRecebe: tx.pEmite, orig: tx, nav: tx.nav - W_SIFS - wifiDur(W_CTS, e.taxa) }); });
        else log('wifi-perdido', { pacote: q.id, fluxo: q.fluxo, onde: tx.pRecebe.chave, motivo: 'RTS não chegou limpo' });
        agendar(tx.fim + W_SIFS + wifiDur(W_CTS, e.taxa) + 2 * W_SLOT, function () { if (!tx.ctsOk && !tx.resolvido) { tx.resolvido = true; wifiFalha(rd, 'sem CTS'); } });
      } else if (tx.tipo === 'cts') {
        if (ok) { tx.orig.ctsOk = true; log('wifi-cts', { pacote: q.id, fluxo: q.fluxo, onde: tx.pRecebe.chave }); var o = tx.orig; agendar(tx.fim + W_SIFS, function () { wifiAr(o.rd, o.rr, 'dados', q.tamanho, e, { q: q, pEmite: o.pEmite, pRecebe: o.pRecebe }); }); }
      }
    }
    function p0(r) { return r.portas[0]; }
    function wifiSucesso(rd, tx) {
      var p = rd.p; rd.tok++; rd.posBo = agora + Math.floor(rng() * (W_CWMIN + 1)) * W_SLOT; tirar(p); p.ocupada = false; p.st.enviados++; rd.ocupado = false; wifiProximo(rd);
    }
    function wifiFalha(rd, motivo) {
      var p = rd.p, q = p.fifo[0]; rd.tent++; p.st.colisoes++;
      log('wifi-timeout', { onde: p.chave, pacote: q.id, fluxo: q.fluxo, motivo: motivo, tentativa: rd.tent });
      if (rd.tent > W_TENT) { descartar(q, 'excesso de retransmissões no Wi-Fi', p); rd.tok++; tirar(p); p.ocupada = false; rd.ocupado = false; return wifiProximo(rd); }
      q.retrans = true; rd.cw = Math.min(2 * (rd.cw + 1) - 1, W_CWMAX); rd.bo = Math.floor(rng() * (rd.cw + 1));
      log('recuo', { onde: p.chave, tentativa: rd.tent, espera: rd.bo * W_SLOT, wifi: true, cw: rd.cw });
      wifiEspera(rd);
    }

    /* Hub: CSMA/CD 1-persistente com colisão, jam e recuo exponencial binário. */
    function tentarHub(p) {
      var dom = p.dom, ocupadoAte = 0, colisoes = [];
      dom.txs = dom.txs.filter(function (x) { return x.fim + 2e-3 > agora; });
      dom.txs.forEach(function (x) {
        if (x.p === p) return;
        var pr = dom.prop(x.p, p), chega = x.inicio + pr, fimAqui = x.fim + pr;
        if (agora < chega - 1e-15) colisoes.push(x); else if (agora < fimAqui - 1e-15) ocupadoAte = Math.max(ocupadoAte, fimAqui);
      });
      if (!colisoes.length && ocupadoAte > agora) { log('espera-meio', { onde: p.chave, pacote: p.fifo[0].id, fluxo: p.fifo[0].fluxo, ate: ocupadoAte }); agendar(ocupadoAte, function () { tentarHub(p); }); return; }
      var q = p.fifo[0], dur = q.tamanho * 8 / dom.taxa;
      var tx = { p: p, q: q, inicio: agora, fim: agora + dur, colidiu: false, tok: 0 };
      dom.txs.push(tx);
      log('tx', { pacote: q.id, fluxo: q.fluxo, onde: p.chave, dur: dur, dominio: true }); registrarCaptura(agora, p, 'tx', q);
      var jam = JAM_BITS / dom.taxa;
      colisoes.forEach(function (x) {
        log('colisao', { entre: [p.chave, x.p.chave], jam: jam });
        [[tx, x], [x, tx]].forEach(function (par) {
          var a = par[0], b = par[1];
          a.colidiu = true;
          if (a.fechado) return;
          var detecta = Math.max(agora, b.inicio + dom.prop(b.p, a.p)), fimNovo = Math.min(a.fim, detecta + jam);
          if (fimNovo < a.fim || !a.agendado) { a.fim = fimNovo; a.tok++; agendarFim(a); }
        });
      });
      if (!tx.agendado) agendarFim(tx);
    }
    function agendarFim(tx) {
      var tok = tx.tok, dom = tx.p.dom, p = tx.p; tx.agendado = true;
      agendar(Math.max(tx.fim, agora), function () {
        if (tok !== tx.tok) return;
        tx.fechado = true;
        if (tx.colidiu) {
          p.tentativas++; p.st.colisoes++;
          if (p.tentativas > MAX_TENTATIVAS) {
            tirar(p); p.tentativas = 0; p.ocupada = false; descartar(tx.q, 'excesso de colisões', p);
            if (p.fifo.length) iniciar(p);
            return;
          }
          var k = Math.min(p.tentativas, 10), espera = Math.floor(rng() * Math.pow(2, k)) * SLOT_BITS / dom.taxa;
          log('recuo', { onde: p.chave, tentativa: p.tentativas, espera: espera });
          agendar(agora + espera, function () { tentarHub(p); });
          return;
        }
        tirar(p); p.tentativas = 0; p.ocupada = false; p.st.enviados++;
        dom.membros.forEach(function (m) {
          if (m === p) return;
          agendar(tx.fim + dom.prop(p, m), function () { if (tx.colidiu) return; if (m.enlace && m.enlace.perdaErro > 0 && rng() < m.enlace.perdaErro) return descartar(tx.q, 'erro no cabo', m); receber(m, clonar(tx.q)); });
        });
        if (p.fifo.length) iniciar(p);
      });
    }

    /* ---------- Dispositivos ---------- */
    function receber(p, q) {
      var d = disp[p.dev];
      log('chegada', { pacote: q.id, fluxo: q.fluxo, onde: p.chave });
      if (d.desligado) return descartar(q, 'equipamento desligado', p);
      registrarCaptura(agora, p, 'rx', q);
      if (d.comp === 'switch') return switchRecebe(d, p, q);
      if (d.comp === 'hub') return;
      if (q.l2dst !== p.mac && q.l2dst !== BROADCAST) { log('ignorado', { pacote: q.id, fluxo: q.fluxo, onde: p.chave }); return; }
      if (d.comp === 'roteador' && q.vlan != null) {
        var sp = d.portas.filter(function (x) { return x.fisica === p && x.vlanSub === q.vlan; })[0];
        if (!sp) return descartar(q, 'VLAN ' + q.vlan + ' sem subinterface no roteador', p);
        p = sp; q = clonar(q, { vlan: null, tamanho: q.tamanho - 4 });
      } else if (d.comp === 'host' && q.vlan != null) return descartar(q, 'quadro com etiqueta VLAN chegou a um computador', p);
      if (q.tipo === 'arp') return arpRecebe(d, p, q);
      if (q.tipo === 'dhcp' || q.tipo === 'pppoe') return dhcpRecebe(d, p, q);
      if (q.l2dst === BROADCAST) { log('ignorado', { pacote: q.id, fluxo: q.fluxo, onde: p.chave }); return; }
      if (d.comp === 'roteador') return q.v6 ? roteador6Recebe(d, p, q) : roteadorRecebe(d, p, q);
      hostRecebe(d, q);
    }
    /* ---------- SDN (L28): tabela de fluxos no switch, controlador logico, packet-in / flow-mod / packet-out ---------- */
    var ctlCfg = projeto.sdn || {}, ctlModo = ['caminho', 'aprendizado', 'nenhum'].indexOf(ctlCfg.controlador) >= 0 ? ctlCfg.controlador : 'caminho', ctlLat = +ctlCfg.latencia > 0 ? +ctlCfg.latencia : 0.005, aprendidoSdn = {}, arvoreSdn = null;
    function donoMac(mac) { var r = null; Object.keys(portas).forEach(function (k) { if (!r && portas[k].mac === mac && disp[portas[k].dev].comp !== 'switch' && disp[portas[k].dev].comp !== 'hub') r = portas[k].dev; }); return r; }
    function protoDe(q) { return q.proto === 'tcp' ? 'tcp' : (q.tipo === 'ping' || q.tipo === 'pong' || q.tipo === 'ttl-exc') ? 'icmp' : (q.proto === 'udp' || q.tipo === 'dados') ? 'udp' : 'outro'; }
    function sdnCasa(r, q, p) {
      var c = r.match || {}; if (c.destino && q.destino !== c.destino) return false; if (c.origem && q.origem !== c.origem) return false; if (c.macDst && q.l2dst !== c.macDst) return false;
      if (c.proto && protoDe(q) !== c.proto) return false; if (c.entrada && c.entrada !== p.pid) return false; return true;
    }
    function sdnArvore() {
      if (arvoreSdn) return arvoreSdn; arvoreSdn = {}; var sws = Object.keys(disp).filter(function (i) { return disp[i].sdn; }).sort(), vis = {};
      sws.forEach(function (raiz) { if (vis[raiz]) return; vis[raiz] = 1; var fila = [raiz]; while (fila.length) { var u = fila.shift(); disp[u].portas.forEach(function (p) { if (!p.enlace || !p.par || !disp[p.par.dev].sdn || vis[p.par.dev]) return; vis[p.par.dev] = 1; arvoreSdn[p.enlace.id] = 1; fila.push(p.par.dev); }); } });
      return arvoreSdn;
    }
    function sdnInundar(sw, p, q) {
      var t = sdnArvore(); sw.portas.forEach(function (o) { if (o === p || !o.enlace) return; if (o.par && disp[o.par.dev].sdn && !t[o.enlace.id]) return; enfileirar(o, clonar(q)); });
    }
    function sdnAplicar(sw, p, q, acao, porta) {
      if (acao === 'descartar') return descartar(q, 'regra de descarte (SDN)', p);
      if (acao === 'inundar') return sdnInundar(sw, p, q);
      var o = portas[sw.id + '/' + porta]; if (!o || !o.enlace) return descartar(q, 'a regra aponta para uma porta sem cabo', p);
      if (o === p) return descartar(q, 'a regra devolve o quadro pela porta de entrada', p);
      enfileirar(o, clonar(q));
    }
    function sdnInstalar(sw, match, porta) {
      var ex = sw.sdn.fluxos.filter(function (f) { return JSON.stringify(f.match) === JSON.stringify(match); })[0];
      if (ex) { ex.porta = porta; return; }
      sw.sdn.fluxos.push({ fonte: 'controlador', prioridade: 10, match: match, acao: 'encaminhar', porta: porta, pacotes: 0, bytes: 0 });
      log('flow-mod', { onde: sw.id, destino: match.destino || null, mac: match.macDst || null, porta: porta });
    }
    function caminhoSdn(deId, paraId) {
      var ant = {}, fila = [deId]; ant[deId] = null;
      while (fila.length) {
        var u = fila.shift(); if (u === paraId) break;
        if (u !== deId && disp[u].comp !== 'switch' && disp[u].comp !== 'hub') continue;
        disp[u].portas.forEach(function (p) { if (!p.enlace || p.enlace.caido || !p.par || ant[p.par.dev] !== undefined) return; if (disp[p.par.dev].desligado) return; ant[p.par.dev] = { de: u, porta: p.pid }; fila.push(p.par.dev); });
      }
      if (ant[paraId] === undefined) return null; var seq = [], cur = paraId; while (ant[cur]) { seq.unshift({ dev: ant[cur].de, porta: ant[cur].porta }); cur = ant[cur].de; } return seq;
    }
    function sdnControlador(sw, p, q) {
      if (disp[sw.id].desligado) return;
      if (ctlModo === 'aprendizado') {
        aprendidoSdn[sw.id + '|' + q.l2src] = p.pid; var dst = aprendidoSdn[sw.id + '|' + q.l2dst];
        if (dst && dst !== p.pid) { sdnInstalar(sw, { macDst: q.l2dst }, dst); log('packet-out', { pacote: q.id, fluxo: q.fluxo, onde: sw.id, porta: dst }); return sdnAplicar(sw, p, q, 'encaminhar', dst); }
        log('packet-out', { pacote: q.id, fluxo: q.fluxo, onde: sw.id, porta: null }); return sdnInundar(sw, p, q);
      }
      var dono = donoMac(q.l2dst), seq = dono ? caminhoSdn(sw.id, dono) : null;
      if (!seq || !seq.length) return descartar(q, 'o controlador não achou caminho até o destino', p);
      seq.forEach(function (h) { if (disp[h.dev].sdn) sdnInstalar(disp[h.dev], q.destino ? { destino: q.destino } : { macDst: q.l2dst }, h.porta); });
      log('packet-out', { pacote: q.id, fluxo: q.fluxo, onde: sw.id, porta: seq[0].porta }); sdnAplicar(sw, p, q, 'encaminhar', seq[0].porta);
    }
    function sdnRecebe(sw, p, q) {
      if (q.l2dst === BROADCAST) return sdnInundar(sw, p, q);
      var tudo = sw.sdn.regras.concat(sw.sdn.fluxos).filter(function (r) { return sdnCasa(r, q, p); }).sort(function (a, b) { return b.prioridade - a.prioridade || (a.fonte === 'manual' ? -1 : 1); }), r = tudo[0];
      if (r && r.acao !== 'controlador') { r.pacotes++; r.bytes += q.tamanho; log('sdn-acerto', { pacote: q.id, fluxo: q.fluxo, onde: sw.id, porta: r.porta, manual: r.fonte === 'manual' }); return sdnAplicar(sw, p, q, r.acao, r.porta); }
      if (ctlModo === 'nenhum') return descartar(q, 'sem regra na tabela e sem controlador (SDN)', p);
      log('packet-in', { pacote: q.id, fluxo: q.fluxo, onde: sw.id });
      agendar(agora + ctlLat, function () { sdnControlador(sw, p, q); });
    }
    function switchRecebe(sw, p, q) {
      if (sw.sdn) return sdnRecebe(sw, p, q);
      var vi = vinfo(p), vid = 1, base = q;
      if (sw.vlanAtivo) {
        if (vi.modo === 'access') { if (q.vlan != null) return descartar(q, 'quadro com etiqueta em porta de acesso', p); vid = vi.id; }
        else { vid = q.vlan != null ? q.vlan : vi.nativa; if (!permitida(vi, vid)) return descartar(q, 'VLAN ' + vid + ' não é permitida neste tronco', p); }
        if (q.vlan != null) base = clonar(q, { vlan: null, tamanho: q.tamanho - 4 });
      }
      var ka = sw.vlanAtivo ? base.l2src + '@' + vid : base.l2src, kb = sw.vlanAtivo ? base.l2dst + '@' + vid : base.l2dst;
      if (sw.tabela[ka] !== p.pid) { sw.tabela[ka] = p.pid; log('aprendeu', { onde: sw.id, mac: base.l2src, porta: p.pid, vlan: sw.vlanAtivo ? vid : null }); }
      function emitir(o) {
        if (!o.enlace || o === p) return;
        if (!sw.vlanAtivo) return enfileirar(o, clonar(base));
        var oi = vinfo(o);
        if (oi.modo === 'access') { if (oi.id === vid) enfileirar(o, clonar(base)); return; }
        if (!permitida(oi, vid)) return;
        if (vid === oi.nativa) enfileirar(o, clonar(base)); else enfileirar(o, clonar(base, { vlan: vid, tamanho: base.tamanho + 4 }));
      }
      var saida = sw.tabela[kb];
      if (saida !== undefined) {
        if (saida === p.pid) { log('filtrado', { pacote: q.id, fluxo: q.fluxo, onde: sw.id }); return; }
        log('encaminhou', { pacote: q.id, fluxo: q.fluxo, onde: sw.id, porta: saida, mac: base.l2dst, vlan: sw.vlanAtivo ? vid : null });
        emitir(portas[sw.id + '/' + saida]);
      } else { log('inundou', { pacote: q.id, fluxo: q.fluxo, onde: sw.id, mac: base.l2dst, entrada: p.pid, vlan: sw.vlanAtivo ? vid : null }); sw.portas.forEach(emitir); }
    }
    function roteadorRecebe(r, p, q) {
      if (ipModo) {
        if (q.ttl - 1 <= 0) {
          if (q.trace && q.tipo === 'ping') {
            var rq = { id: ++idPacote, fluxo: q.fluxo, seq: q.seq, tipo: 'ttl-exc', trace: q.trace, tamanho: 100, origem: r.id, destino: q.origem, ipSrc: p.ip, ipDst: q.ipSrc, l2src: null, l2dst: null, ttl: 64, tCriacao: agora, t0: q.t0, proto: null, carga: 100 }, rr = p.ip ? buscarRota(r, rq.ipDst) : null;
            log('ttl-expirou', { pacote: q.id, fluxo: q.fluxo, onde: r.id, salto: q.trace });
            if (!rr) return descartar(q, 'sem rota', p);
            return resolverEEnviar(r, rr.porta, rr.proximo, rq);
          }
          return descartar(q, 'TTL expirado', p);
        }
        var viaVpn = false;
        if (q.encap && r.portas.some(function (x) { return x.ip === q.ipDst; })) {
          if (!r.vpn || r.vpn.par !== q.ipSrc) return descartar(q, 'VPN: este roteador não tem túnel com ' + q.ipSrc, p);
          log('vpn-abre', { pacote: q.id, fluxo: q.fluxo, onde: r.id, de: q.ipSrc });
          q = clonar(q, { encap: false, ipSrc: q.interno.ipSrc, ipDst: q.interno.ipDst, portaSrc: q.interno.portaSrc, portaDst: q.interno.portaDst, tamanho: q.tamanho - VPN_CAB, cifrado: false, interno: null }); viaVpn = true;
        } else if (r.vpn && !q.encap && ipPrivado(q.ipSrc) && r.vpn.redes.some(function (x) { return IPN.mesmaRede(x.rede, x.prefixo, q.ipDst); })) {
          var saida = r.portas.filter(function (x) { return x.ip && x.enlace && !IPN.mesmaRede(x.ip, x.prefixo, q.ipDst) && !ipPrivado(x.ip); })[0] || (r.natCfg ? r.portas.filter(function (x) { return x.pid === r.natCfg.fora && x.ip; })[0] : null);
          if (!saida) return descartar(q, 'VPN: o roteador não tem endereço público para abrir o túnel', p);
          var rp = buscarRota(r, r.vpn.par); if (!rp) return descartar(q, 'VPN: sem rota até o outro lado do túnel', p);
          log('vpn-fecha', { pacote: q.id, fluxo: q.fluxo, onde: r.id, para: r.vpn.par });
          return resolverEEnviar(r, rp.porta, rp.proximo, clonar(q, { ttl: q.ttl - 1, encap: true, cifrado: true, interno: { ipSrc: q.ipSrc, ipDst: q.ipDst, portaSrc: q.portaSrc, portaDst: q.portaDst }, ipSrc: saida.ip, ipDst: r.vpn.par, tamanho: q.tamanho + VPN_CAB }));
        }
        var fora = r.natCfg ? r.portas.filter(function (x) { return x.pid === r.natCfg.fora && x.ip; })[0] : null, novo = { ttl: q.ttl - 1 };
        if (fora && p === fora && q.ipDst === fora.ip) {
          var ent = r.natTab.filter(function (e) { return e.fluxo === q.fluxo && e.portaExt === q.portaDst; })[0];
          if (!ent) {
            var rg = r.redir.filter(function (x) { return +x.portaExterna === q.portaDst; })[0];
            if (rg) { ent = { fluxo: q.fluxo, proto: q.proto === 'tcp' ? 'TCP' : (q.tipo === 'ping' || q.tipo === 'pong') ? 'ICMP' : 'UDP', tipo: 'redir', ipInt: rg.ipInterno, portaInt: +rg.portaInterna || q.portaDst, ipExt: fora.ip, portaExt: q.portaDst, ipDst: q.ipSrc, portaDst: q.portaSrc, desde: agora, pacotes: 0 }; r.natTab.push(ent); (natPorFluxo[q.fluxo] = natPorFluxo[q.fluxo] || []).push(ent); log('nat-nova', { fluxo: q.fluxo, onde: r.id, de: ent.ipExt + ':' + ent.portaExt, para: ent.ipInt + ':' + ent.portaInt }); }
          }
          if (!ent) return descartar(q, 'NAT sem tradução', p);
          ent.pacotes++; novo.ipDst = ent.ipInt; novo.portaDst = ent.portaInt; novo.natTraduzido = true;
          log('nat-volta', { pacote: q.id, fluxo: q.fluxo, onde: r.id, de: ent.ipExt + ':' + ent.portaExt, para: ent.ipInt + ':' + ent.portaInt });
          var rv = buscarRota(r, ent.ipInt); if (!rv) return descartar(q, 'sem rota', p);
          return resolverEEnviar(r, rv.porta, rv.proximo, clonar(q, novo));
        }
        if (fora && p === fora && !viaVpn && q.ipDst !== fora.ip && ipPrivado(q.ipDst)) return descartar(q, 'IP privado não é roteado na Internet', p);
        if (r.portas.some(function (x) { return x.ip === q.ipDst; })) return descartar(q, 'destino é o próprio roteador', p);
        var rota = buscarRota(r, q.ipDst); if (!rota) return descartar(q, 'sem rota', p);
        if (fora && rota.porta === fora && p !== fora && !q.encap) {
          var e2 = r.natTab.filter(function (e) { return e.fluxo === q.fluxo && e.ipInt === q.ipSrc && e.portaInt === q.portaSrc; })[0];
          if (!e2) { e2 = { fluxo: q.fluxo, proto: q.proto === 'tcp' ? 'TCP' : (q.tipo === 'ping' || q.tipo === 'pong') ? 'ICMP' : 'UDP', ipInt: q.ipSrc, portaInt: q.portaSrc, ipExt: fora.ip, portaExt: 1024 + r.natTab.length, ipDst: q.ipDst, portaDst: q.portaDst, desde: agora, pacotes: 0 }; r.natTab.push(e2); (natPorFluxo[q.fluxo] = natPorFluxo[q.fluxo] || []).push(e2); log('nat-nova', { fluxo: q.fluxo, onde: r.id, de: e2.ipInt + ':' + e2.portaInt, para: e2.ipExt + ':' + e2.portaExt }); }
          e2.pacotes++; novo.ipSrc = e2.ipExt; novo.portaSrc = e2.portaExt; novo.natTraduzido = true;
        }
        return resolverEEnviar(r, rota.porta, rota.proximo, clonar(q, novo));
      }
      var rt = rotas[q.destino]; var info = rt && rt.routers[r.id];
      if (q.ttl - 1 <= 0) return descartar(q, 'TTL expirado', p);
      if (!info) return descartar(q, 'sem rota', p);
      enfileirar(info.saida, clonar(q, { ttl: q.ttl - 1, l2src: info.saida.mac, l2dst: info.l2dst }));
    }
    function hostRecebe(h, q) {
      if (q.destino !== h.id) return descartar(q, 'destino errado', null);
      var f = fluxo(q.fluxo);
      if (q.proto === 'tcp') { if (q.flag) tcpControle(h, q, f); else if (q.tipo === 'ack') tcpAck(q, f); else tcpDados(h, q, f); return; }
      if (q.tipo === 'ttl-exc') { f.trace = f.trace || {}; if (!f.trace[q.trace]) f.trace[q.trace] = { ip: q.ipSrc, dev: disp[q.origem] ? disp[q.origem].nome : '?', rtt: agora - q.t0, fim: false }; entregue(q, f); log('trace-salto', { fluxo: q.fluxo, salto: q.trace, ip: q.ipSrc, de: q.origem }); return; }
      if (q.tipo === 'pong') { var rtt = agora - q.t0; f.rtts.push(rtt); if (q.trace) { f.trace = f.trace || {}; f.trace[q.trace] = { ip: q.ipSrc, dev: disp[q.origem] ? disp[q.origem].nome : '?', rtt: rtt, fim: true }; log('trace-fim', { fluxo: q.fluxo, salto: q.trace, ip: q.ipSrc }); } log('pong', { fluxo: q.fluxo, rtt: rtt }); return; }
      entregue(q, f);
      if (q.tipo === 'ping') enviar(h.id, q.origem, { fluxo: q.fluxo, tipo: 'pong', tamanho: TAM_PING, t0: q.t0, seq: q.seq, semContar: true, trace: q.trace });
    }
    function entregue(q, f) {
      f.entregues++; f.bytesEntregues += q.tamanho; f.ultimaEntrega = agora;
      var at = agora - q.tCriacao; f.atrasoSoma += at; if (at < f.atrasoMin) f.atrasoMin = at; if (at > f.atrasoMax) f.atrasoMax = at;
      log('entregue', { pacote: q.id, fluxo: q.fluxo, atraso: at }); ponto(f.serieEntrega, agora, f.bytesEntregues);
    }

    /* Envia um pacote do host `de` para o host `para` (decide o próximo salto pelo modo automático). */
    function usaV6(de, para, base) {
      if (!v6Modo || !disp[de] || !disp[para]) return false;
      var a = disp[de].portas.filter(function (x) { return x.enlace && x.ip6; })[0], b = disp[para].portas.filter(function (x) { return x.enlace && x.ip6; })[0];
      if (!a || !b) return false;
      return !!fluxoV6[base.fluxo] || !ipModo;
    }
    function enviarV6(de, para, base) {
      var h = disp[de], f = fluxo(base.fluxo), hp = h.portas.filter(function (x) { return x.enlace && x.ip6; })[0], dp = disp[para].portas.filter(function (x) { return x.enlace && x.ip6; })[0];
      var q = { id: ++idPacote, fluxo: base.fluxo, seq: base.seq || 0, tipo: base.tipo, v6: true, tamanho: base.tamanho + 20, origem: de, destino: para, l2src: null, l2dst: null, ttl: 64, tCriacao: agora, t0: base.t0 !== undefined ? base.t0 : agora, proto: base.proto || null, carga: base.carga || base.tamanho, retrans: !!base.retrans, flag: base.flag, jan: base.jan, sack: base.sack, sonda: base.sonda, ipSrc: hp.ip6, ipDst: dp.ip6 };
      if (!base.semContar) { f.enviados++; if (f.primeiroEnvio === null) f.primeiroEnvio = agora; }
      var mesma = hp.rede6 === dp.rede6, prox = mesma ? dp.ip6 : hp.gw6;
      if (!prox) return descartar(q, 'sem gateway', hp);
      log('envio', { pacote: q.id, fluxo: q.fluxo, de: de, para: para, tipo: q.tipo });
      resolverEEnviar(h, hp, prox, q);
    }
    function roteador6Recebe(r, p, q) {
      if (q.ttl - 1 <= 0) return descartar(q, 'limite de saltos expirado', p);
      if (r.portas.some(function (x) { return x.ip6 === q.ipDst; })) return descartar(q, 'destino é o próprio roteador', p);
      var dn = BC.ip6.paraNum(q.ipDst), melhor = null;
      (r.rotas6 || []).forEach(function (x) { var rn = BC.ip6.paraNum(x.rede); if (rn !== null && BC.ip6.rede(dn, x.prefixo) === rn && (!melhor || x.prefixo > melhor.prefixo)) melhor = x; });
      if (!melhor) return descartar(q, 'sem rota', p);
      resolverEEnviar(r, melhor.porta, melhor.via || q.ipDst, clonar(q, { ttl: q.ttl - 1 }));
    }
    function enviar(de, para, base) {
      if (usaV6(de, para, base)) return enviarV6(de, para, base);
      if (ipModo) return enviarIP(de, para, base);
      var h = disp[de], rt = rotas[para], f = fluxo(base.fluxo);
      var q = { id: ++idPacote, fluxo: base.fluxo, seq: base.seq || 0, tipo: base.tipo, tamanho: base.tamanho, origem: de, destino: para, l2src: null, l2dst: null, ttl: 64, tCriacao: agora, t0: base.t0 !== undefined ? base.t0 : agora, proto: base.proto || null, carga: base.carga || base.tamanho, retrans: !!base.retrans, flag: base.flag, jan: base.jan, sack: base.sack, sonda: base.sonda };
      if (!base.semContar) { f.enviados++; if (f.primeiroEnvio === null) f.primeiroEnvio = agora; }
      var saida = h.portas.filter(function (p) { return p.enlace && seg[p.chave]; })[0];
      if (!saida || !rt) return descartar(q, saida ? 'sem rota' : 'porta sem cabo', saida || null);
      var s = seg[saida.chave], l2dst = null;
      if (s === rt.segDest) l2dst = rt.macDest;
      else {
        var melhor = null;
        Object.keys(rt.routers).forEach(function (rid) {
          var info = rt.routers[rid], pr = disp[rid].portas.filter(function (p) { return seg[p.chave] === s; })[0];
          if (pr && (!melhor || info.d < melhor.d)) melhor = { d: info.d, mac: pr.mac };
        });
        if (melhor) l2dst = melhor.mac;
      }
      if (!l2dst) return descartar(q, 'sem rota', saida);
      q.l2src = saida.mac; q.l2dst = l2dst;
      log('envio', { pacote: q.id, fluxo: q.fluxo, de: de, para: para, tipo: q.tipo });
      enfileirar(saida, q);
    }

    function portaSaida(id) { return disp[id].portas.filter(function (p) { return p.enlace && seg[p.chave]; })[0] || null; }

    /* ---------- TCP simplificado: partida lenta, prevenção de congestionamento, 3 ACKs duplicados, RTO com Karn ---------- */
    var tcps = {}, tcpr = {};
    function armar(s) {
      s.tok++; var tok = s.tok; s.timerAtivo = true;
      agendar(agora + s.rto, function () { if (tok !== s.tok || s.fim !== null) return; tcpTimeout(s); });
    }
    function enviarSegmento(s, seq) {
      var carga = Math.min(MSS, s.tamanho - (seq - 1) * MSS), retrans = seq <= s.max, f = fluxo(s.id);
      if (retrans) { f.retransmissoes++; s.retrans[seq] = true; log('retransmissao', { fluxo: s.id, seq: seq }); } else s.max = seq;
      s.envio[seq] = agora;
      enviar(s.de, s.para, { fluxo: s.id, tipo: 'dados', proto: 'tcp', seq: seq, tamanho: carga + CAB_TCP, carga: carga, semContar: retrans, retrans: retrans });
      if (!s.timerAtivo) armar(s);
    }
    function tcpEnviar(s) {
      if (s.fim !== null) return;
      var porta = portaSaida(s.de);
      if (s.estado !== 'dados') return;
      while (s.prox <= s.total && s.prox - s.base < Math.min(Math.floor(s.cwnd), s.janela, s.rwndAnun)) {
        if (porta && porta.fifo.length >= porta.fila) {
          if (!s.esperando) { s.esperando = true; porta.espera.push(function () { s.esperando = false; tcpEnviar(s); }); }
          return;
        }
        if (s.sackOn && s.sacado[s.prox]) { s.prox++; continue; }
        enviarSegmento(s, s.prox); s.prox++;
      }
      if (s.rwndAnun <= 0 && s.prox <= s.total && s.base === s.prox) sondar(s);
    }
    function tcpTimeout(s) {
      var f = fluxo(s.id);
      perda(s, true); s.dup = 0; s.prox = s.base; s.rtxSack = {}; s.rto = Math.min(s.rto * 2, 60); f.timeouts++;
      ponto(f.serieCwnd, agora, s.cwnd); ponto(f.serieSsthresh, agora, Math.min(s.ssthresh, 1e6)); log('timeout', { fluxo: s.id, base: s.base });
      armar(s); tcpEnviar(s);
    }
    function tcpAck(q, f) {
      var s = tcps[q.fluxo]; if (!s || s.fim !== null) return;
      var ack = q.seq; atualizarJanela(s, q, f); if (s.sackOn) sackAnotar(s, q);
      if (ack > s.base) {
        var amostra = ack - 1;
        if (!s.retrans[amostra] && s.envio[amostra] !== undefined) {
          var rtt = agora - s.envio[amostra];
          if (s.srtt === null) { s.srtt = rtt; s.rttvar = rtt / 2; } else { s.rttvar = 0.75 * s.rttvar + 0.25 * Math.abs(s.srtt - rtt); s.srtt = 0.875 * s.srtt + 0.125 * rtt; }
          s.rto = Math.max(s.rtoMin, s.srtt + 4 * s.rttvar);
        }
        for (var i = s.base; i < ack; i++) { delete s.envio[i]; delete s.retrans[i]; delete s.sacado[i]; delete s.rtxSack[i]; crescer(s); }
        s.base = ack; s.dup = 0; if (s.prox < s.base) s.prox = s.base;
        ponto(f.serieCwnd, agora, s.cwnd); if (s.ssthresh < 1e6) ponto(f.serieSsthresh, agora, s.ssthresh);
        if (s.base > s.total) { s.fim = agora; f.concluidoEm = agora; s.tok++; log('arquivo-concluido', { fluxo: s.id }); if (s.fechar) tcpFechar(s); return; }
        armar(s); tcpEnviar(s);
      } else if (ack === s.base) {
        s.dup++;
        if (s.dup === 3) {
          perda(s, false); ponto(f.serieCwnd, agora, s.cwnd); ponto(f.serieSsthresh, agora, Math.min(s.ssthresh, 1e6));
          log('retransmissao-rapida', { fluxo: s.id, seq: s.base });
          if (s.sackOn) sackRecuperar(s, f); else enviarSegmento(s, s.base);
          armar(s);
        } else if (s.dup > 3 && s.sackOn) sackRecuperar(s, f);
      }
    }
    /* SACK: o ACK informa blocos já recebidos acima do buraco; o emissor reenvia só os buracos. */
    function sackAnotar(s, q) {
      (q.sack || []).forEach(function (b) { for (var i = b[0]; i <= b[1]; i++) if (i > s.base) { s.sacado[i] = true; if (i > s.maxSack) s.maxSack = i; } });
    }
    function sackRecuperar(s, f) {
      var n = 0;
      for (var i = s.base; i < s.maxSack; i++) if (!s.sacado[i] && !s.rtxSack[i]) { s.rtxSack[i] = true; enviarSegmento(s, i); n++; }
      if (n) log('sack-recupera', { fluxo: s.id, buracos: n, base: s.base });
    }
    function tcpDados(h, q, f) {
      var r = tcpr[q.fluxo]; if (!r) return;
      if (q.sonda) return tcpResponder(h, q, r);
      if (r.rwnd > 0 && q.seq >= r.exp + r.rwnd) { log('janela-cheia', { fluxo: q.fluxo, seq: q.seq }); return tcpResponder(h, q, r); }
      if (q.seq >= r.exp && !r.buf[q.seq]) {
        f.entregues++; f.bytesEntregues += q.carga; f.ultimaEntrega = agora;
        var at = agora - q.tCriacao; f.atrasoSoma += at; if (at < f.atrasoMin) f.atrasoMin = at; if (at > f.atrasoMax) f.atrasoMax = at;
        ponto(f.serieEntrega, agora, f.bytesEntregues);
        if (q.seq === r.exp) { var antes = r.exp; r.exp++; while (r.buf[r.exp]) { delete r.buf[r.exp]; r.exp++; } r.nao += r.exp - antes; lerTcp(h, q.fluxo, r); } else r.buf[q.seq] = 1;
      }
      tcpResponder(h, q, r);
    }
    function janelaRx(r) { if (!(r.rwnd > 0)) return 1e6; return Math.max(0, r.rwnd - r.nao - Object.keys(r.buf).length); }
    function tcpResponder(h, q, r) {
      var j = janelaRx(r); r.anunciada = j; if (r.rwnd > 0) ponto(fluxo(q.fluxo).serieRwnd, agora, j);
      var ack = { fluxo: q.fluxo, tipo: 'ack', proto: 'tcp', seq: r.exp, tamanho: TAM_ACK, semContar: true, jan: j };
      if (r.sack) { var blocos = sackBlocos(r); if (blocos.length) { ack.sack = blocos; ack.tamanho += 2 + 8 * blocos.length; } }
      enviar(h.id, q.origem, ack);
    }
    function sackBlocos(r) {
      var ks = Object.keys(r.buf).map(Number).sort(function (a, b) { return a - b; }), bl = [];
      ks.forEach(function (k) { var u = bl[bl.length - 1]; if (u && k === u[1] + 1) u[1] = k; else bl.push([k, k]); });
      return bl.slice(-3);
    }
    /* A aplicação do receptor lê o buffer no seu ritmo (segmentos por segundo). Sem limite de leitura, lê na hora. */
    function lerTcp(h, id, r) {
      if (!(r.leitura > 0)) { r.nao = 0; return; }
      if (r.lendo || r.nao <= 0) return; r.lendo = true;
      agendar(agora + 1 / r.leitura, function () {
        r.lendo = false;
        if (r.nao > 0) {
          r.nao--; var j = janelaRx(r), s = tcps[id]; ponto(fluxo(id).serieRwnd, agora, j);
          if (s && s.fim === null && (r.anunciada === 0 || j - r.anunciada >= Math.ceil(r.rwnd / 2))) { r.anunciada = j; enviar(h.id, s.de, { fluxo: id, tipo: 'ack', proto: 'tcp', seq: r.exp, tamanho: TAM_ACK, semContar: true, jan: j }); }
        }
        lerTcp(h, id, r);
      });
    }
    function atualizarJanela(s, q, f) {
      if (q.jan === undefined || q.jan === null) return; var antes = s.rwndAnun; s.rwndAnun = q.jan;
      if (q.jan !== antes) { if (q.jan < 1e6) ponto(f.serieRwnd, agora, q.jan); if (q.jan === 0) log('janela-zero', { fluxo: s.id }); else if (antes === 0) { log('janela-abriu', { fluxo: s.id, janela: q.jan }); s.sondando = false; tcpEnviar(s); } }
    }
    function sondar(s) {
      if (s.sondando) return; s.sondando = true;
      agendar(agora + Math.max(s.rto, 0.05), function () { s.sondando = false; if (s.fim !== null || s.rwndAnun > 0) return; log('sonda-janela', { fluxo: s.id }); enviar(s.de, s.para, { fluxo: s.id, tipo: 'dados', proto: 'tcp', seq: s.base, tamanho: CAB_TCP, carga: 0, semContar: true, sonda: true }); sondar(s); });
    }
    /* Controle de congestionamento: Reno (AIMD) ou CUBIC simplificado. */
    function crescer(s) {
      if (s.cwnd < s.ssthresh) { s.cwnd += 1; return; }
      if (s.alg !== 'cubic') { s.cwnd += 1 / s.cwnd; return; }
      if (s.epoca === null) { s.epoca = agora; s.wmax = s.wmax || s.cwnd; s.K = Math.cbrt(Math.max(0, s.wmax - s.cwnd) / 0.4); }
      var t = agora - s.epoca + (s.srtt || 0), alvo = 0.4 * Math.pow(t - s.K, 3) + s.wmax;
      s.cwnd += alvo > s.cwnd ? Math.min((alvo - s.cwnd) / s.cwnd, 1) : 0.01 / s.cwnd;
    }
    function perda(s, timeout) {
      if (s.alg === 'cubic') { s.wmax = s.cwnd; s.ssthresh = Math.max(2, s.cwnd * 0.7); s.epoca = null; }
      else s.ssthresh = Math.max(2, s.cwnd / 2);
      s.cwnd = timeout ? 1 : s.ssthresh;
    }
    /* Vida da conexão: SYN, SYN-ACK, ACK (3 vias) e FIN, ACK, FIN, ACK (4 vias). */
    function fase(s, nome, de, para) { var f = fluxo(s.id); (f.conexao = f.conexao || []).push({ t: agora, fase: nome, de: de, para: para }); log('tcp-fase', { fluxo: s.id, fase: nome, de: de, para: para }); }
    function tcpAbrir(s) { s.estado = 'syn'; s.tentativas = 0; enviarSyn(s); }
    function enviarSyn(s) {
      if (s.estado !== 'syn') return; s.tentativas++;
      if (s.tentativas > 6) { s.estado = 'falhou'; log('tcp-falhou', { fluxo: s.id }); return; }
      s.tSyn = agora; fase(s, 'SYN', s.de, s.para); enviar(s.de, s.para, { fluxo: s.id, tipo: 'ack', proto: 'tcp', flag: 'syn', seq: 1, tamanho: TAM_ACK, semContar: s.tentativas > 1 });
      var n = s.tentativas; agendar(agora + s.rto * Math.pow(2, n - 1), function () { if (s.estado === 'syn' && s.tentativas === n) enviarSyn(s); });
    }
    function tcpFechar(s) {
      s.estado = 'fin'; fase(s, 'FIN', s.de, s.para); enviar(s.de, s.para, { fluxo: s.id, tipo: 'ack', proto: 'tcp', flag: 'fin', seq: s.total + 1, tamanho: TAM_ACK, semContar: true });
    }
    function tcpControle(h, q, f) {
      var s = tcps[q.fluxo]; if (!s) return;
      if (q.flag === 'syn') { fase(s, 'SYN-ACK', s.para, s.de); enviar(h.id, q.origem, { fluxo: q.fluxo, tipo: 'ack', proto: 'tcp', flag: 'synack', seq: 1, tamanho: TAM_ACK, semContar: true, resp: true, jan: janelaRx(tcpr[q.fluxo]) }); }
      else if (q.flag === 'synack') {
        if (s.estado !== 'syn') return; s.estado = 'dados'; var rtt = agora - s.tSyn;
        if (s.tentativas === 1) { s.srtt = rtt; s.rttvar = rtt / 2; s.rto = Math.max(s.rtoMin, s.srtt + 4 * s.rttvar); }
        f.rttConexao = rtt; fase(s, 'ACK', s.de, s.para); enviar(s.de, s.para, { fluxo: q.fluxo, tipo: 'ack', proto: 'tcp', flag: 'ackhs', seq: 1, tamanho: TAM_ACK, semContar: true });
        if (q.jan !== undefined) s.rwndAnun = q.jan; f.estabelecidaEm = agora; log('tcp-estabelecida', { fluxo: s.id, rtt: rtt }); tcpEnviar(s);
      }
      else if (q.flag === 'fin') {
        fase(s, 'ACK do FIN', s.para, s.de); enviar(h.id, q.origem, { fluxo: q.fluxo, tipo: 'ack', proto: 'tcp', flag: 'finack', seq: s.total + 1, tamanho: TAM_ACK, semContar: true, resp: true });
        fase(s, 'FIN do receptor', s.para, s.de); enviar(h.id, q.origem, { fluxo: q.fluxo, tipo: 'ack', proto: 'tcp', flag: 'fin2', seq: s.total + 1, tamanho: TAM_ACK, semContar: true, resp: true });
      }
      else if (q.flag === 'fin2') { fase(s, 'ACK final', s.de, s.para); enviar(s.de, s.para, { fluxo: q.fluxo, tipo: 'ack', proto: 'tcp', flag: 'ackfim', seq: s.total + 1, tamanho: TAM_ACK, semContar: true }); s.estado = 'fechada'; f.fechadaEm = agora; log('tcp-fechada', { fluxo: s.id }); }
    }
    function iniciarArquivo(e, id) {
      var f = fluxo(id), total = Math.max(1, Math.ceil(e.tamanho / MSS));
      var s = tcps[id] = { id: id, de: e.de, para: e.para, tamanho: e.tamanho, total: total, base: 1, prox: 1, max: 0, cwnd: e.cwndInicial || 10, ssthresh: 1e9, dup: 0,
        srtt: null, rttvar: 0, rto: e.rtoInicial || 0.2, rtoMin: e.rtoMin || 0.01, tok: 0, timerAtivo: false, envio: {}, retrans: {}, janela: e.janela || 1000, fim: null, esperando: false, sackOn: !!e.sack, sacado: {}, rtxSack: {}, maxSack: 0, alg: e.algoritmo === 'cubic' ? 'cubic' : 'reno', epoca: null, wmax: 0, K: 0, rwndAnun: e.rwnd > 0 ? e.rwnd : 1e6, fechar: !!e.fechamento, estado: e.handshake ? 'syn' : 'dados', sondando: false };
      tcpr[id] = { sack: !!e.sack, exp: 1, buf: {}, rwnd: e.rwnd > 0 ? e.rwnd : 0, leitura: e.leitura > 0 ? e.leitura : 0, nao: 0, lendo: false, ultJan: null };
      f.tcp = true; f.tamanhoArquivo = e.tamanho; f.segmentos = total; /* enviados conta segmentos novos; retransmissões à parte */
      f.primeiroEnvio = agora; ponto(f.serieCwnd, agora, s.cwnd);
      log('arquivo-inicio', { fluxo: id, bytes: e.tamanho, segmentos: total });
      if (e.handshake) tcpAbrir(s); else tcpEnviar(s);
    }

    Object.keys(disp).forEach(function (id) { var h = disp[id], wp = h.comp === 'roteador' ? h.portas.filter(function (x) { return x.pid === h.wanPorta; })[0] : null; if (h.comp === 'roteador') h.dhcpCli = !!h.wanModo && !!wp && !wp.ip; if (h.dhcpCli && ipModo && (h.comp === 'roteador' || !portaIP(h))) agendar(0, function () { iniciarDhcp(h); }); else h.dhcpCli = false; });
    projeto.dispositivos.forEach(function (d, i) { ordemDisp[d.id] = i; });
    (projeto.falhas || []).forEach(function (f) {
      agendar(+f.t || 0, function () {
        var cai = f.estado === 'cai';
        if (f.alvo === 'cabo') { var e = enlaces.filter(function (x) { return x.id === f.id; })[0]; if (!e) return; e.caido = cai; log(cai ? 'cabo-caiu' : 'cabo-voltou', { onde: e.a.chave, cabo: f.id }); if (refazerRotas) agendar(agora + 0.5, function () { refazerRotas(); log('rotas-reconverge', {}); if (bgpReinstalar) log('bgp-reconverge', {}); }); }
        else { var d = disp[f.id]; if (!d) return; d.desligado = cai; if (!cai) { d.tabela = {}; arp[d.id] = {}; d.natTab = []; } log(cai ? 'disp-caiu' : 'disp-voltou', { de: d.id }); if (refazerRotas) agendar(agora + 0.5, function () { refazerRotas(); log('rotas-reconverge', {}); if (bgpReinstalar) log('bgp-reconverge', {}); }); }
      });
    });
    /* ---------- Envios do projeto (fase 1: pacote único, ping, fluxo UDP contínuo) ---------- */
    (projeto.envios || []).forEach(function (e, i) {
      var id = e.id || ('e' + (i + 1)); fluxo(id); if (e.ipv6) fluxoV6[id] = true;
      var t0 = e.inicio || 0;
      if (e.tipo === 'pacote') agendar(t0, function () { enviar(e.de, e.para, { fluxo: id, tipo: 'dados', tamanho: e.tamanho || TAM_UDP }); });
      else if (e.tipo === 'arquivo') agendar(t0, function () { iniciarArquivo(e, id); });
      else if (e.tipo === 'rajadas') {
        var nr = e.rajadas || 5, np = e.pacotes || 10, tp = e.tamanhoPacote || TAM_UDP, ivr = e.intervalo || 0.1;
        for (var b = 0; b < nr; b++) (function (b) { agendar(t0 + b * ivr, function () { for (var k = 0; k < np; k++) enviar(e.de, e.para, { fluxo: id, tipo: 'dados', tamanho: tp, seq: b * np + k + 1 }); }); })(b);
      } else if (e.tipo === 'ping') {
        var n = e.repeticoes || 1, iv = e.intervalo || 1;
        for (var k = 0; k < n; k++) (function (k) { agendar(t0 + k * iv, function () { enviar(e.de, e.para, { fluxo: id, tipo: 'ping', tamanho: TAM_PING, seq: k + 1 }); }); })(k);
      } else if (e.tipo === 'traceroute') {
        var maxS = Math.max(1, Math.min(30, e.saltos || 12)), ivT = e.intervalo || 0.5;
        (function sonda(k) {
          agendar(t0 + (k - 1) * ivT, function () {
            var f = fluxo(id); if (f.trace) { var u = Object.keys(f.trace).some(function (x) { return f.trace[x].fim; }); if (u) return; }
            if (k > maxS) return;
            enviar(e.de, e.para, { fluxo: id, tipo: 'ping', tamanho: TAM_PING, seq: k, ttl: k, trace: k }); if (k < maxS) sonda(k + 1);
          });
        })(1);
      } else if (e.tipo === 'fluxo') {
        var tam = e.tamanhoPacote || TAM_UDP, dt = tam * 8 / e.taxa, dur = e.duracao || (projeto.simulacao && projeto.simulacao.fim) || 10, total = Math.floor(dur / dt + 1e-9);
        (function gerar(k) {
          if (k >= total) return;
          agendar(t0 + k * dt, function () { enviar(e.de, e.para, { fluxo: id, tipo: 'dados', tamanho: tam, seq: k + 1 }); gerar(k + 1); });
        })(0);
      }
    });

    /* ---------- Execução ---------- */
    var ultimo = 0;
    function passo() {
      var prox = heap.espiar(); if (!prox) return false;
      heap.remover(); agora = prox.t; ultimo = prox.t; prox.dado(); processados++; return true;
    }
    function avancarAte(t, orcamento) {
      var n = 0;
      for (;;) {
        var prox = heap.espiar();
        if (!prox || prox.t > t) { agora = Math.max(agora, t); return { processados: n, parou: prox ? 'tempo' : 'fim' }; }
        if (orcamento && n >= orcamento) return { processados: n, parou: 'orcamento' };
        passo(); n++;
      }
    }
    /* Processa até n eventos sem olhar o relógio (para cálculos em fatias). */
    function fatia(n) { var i = 0; while (i < n && passo()) i++; return { processados: i, fim: heap.espiar() === null }; }
    function rodarAteFim(limite) { var lim = limite === undefined ? 1e9 : limite, n = 0; for (;;) { var prox = heap.espiar(); if (!prox || prox.t > lim) return { processados: n, parou: prox ? 'limite' : 'fim' }; passo(); n++; } }
    function medicoes() {
      var out = { fluxos: {}, portas: {} };
      Object.keys(fluxos).forEach(function (id) {
        var f = fluxos[id], dur = f.ultimaEntrega !== null && f.primeiroEnvio !== null ? f.ultimaEntrega - f.primeiroEnvio : 0;
        out.fluxos[id] = { enviados: f.enviados, entregues: f.entregues, bytesEntregues: f.bytesEntregues, perdas: f.perdas, perdidos: Object.keys(f.perdas).reduce(function (s, k) { return s + f.perdas[k]; }, 0),
          atrasoMedio: f.entregues ? f.atrasoSoma / f.entregues : null, atrasoMin: f.entregues ? f.atrasoMin : null, atrasoMax: f.entregues ? f.atrasoMax : null,
          vazao: dur > 0 ? f.bytesEntregues * 8 / dur : null, bytesPedidos: f.tamanhoArquivo || null, primeiroEnvio: f.primeiroEnvio, ultimaEntrega: f.ultimaEntrega, rtts: f.rtts,
          retransmissoes: f.retransmissoes, timeouts: f.timeouts, concluidoEm: f.concluidoEm, tempoTotal: f.primeiroEnvio === null ? null : ((f.concluidoEm !== null ? f.concluidoEm : f.ultimaEntrega) === null ? null : (f.concluidoEm !== null ? f.concluidoEm : f.ultimaEntrega) - f.primeiroEnvio),
          serieCwnd: f.serieCwnd, serieSsthresh: f.serieSsthresh, serieRwnd: f.serieRwnd, conexao: f.conexao, rttConexao: f.rttConexao || null, estabelecidaEm: f.estabelecidaEm || null, fechadaEm: f.fechadaEm || null, serieEntrega: f.serieEntrega, tcp: !!f.tcp, trace: f.trace || null };
      });
      Object.keys(portas).forEach(function (k) { var p = portas[k]; if (p.enlace && !p.fisica) out.portas[k] = { filaMax: p.st.filaMax, descartes: p.st.descartes, colisoes: p.st.colisoes, enviados: p.st.enviados, serie: p.serie }; });
      return out;
    }
    function estado() {
      var emVoo = Object.keys(voo).map(function (k) { return voo[k]; });
      var filas = {}; Object.keys(portas).forEach(function (k) { if (portas[k].fifo.length) filas[k] = portas[k].fifo.map(function (q) { return { id: q.id, fluxo: q.fluxo, tipo: q.tipo }; }); });
      return { t: agora, emVoo: emVoo, filas: filas };
    }
    return {
      get agora() { return agora; }, get ultimoEvento() { return ultimo; }, get terminou() { return heap.espiar() === null; }, get proximoEvento() { var p = heap.espiar(); return p ? p.t : null; },
      get ocioso() { var k; for (k in voo) return false; for (k in portas) if (portas[k].fifo.length) return false; return true; }, passo: passo, fatia: fatia, registro: registro, avancarAte: avancarAte, rodarAteFim: rodarAteFim, medicoes: medicoes, estado: estado,
      tabelaSwitch: function (id) {
        var d = disp[id]; if (!d) return null; if (!d.vlanAtivo) return d.tabela; var o = {};
        Object.keys(d.tabela).forEach(function (k) { var x = k.split('@'); o[x[0] + ' (VLAN ' + x[1] + ')'] = d.tabela[k]; }); return o; },
      tabelaARP: function (id) { return arp[id] ? JSON.parse(JSON.stringify(arp[id])) : null; },
      tabelaRotas: function (id) { return disp[id] ? disp[id].rotas.concat(disp[id].rotas6 || []).map(function (x) { return { rede: x.rede, prefixo: x.prefixo, via: x.via, porta: x.porta.pid, tipo: x.tipo }; }) : []; },
      enderecosV6: function () { var o = []; Object.keys(portas).forEach(function (k) { var x = portas[k]; if (x.ip6) o.push({ dev: x.dev, porta: x.pid, ip6: x.ip6, rede: x.rede6, gateway: x.gw6 || null }); }); return o; },
      capturas: function () { return capturas; }, falhasAtivas: function () { return { cabos: enlaces.filter(function (e) { return e.caido; }).map(function (e) { return e.id; }), disp: Object.keys(disp).filter(function (i) { return disp[i].desligado; }) }; },
      tabelaNAT: function (id) { return disp[id] ? disp[id].natTab.map(function (e) { return { tipo: e.tipo || 'dinâmico', proto: e.proto, interno: e.ipInt + ':' + e.portaInt, externo: e.ipExt + ':' + e.portaExt, destino: e.ipDst + ':' + e.portaDst, pacotes: e.pacotes }; }) : []; },
      tabelaFluxos: function (id) { var d = disp[id]; if (!d || !d.sdn) return null; var nm = function (x) { return x && disp[x] ? disp[x].nome : x; };
        return d.sdn.regras.concat(d.sdn.fluxos).sort(function (a, b) { return b.prioridade - a.prioridade; }).map(function (r) { var c = r.match, partes = []; if (c.destino) partes.push('destino = ' + nm(c.destino)); if (c.origem) partes.push('origem = ' + nm(c.origem)); if (c.macDst) partes.push('MAC destino = ' + c.macDst); if (c.proto) partes.push('protocolo = ' + c.proto.toUpperCase()); if (c.entrada) partes.push('entra pela porta ' + (+String(c.entrada).slice(1) + 1));
          return { prioridade: r.prioridade, fonte: r.fonte, casa: partes.join(' e ') || 'qualquer quadro', acao: r.acao === 'encaminhar' ? 'encaminhar pela porta ' + (+String(r.porta).slice(1) + 1) : r.acao === 'inundar' ? 'inundar' : r.acao === 'descartar' ? 'descartar' : 'enviar ao controlador', pacotes: r.pacotes, bytes: r.bytes }; }); },
      modoControlador: ctlModo,
      tabelaDHCP: function (id) { var d = disp[id]; if (!d) return null; return { servidor: !!d.dhcpSrv, cliente: d.dhcpCli, estado: d.dhcpEstado, concessoes: Object.keys(d.leases).map(function (m) { return { mac: m, ip: d.leases[m].ip }; }) }; },
      get modoIP() { return ipModo; }, get modoV6() { return v6Modo; }, enlaces: enlaces, dominios: dominios
    };
  }
  /* Vazão ao longo do tempo a partir da série acumulada [[t, bytes]], em janelas de `janela` s. */
  function vazaoNoTempo(serie, janela) {
    var out = [], fim = serie.length ? serie[serie.length - 1][0] : 0;
    function acum(t) { var v = 0; for (var i = 0; i < serie.length && serie[i][0] <= t; i++) v = serie[i][1]; return v; }
    for (var t = 0; t < fim + janela; t += janela) out.push([t + janela, (acum(t + janela) - acum(t)) * 8 / janela]);
    return out;
  }
  /* CSV para planilha (padrão pt-BR: separador ; e vírgula decimal). Duas tabelas: envios e portas. */
  function csv(med, opc) {
    opc = opc || {}; var sep = opc.sep || ';', dec = opc.decimal || ',';
    function n(x) { return x === null || x === undefined ? '' : (typeof x === 'number' ? String(+x.toPrecision(10)).replace('.', dec) : String(x)); }
    function lin(a) { return a.map(function (c) { c = n(c); return /[";\n]/.test(c) || c.indexOf(sep) >= 0 ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(sep); }
    var L = [lin(['envio', 'enviados', 'entregues', 'perdidos', 'perdas por motivo', 'retransmissoes', 'bytes entregues', 'atraso medio (s)', 'atraso minimo (s)', 'atraso maximo (s)', 'vazao (bit/s)', 'tempo total (s)'])];
    Object.keys(med.fluxos).forEach(function (id) {
      var f = med.fluxos[id];
      L.push(lin([id, f.enviados, f.entregues, f.perdidos, Object.keys(f.perdas).map(function (k) { return k + ': ' + f.perdas[k]; }).join(' / '), f.retransmissoes, f.bytesEntregues, f.atrasoMedio, f.atrasoMin, f.atrasoMax, f.vazao, f.tempoTotal]));
    });
    L.push(''); L.push(lin(['porta', 'fila maxima (pacotes)', 'descartes', 'colisoes', 'quadros enviados']));
    Object.keys(med.portas).forEach(function (k) { var p = med.portas[k]; L.push(lin([k, p.filaMax, p.descartes, p.colisoes, p.enviados])); });
    return L.join('\r\n') + '\r\n';
  }
  /* Lista de eventos (para planilha): tempo, evento, onde, envio, pacote e os demais campos como chave=valor. */
  function csvEventos(registro, opc) {
    opc = opc || {}; var sep = opc.sep || ';', dec = opc.decimal || ',', basicos = { t: 1, ev: 1, onde: 1, fluxo: 1, pacote: 1 };
    function q(x) { x = x === null || x === undefined ? '' : String(x); return /[";\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }
    var L = [['tempo (s)', 'evento', 'onde', 'envio', 'pacote', 'detalhes'].join(sep)];
    registro.forEach(function (e) {
      var det = Object.keys(e).filter(function (k) { return !basicos[k]; }).map(function (k) { var v = e[k]; return k + '=' + (typeof v === 'object' && v !== null ? JSON.stringify(v) : v); }).join(' ');
      L.push([String(+e.t.toPrecision(10)).replace('.', dec), e.ev, e.onde || '', e.fluxo || '', e.pacote || '', det].map(q).join(sep));
    });
    return L.join('\r\n');
  }
  BC.motor = { csvEventos: csvEventos, criar: criar, vazaoNoTempo: vazaoNoTempo, csv: csv, MSS: MSS };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
