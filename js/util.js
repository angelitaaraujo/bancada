/* Utilidades: sem DOM, usadas pelo motor e pela interface. */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};

  /* Gerador pseudoaleatório com semente (mulberry32): mesma semente, mesma sequência. */
  function criarRNG(semente) {
    var a = (semente >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Fila de prioridade (heap binário) ordenada por (t, seq): ordem determinística. */
  function criarHeap() {
    var v = [], seq = 0;
    function menor(a, b) { return a.t < b.t || (a.t === b.t && a.seq < b.seq); }
    return {
      get tamanho() { return v.length; },
      inserir: function (t, dado) {
        var n = { t: t, seq: seq++, dado: dado }, i = v.length;
        v.push(n);
        while (i > 0) {
          var p = (i - 1) >> 1;
          if (!menor(v[i], v[p])) break;
          var x = v[i]; v[i] = v[p]; v[p] = x; i = p;
        }
      },
      espiar: function () { return v.length ? v[0] : null; },
      remover: function () {
        if (!v.length) return null;
        var topo = v[0], ult = v.pop();
        if (v.length) {
          v[0] = ult;
          var i = 0;
          for (;;) {
            var l = 2 * i + 1, r = l + 1, m = i;
            if (l < v.length && menor(v[l], v[m])) m = l;
            if (r < v.length && menor(v[r], v[m])) m = r;
            if (m === i) break;
            var x = v[i]; v[i] = v[m]; v[m] = x; i = m;
          }
        }
        return topo;
      }
    };
  }

  /* Formatação de unidades. Taxas em bit/s, tamanhos em bytes, tempo em s. SI: 1 MB = 10^6 B. */
  function num(x) {
    var s = x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s.replace('.', ',');
  }
  function fmtTaxa(bps) {
    if (bps >= 1e9) return num(bps / 1e9) + ' Gb/s';
    if (bps >= 1e6) return num(bps / 1e6) + ' Mb/s';
    if (bps >= 1e3) return num(bps / 1e3) + ' kb/s';
    return num(bps) + ' b/s';
  }
  function fmtTamanho(bytes, emBits) {
    if (emBits) {
      var b = bytes * 8;
      if (b >= 1e9) return num(b / 1e9) + ' Gb';
      if (b >= 1e6) return num(b / 1e6) + ' Mb';
      if (b >= 1e3) return num(b / 1e3) + ' kb';
      return num(b) + ' bits';
    }
    if (bytes >= 1e9) return num(bytes / 1e9) + ' GB';
    if (bytes >= 1e6) return num(bytes / 1e6) + ' MB';
    if (bytes >= 1e3) return num(bytes / 1e3) + ' kB';
    return num(bytes) + ' B';
  }
  function fmtTempo(s) {
    var a = Math.abs(s);
    if (a === 0) return '0 s';
    if (a < 1e-6) return num(s * 1e9) + ' ns';
    if (a < 1e-3) return num(s * 1e6) + ' µs';
    if (a < 1) return num(s * 1e3) + ' ms';
    if (a < 120) return num(s) + ' s';
    return num(s / 60) + ' min';
  }

  /* SHA-256 em JavaScript puro (funciona em file://, onde SubtleCrypto pode não existir). Devolve hexadecimal. */
  var K = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  function utf8(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c >= 0xd800 && c < 0xdc00 && i + 1 < str.length) { c = 0x10000 + ((c - 0xd800) << 10) + (str.charCodeAt(++i) - 0xdc00); }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }
  function sha256(texto) {
    var m = utf8(String(texto)), bits = m.length * 8;
    m.push(0x80);
    while (m.length % 64 !== 56) m.push(0);
    var hi = Math.floor(bits / 4294967296), lo = bits >>> 0;
    m.push(hi >>> 24, (hi >> 16) & 255, (hi >> 8) & 255, hi & 255, lo >>> 24, (lo >> 16) & 255, (lo >> 8) & 255, lo & 255);
    var h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var w = new Array(64);
    function rr(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (var o = 0; o < m.length; o += 64) {
      for (var i = 0; i < 16; i++) w[i] = (m[o+4*i] << 24) | (m[o+4*i+1] << 16) | (m[o+4*i+2] << 8) | m[o+4*i+3];
      for (i = 16; i < 64; i++) {
        var s0 = rr(w[i-15],7) ^ rr(w[i-15],18) ^ (w[i-15] >>> 3);
        var s1 = rr(w[i-2],17) ^ rr(w[i-2],19) ^ (w[i-2] >>> 10);
        w[i] = (w[i-16] + s0 + w[i-7] + s1) | 0;
      }
      var a=h[0],b=h[1],c=h[2],d=h[3],e=h[4],f=h[5],g=h[6],hh=h[7];
      for (i = 0; i < 64; i++) {
        var S1 = rr(e,6) ^ rr(e,11) ^ rr(e,25), ch = (e & f) ^ (~e & g);
        var t1 = (hh + S1 + ch + K[i] + w[i]) | 0;
        var S0 = rr(a,2) ^ rr(a,13) ^ rr(a,22), mj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + mj) | 0;
        hh=g; g=f; f=e; e=(d + t1) | 0; d=c; c=b; b=a; a=(t1 + t2) | 0;
      }
      h[0]=(h[0]+a)|0; h[1]=(h[1]+b)|0; h[2]=(h[2]+c)|0; h[3]=(h[3]+d)|0;
      h[4]=(h[4]+e)|0; h[5]=(h[5]+f)|0; h[6]=(h[6]+g)|0; h[7]=(h[7]+hh)|0;
    }
    return h.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }

  BC.util = { criarRNG: criarRNG, criarHeap: criarHeap, fmtTaxa: fmtTaxa, fmtTamanho: fmtTamanho, fmtTempo: fmtTempo, sha256: sha256 };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
