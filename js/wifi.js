/* Rede sem fio: escala, alcance, associação e taxa por distância (puro, sem DOM). */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  var PX_POR_M = 6, ALCANCE_PADRAO = 30, ALCANCE_MIN = 5, ALCANCE_MAX = 100, TAXAS = [54e6, 24e6, 6e6];
  function cfg(d) { return (d && d.config && d.config.wifi) || {}; }
  function ehAp(d) { return !!d && d.tipo === 'ap'; }
  function ativo(d) { return ehAp(d) || !!cfg(d).ativo; }
  function alcance(d) { var a = +cfg(d).alcance; return a >= ALCANCE_MIN ? Math.min(a, ALCANCE_MAX) : ALCANCE_PADRAO; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y) / PX_POR_M; }
  /* Perto do ponto de acesso a taxa é maior; perto do limite do alcance cai. */
  function taxaPorDistancia(d, lim) { var f = lim > 0 ? d / lim : 1; return f <= 0.4 ? TAXAS[0] : f <= 0.7 ? TAXAS[1] : TAXAS[2]; }
  /* Cada estação com Wi-Fi liga ao ponto de acesso mais próximo que ela alcança (e que a alcança). */
  function associar(projeto) {
    var aps = projeto.dispositivos.filter(function (d) { return ehAp(d) && d.trava !== 'oculto'; }), out = [];
    projeto.dispositivos.forEach(function (h) {
      if (ehAp(h) || !cfg(h).ativo || h.trava === 'oculto') return;
      var melhor = null;
      aps.forEach(function (ap) {
        var dm = dist(h, ap), lim = Math.min(alcance(h), alcance(ap));
        if (dm <= lim && (!melhor || dm < melhor.dist)) melhor = { sta: h.id, ap: ap.id, dist: dm, lim: lim, taxa: taxaPorDistancia(dm, lim) };
      });
      if (melhor) out.push(melhor);
    });
    return out;
  }
  BC.wifi = { PX_POR_M: PX_POR_M, ALCANCE_PADRAO: ALCANCE_PADRAO, ALCANCE_MIN: ALCANCE_MIN, ALCANCE_MAX: ALCANCE_MAX, ehAp: ehAp, ativo: ativo, alcance: alcance, dist: dist, taxaPorDistancia: taxaPorDistancia, associar: associar };
})(typeof window !== 'undefined' ? window : globalThis);
