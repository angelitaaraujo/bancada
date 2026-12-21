/* Projeto de endereçamento: bloco por aluno e conferência do plano de sub-redes (sem DOM). */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  /* Hash simples e estável (identifica o bloco; não é segredo). */
  function hash(s) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return [h1 >>> 0, h2 >>> 0];
  }
  /* Bloco do aluno: o mesmo aluno e a mesma atividade dão sempre o mesmo bloco. */
  function bloco(matricula, atividadeId) {
    var m = String(matricula || '').trim(), a = String(atividadeId || '').trim();
    if (!m) return { v4: '10.0.0.0/24', v6: '2001:db8::/48', generico: true };
    var h = hash(m + '|' + a), x = h[0], y = h[1];
    var v4 = '10.' + (x & 255) + '.' + ((x >>> 8) & 255) + '.0/24';
    var v6 = '2001:db8:' + (y & 0xffff).toString(16) + '::/48';
    return { v4: v4, v6: v6, generico: false };
  }
  function lerV4(t) {
    var m = /^([\d.]+)\/(\d{1,2})$/.exec(String(t || '').trim()); if (!m) return null; var n = BC.ip.paraNum(m[1]), p = +m[2]; if (n === null || p > 32) return null; return { n: n, p: p };
  }
  function tam4(p) { return Math.pow(2, 32 - p); }
  /* Quantos endereços de equipamento cabem (IPv4). */
  function capacidade4(p) { return p >= 31 ? tam4(p) : tam4(p) - 2; }
  /* Menor prefixo que atende a n equipamentos. */
  function prefixoMinimo4(n) { for (var p = 30; p >= 0; p--) if (capacidade4(p) >= n) return p; return 0; }

  /* plano: { sub: [{nome, hosts, v4, v6}] }. Devolve lista de { ok, msg }. */
  function conferir(plano, blk, proj) {
    var r = [], subs = (plano && plano.sub) || [], b4 = lerV4(blk.v4), b6 = BC.ip6.lerBloco(blk.v6);
    if (!subs.length) return [{ ok: false, msg: 'Ainda não há sub-redes no plano.' }];
    var usados4 = [], usados6 = [];
    subs.forEach(function (s) {
      var nome = s.nome || 'Sub-rede', ok = true;
      function erro(m) { ok = false; r.push({ ok: false, msg: nome + ': ' + m }); }
      if (!s.v4) erro('falta o endereço IPv4 da rede (exemplo 10.1.2.0/26).');
      else {
        var q = lerV4(s.v4);
        if (!q) erro('IPv4 "' + s.v4 + '" não está no formato 10.1.2.0/26.');
        else {
          var base = Math.floor(q.n / tam4(q.p)) * tam4(q.p);
          if (base !== q.n) erro('o endereço da rede deveria ser ' + BC.ip.paraTexto(base) + '/' + q.p + ' (os bits depois da máscara precisam ser zero).');
          if (b4 && (q.p < b4.p || Math.floor(q.n / tam4(b4.p)) * tam4(b4.p) !== b4.n)) erro('fica fora do seu bloco ' + blk.v4 + '.');
          if (s.hosts && q.p <= 32 && capacidade4(q.p) < s.hosts) erro('/' + q.p + ' comporta ' + capacidade4(q.p) + ' equipamentos, mas são precisos ' + s.hosts + ' (lembre: rede e broadcast não contam).');
          usados4.forEach(function (u) { if (!(base + tam4(q.p) <= u.n || u.n + tam4(u.p) <= base)) erro('se sobrepõe a ' + u.nome + '.'); });
          usados4.push({ nome: nome, n: base, p: q.p });
        }
      }
      if (s.v6) {
        var q6 = BC.ip6.lerBloco(s.v6);
        if (!q6) erro('IPv6 "' + s.v6 + '" não está no formato 2001:db8:1:1::/64.');
        else {
          if (BC.ip6.rede(q6.n, q6.p) !== q6.n) erro('o endereço IPv6 da rede deveria ser ' + BC.ip6.paraTexto(BC.ip6.rede(q6.n, q6.p)) + '/' + q6.p + '.');
          if (b6 && (q6.p < b6.p || BC.ip6.rede(q6.n, b6.p) !== b6.n)) erro('o IPv6 fica fora do seu bloco ' + blk.v6 + '.');
          if (q6.p !== 64) erro('em redes locais o IPv6 usa /64 (necessário para SLAAC).');
          usados6.forEach(function (u) { if (BC.ip6.rede(q6.n, Math.min(q6.p, u.p)) === BC.ip6.rede(u.n, Math.min(q6.p, u.p))) erro('o IPv6 se sobrepõe a ' + u.nome + '.'); });
          usados6.push({ nome: nome, n: q6.n, p: q6.p });
        }
      }
      if (ok) r.push({ ok: true, msg: nome + ': ' + s.v4 + (s.v6 ? ' e ' + s.v6 : '') + ' conferem.' });
    });
    /* equipamentos do projeto */
    if (proj && usados4.length) {
      proj.dispositivos.forEach(function (d) {
        d.portas.forEach(function (pt) {
          if (!pt.ip || !BC.ip.valido(pt.ip)) return;
          var n = BC.ip.paraNum(pt.ip), dentro = usados4.filter(function (u) { return n >= u.n && n < u.n + tam4(u.p); })[0];
          if (!dentro) r.push({ ok: false, msg: d.nome + ' (' + pt.ip + ') não está em nenhuma sub-rede do plano.' });
          else if (pt.prefixo !== undefined && pt.prefixo !== dentro.p) r.push({ ok: false, msg: d.nome + ': a máscara /' + pt.prefixo + ' não bate com a do plano (' + dentro.nome + ' é /' + dentro.p + ').' });
        });
        var c = d.config || {};
        if (c.gateway && BC.ip.valido(c.gateway)) {
          var ps = d.portas.filter(function (x) { return x.ip && BC.ip.valido(x.ip) && BC.ip.mesmaRede(x.ip, x.prefixo === undefined ? 24 : x.prefixo, c.gateway); });
          if (!ps.length && d.portas.some(function (x) { return x.ip; })) r.push({ ok: false, msg: d.nome + ': o gateway ' + c.gateway + ' não está na mesma rede do computador.' });
        }
      });
    }
    return r;
  }
  function tudoOk(res) { return res.length > 0 && res.every(function (x) { return x.ok; }); }
  BC.enderecamento = { hash: hash, bloco: bloco, conferir: conferir, tudoOk: tudoOk, prefixoMinimo4: prefixoMinimo4, capacidade4: capacidade4, lerV4: lerV4 };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
