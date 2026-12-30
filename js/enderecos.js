/* Endereçamento automático: um bloco por segmento L2 (hubs e switches ligados) e gateways (sem DOM). */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  var BASE = '192.168.';
  /* Agrupa as portas em segmentos: cada cabo entre equipamentos finais/roteadores é um segmento; hubs/switches unem tudo que está ligado a eles. */
  function segmentos(proj) {
    var comp = {}, pai = {};
    proj.dispositivos.forEach(function (d) { var t = BC.catalogo.dispositivo(d.tipo); comp[d.id] = t ? t.comportamento : 'host'; if (comp[d.id] === 'hub' || comp[d.id] === 'switch') pai[d.id] = d.id; });
    function ach(x) { while (pai[x] !== x) { pai[x] = pai[pai[x]]; x = pai[x]; } return x; }
    var cabos = proj.cabos.concat(BC.wifi ? BC.wifi.associar(proj).map(function (as) { var st = proj.dispositivos.filter(function (d) { return d.id === as.sta; })[0], pw = st && st.portas.filter(function (x) { return x.wifi; })[0]; return pw ? { id: 'wifi-' + as.sta, a: [as.sta, pw.id], b: [as.ap, 'p0'] } : null; }).filter(Boolean) : []);
    cabos.forEach(function (c) { if (pai[c.a[0]] !== undefined && pai[c.b[0]] !== undefined) pai[ach(c.a[0])] = ach(c.b[0]); });
    var segs = {}, ordem = [];
    cabos.forEach(function (c) {
      var la = pai[c.a[0]] !== undefined, lb = pai[c.b[0]] !== undefined;
      var chave = la ? 'L2:' + ach(c.a[0]) : lb ? 'L2:' + ach(c.b[0]) : 'c:' + c.id;
      if (!segs[chave]) { segs[chave] = []; ordem.push(chave); }
      [c.a, c.b].forEach(function (p, i) { var l = i === 0 ? la : lb; if (!l) segs[chave].push({ dev: p[0], porta: p[1] }); });
    });
    return ordem.map(function (k) { return segs[k]; }).filter(function (s) { return s.length; });
  }
  /* Atribui IPs. Segmentos com 1 só ponta (ponto isolado) são ignorados. Devolve { segmentos: n, hosts: n }. */
  function automatico(proj, opc) {
    opc = opc || {}; var base = opc.base || BASE, prefixo = opc.prefixo || 24, segs = segmentos(proj).filter(function (s) { return s.length >= 1; }), k = 0, nh = 0, dev = {};
    proj.dispositivos.forEach(function (d) { dev[d.id] = d; });
    segs.forEach(function (s) {
      k++; var rotRouters = s.filter(function (e) { return BC.catalogo.dispositivo(dev[e.dev].tipo).comportamento === 'roteador'; }), hostsS = s.filter(function (e) { return BC.catalogo.dispositivo(dev[e.dev].tipo).comportamento === 'host'; });
      var ri = 1, hi = 10, gw = null;
      rotRouters.forEach(function (e) { var p = dev[e.dev].portas.filter(function (x) { return x.id === e.porta; })[0]; p.ip = base + k + '.' + (ri++); p.prefixo = prefixo; if (!gw) gw = p.ip; });
      hostsS.forEach(function (e) { var d = dev[e.dev], p = d.portas.filter(function (x) { return x.id === e.porta; })[0]; if (d.config.dhcp) { p.ip = ''; d.config.gateway = ''; return; } p.ip = base + k + '.' + (hi++); p.prefixo = prefixo; d.config.gateway = gw || ''; nh++; });
    });
    return { segmentos: k, hosts: nh };
  }
  BC.enderecos = { segmentos: segmentos, automatico: automatico };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
