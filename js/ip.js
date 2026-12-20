/* Utilidades de endereço IPv4 (sem DOM). IPv6 entra no L14. */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  function paraNum(s) {
    if (typeof s !== 'string') return null; var m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s.trim()); if (!m) return null;
    var n = 0; for (var i = 1; i <= 4; i++) { var o = +m[i]; if (o > 255) return null; n = n * 256 + o; } return n;
  }
  function paraTexto(n) { return [Math.floor(n / 16777216) % 256, Math.floor(n / 65536) % 256, Math.floor(n / 256) % 256, n % 256].join('.'); }
  function mascara(prefixo) { return prefixo <= 0 ? 0 : prefixo >= 32 ? 4294967295 : (4294967296 - Math.pow(2, 32 - prefixo)); }
  function rede(ip, prefixo) { var n = paraNum(ip); return n === null ? null : Math.floor(n / Math.pow(2, 32 - prefixo)) * Math.pow(2, 32 - prefixo); }
  function mesmaRede(ipA, prefixo, ipB) { var a = rede(ipA, prefixo), b = rede(ipB, prefixo); return a !== null && b !== null && a === b; }
  function mascaraTexto(prefixo) { return paraTexto(mascara(prefixo)); }
  /* aceita "24", "/24" ou "255.255.255.0" */
  function lerPrefixo(t) {
    t = String(t).trim().replace(/^\//, ''); if (/^\d{1,2}$/.test(t)) { var p = +t; return p >= 0 && p <= 32 ? p : null; }
    var n = paraNum(t); if (n === null) return null; for (var p2 = 0; p2 <= 32; p2++) if (mascara(p2) === n) return p2; return null;
  }
  function valido(ip) { return paraNum(ip) !== null; }
  function broadcast(ip, prefixo) { return rede(ip, prefixo) + Math.pow(2, 32 - prefixo) - 1; }
  /* Diagnóstico em português de uma configuração de interface. */
  function conferir(ip, prefixo) {
    if (!valido(ip)) return 'O endereço IP precisa ter 4 números de 0 a 255 separados por ponto.';
    if (prefixo === null || prefixo === undefined || prefixo < 0 || prefixo > 32) return 'A máscara precisa ser de 0 a 32 (ou como 255.255.255.0).';
    var n = paraNum(ip), r = rede(ip, prefixo);
    if (prefixo <= 30 && n === r) return 'Este é o endereço da rede, não de um equipamento.';
    if (prefixo <= 30 && n === broadcast(ip, prefixo)) return 'Este é o endereço de broadcast da rede, não de um equipamento.';
    return '';
  }
  BC.ip = { paraNum: paraNum, paraTexto: paraTexto, mascara: mascara, mascaraTexto: mascaraTexto, rede: rede, mesmaRede: mesmaRede, lerPrefixo: lerPrefixo, valido: valido, broadcast: broadcast, conferir: conferir };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
