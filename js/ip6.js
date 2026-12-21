/* Utilidades de endereço IPv6 (sem DOM). Usa BigInt. */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  function paraNum(s) {
    if (typeof s !== 'string') return null; s = s.trim().toLowerCase();
    if (!/^[0-9a-f:]+$/.test(s) || s.indexOf(':::') >= 0) return null;
    var dupla = s.split('::'); if (dupla.length > 2) return null;
    function grupos(t) { return t === '' ? [] : t.split(':'); }
    var a = grupos(dupla[0]), b = dupla.length === 2 ? grupos(dupla[1]) : [];
    if (dupla.length === 1 && a.length !== 8) return null;
    if (dupla.length === 2 && a.length + b.length > 7) return null;
    var todos = a.concat(new Array(dupla.length === 2 ? 8 - a.length - b.length : 0).fill('0'), b), n = 0n;
    if (todos.length !== 8) return null;
    for (var i = 0; i < 8; i++) { if (!/^[0-9a-f]{1,4}$/.test(todos[i])) return null; n = (n << 16n) | BigInt(parseInt(todos[i], 16)); }
    return n;
  }
  function paraTexto(n) {
    var g = []; for (var i = 7; i >= 0; i--) g.push(Number((n >> BigInt(i * 16)) & 0xffffn));
    var melhor = -1, mel = 0, ini = -1;
    for (var k = 0; k <= 8; k++) { if (k < 8 && g[k] === 0) { if (ini < 0) ini = k; } else { if (ini >= 0 && k - ini > mel && k - ini >= 2) { mel = k - ini; melhor = ini; } ini = -1; } }
    var h = g.map(function (x) { return x.toString(16); });
    if (melhor < 0) return h.join(':');
    return h.slice(0, melhor).join(':') + '::' + h.slice(melhor + mel).join(':');
  }
  function mascara(p) { return p <= 0 ? 0n : ((1n << 128n) - 1n) ^ ((1n << BigInt(128 - p)) - 1n); }
  function rede(n, p) { return n & mascara(p); }
  function valido(s) { return paraNum(s) !== null; }
  /* "2001:db8::/48" → { n, p } ou null */
  function lerBloco(t) {
    var m = /^([0-9a-fA-F:]+)\/(\d{1,3})$/.exec(String(t).trim()); if (!m) return null; var n = paraNum(m[1]), p = +m[2]; if (n === null || p > 128) return null; return { n: n, p: p };
  }
  BC.ip6 = { paraNum: paraNum, paraTexto: paraTexto, mascara: mascara, rede: rede, valido: valido, lerBloco: lerBloco };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
