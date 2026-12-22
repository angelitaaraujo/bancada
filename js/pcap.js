/* Exporta a captura do motor como arquivo .pcap (libpcap, Ethernet). Sem DOM. */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  var MSS = 1460;
  function mac(t) { return String(t || '00:00:00:00:00:00').split(':').map(function (x) { return parseInt(x, 16) || 0; }); }
  function ip4(t) { var m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(String(t || '')); return m ? [+m[1], +m[2], +m[3], +m[4]] : [0, 0, 0, 0]; }
  function soma(b, ini, fim, acc) { acc = acc || 0; for (var i = ini; i < fim; i += 2) acc += (b[i] << 8) | (i + 1 < fim ? b[i + 1] : 0); while (acc > 0xffff) acc = (acc & 0xffff) + (acc >>> 16); return acc; }
  function w16(b, o, v) { b[o] = (v >> 8) & 255; b[o + 1] = v & 255; }
  function w32(b, o, v) { b[o] = Math.floor(v / 16777216) & 255; b[o + 1] = (v >>> 16) & 255; b[o + 2] = (v >>> 8) & 255; b[o + 3] = v & 255; }
  function copiar(b, o, arr) { for (var i = 0; i < arr.length; i++) b[o + i] = arr[i]; }

  /* Monta um quadro Ethernet a partir de um registro de captura. */
  function quadro(c) {
    var eth = 14, corpo, L4, carga;
    if (c.tipo === 'arp') {
      var b = new Uint8Array(eth + 28); copiar(b, 0, mac(c.l2dst)); copiar(b, 6, mac(c.l2src)); w16(b, 12, 0x0806);
      w16(b, 14, 1); w16(b, 16, 0x0800); b[18] = 6; b[19] = 4; w16(b, 20, c.arpOp === 'pedido' ? 1 : 2);
      copiar(b, 22, mac(c.l2src)); copiar(b, 28, ip4(c.ipSrc)); copiar(b, 32, c.arpOp === 'pedido' ? [0, 0, 0, 0, 0, 0] : mac(c.l2dst)); copiar(b, 38, ip4(c.ipDst)); return b;
    }
    var icmp = c.tipo === 'ping' || c.tipo === 'pong', tcp = c.proto === 'tcp', dhcp = c.tipo === 'dhcp';
    L4 = icmp ? 8 : tcp ? 20 : 8;
    var totalIP = Math.max(20 + L4, Math.min(c.tamanho, 1500));
    if (dhcp) totalIP = Math.max(totalIP, 20 + 8 + 240 + 4);
    carga = totalIP - 20 - L4;
    var b2 = new Uint8Array(eth + totalIP); copiar(b2, 0, mac(c.l2dst)); copiar(b2, 6, mac(c.l2src)); w16(b2, 12, 0x0800);
    var o = eth; b2[o] = 0x45; w16(b2, o + 2, totalIP); w16(b2, o + 4, (c.seq || 0) & 0xffff); b2[o + 8] = Math.max(1, c.ttl === undefined ? 64 : c.ttl); b2[o + 9] = icmp ? 1 : tcp ? 6 : 17;
    copiar(b2, o + 12, ip4(c.ipSrc)); copiar(b2, o + 16, ip4(c.ipDst)); w16(b2, o + 10, 0xffff ^ soma(b2, o, o + 20));
    var l4 = o + 20, ps = c.portaSrc || 49152, pd = c.portaDst || 80;
    if (icmp) { b2[l4] = c.tipo === 'ping' ? 8 : 0; w16(b2, l4 + 4, ps & 0xffff); w16(b2, l4 + 6, (c.seq || 0) & 0xffff); w16(b2, l4 + 2, 0xffff ^ soma(b2, l4, b2.length)); }
    else if (tcp) {
      var ack = c.tipo === 'ack'; w16(b2, l4, ps); w16(b2, l4 + 2, pd);
      if (ack) { w32(b2, l4 + 4, 1); w32(b2, l4 + 8, 1 + ((c.seq || 1) - 1) * MSS); } else { w32(b2, l4 + 4, 1 + ((c.seq || 1) - 1) * MSS); w32(b2, l4 + 8, 1); }
      b2[l4 + 12] = 0x50; b2[l4 + 13] = c.flag ? { syn: 0x02, synack: 0x12, ackhs: 0x10, fin: 0x11, finack: 0x10, fin2: 0x11, ackfim: 0x10 }[c.flag] : ack ? 0x10 : 0x18; w16(b2, l4 + 14, 65535);
      var pseudo = soma(b2, o + 12, o + 20, 0) + 6 + (totalIP - 20); while (pseudo > 0xffff) pseudo = (pseudo & 0xffff) + (pseudo >>> 16);
      w16(b2, l4 + 16, 0xffff ^ soma(b2, l4, b2.length, pseudo));
    } else {
      w16(b2, l4, ps); w16(b2, l4 + 2, pd); w16(b2, l4 + 4, 8 + carga);
      if (dhcp) { /* BOOTP mínimo + opção 53 (tipo da mensagem) */
        var d0 = l4 + 8, tipos = { discover: 1, offer: 2, request: 3, ack: 5 }; b2[d0] = c.dhcpOp === 'offer' || c.dhcpOp === 'ack' ? 2 : 1; b2[d0 + 1] = 1; b2[d0 + 2] = 6;
        copiar(b2, d0 + 28, mac(c.dhcpOp === 'offer' || c.dhcpOp === 'ack' ? c.l2dst : c.l2src)); copiar(b2, d0 + 16, ip4(c.oferta || '0.0.0.0'));
        copiar(b2, d0 + 236, [99, 130, 83, 99, 53, 1, tipos[c.dhcpOp] || 1, 255]);
      }
    }
    return b2;
  }
  /* regs: lista de capturas já filtrada. Devolve Uint8Array do arquivo .pcap. */
  function gerar(regs) {
    var qs = regs.slice().sort(function (a, b) { return a.t - b.t; }).map(function (c) { return { t: c.t, f: quadro(c) }; });
    var tam = 24; qs.forEach(function (q) { tam += 16 + q.f.length; });
    var b = new Uint8Array(tam), dv = new DataView(b.buffer), o = 0;
    dv.setUint32(0, 0xa1b2c3d4, true); dv.setUint16(4, 2, true); dv.setUint16(6, 4, true); dv.setUint32(16, 65535, true); dv.setUint32(20, 1, true); o = 24;
    qs.forEach(function (q) {
      var us = Math.round(q.t * 1e6), seg = Math.floor(us / 1e6);
      dv.setUint32(o, seg, true); dv.setUint32(o + 4, us - seg * 1e6, true); dv.setUint32(o + 8, q.f.length, true); dv.setUint32(o + 12, q.f.length, true); b.set(q.f, o + 16); o += 16 + q.f.length;
    });
    return b;
  }
  /* ponto: null = rede toda (cada quadro, quando sai de cada porta); ou id do dispositivo (o que entra e sai dele). */
  function filtrar(caps, ponto) { return caps.filter(function (c) { return ponto ? c.dev === ponto : c.dir === 'tx'; }); }
  BC.pcap = { gerar: gerar, quadro: quadro, filtrar: filtrar };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
