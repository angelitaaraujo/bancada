/* BGP simplificado (sem DOM): sessões eBGP/iBGP, anúncio de prefixos, escolha por AS-PATH. Roda em rodadas síncronas. */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  function chave(r) { return r.rede + '/' + r.prefixo; }
  function texto(path) { return path.length ? path.map(function (a) { return 'AS' + a; }).join(' ') : '(vazio: rede local)'; }
  /* Melhor rota: origem local > menor AS-PATH > eBGP antes de iBGP > menor identificador do vizinho. */
  function melhor(c) {
    var b = null; c.forEach(function (x) {
      if (!b) { b = x; return; }
      var xl = x.tipo === 'local', bl = b.tipo === 'local';
      if (xl !== bl) { if (xl) b = x; return; }
      if (x.aspath.length !== b.aspath.length) { if (x.aspath.length < b.aspath.length) b = x; return; }
      if (x.tipo !== b.tipo) { if (x.tipo === 'ebgp') b = x; return; }
      if (String(x.de) < String(b.de)) b = x;
    }); return b;
  }
  /* ent: { roteadores: [{ id, nome, as, redes: [{rede, prefixo}] }], sessoes: [{ id, a, b }] (enlaces eBGP), caidas: [id] } */
  function convergir(ent) {
    var R = {}, ids = ent.roteadores.map(function (r) { R[r.id] = r; return r.id; }), caidas = ent.caidas || [], nome = function (i) { return R[i].nome || i; };
    var pares = [];
    (ent.sessoes || []).forEach(function (s) { if (caidas.indexOf(s.id) < 0 && R[s.a] && R[s.b] && R[s.a].as !== R[s.b].as) pares.push({ a: s.a, b: s.b, tipo: 'ebgp' }); });
    ids.forEach(function (a, i) { ids.slice(i + 1).forEach(function (b) { if (R[a].as === R[b].as) pares.push({ a: a, b: b, tipo: 'ibgp' }); }); });
    var viz = {}; ids.forEach(function (i) { viz[i] = []; }); pares.forEach(function (p) { viz[p.a].push({ id: p.b, tipo: p.tipo }); viz[p.b].push({ id: p.a, tipo: p.tipo }); });
    var rib = {}, locais = {}; ids.forEach(function (i) { rib[i] = {}; locais[i] = {}; (R[i].redes || []).forEach(function (n) { var k = chave(n); locais[i][k] = { rede: n.rede, prefixo: +n.prefixo, aspath: [], de: null, tipo: 'local', borda: i }; rib[i][k] = locais[i][k]; }); });
    var rodadas = [], anteriorAnuncios = {};
    function foto(titulo, textoR, updates) {
      var t = {}; ids.forEach(function (i) { t[i] = Object.keys(rib[i]).sort().map(function (k) { var r = rib[i][k]; return { prefixo: k, aspath: texto(r.aspath), de: r.de ? nome(r.de) : '—', tipo: r.tipo === 'local' ? 'local' : r.tipo === 'ebgp' ? 'eBGP' : 'iBGP' }; }); });
      rodadas.push({ titulo: titulo, texto: textoR, updates: updates || [], tabelas: t });
    }
    foto('Início', 'Cada roteador conhece só as redes que ele mesmo origina (comando network). Sessões eBGP ligam roteadores de AS diferentes; sessões iBGP ligam os roteadores do mesmo AS. As mensagens UPDATE vão carregar prefixo + AS-PATH (a lista de AS pelos quais o anúncio passou).');
    for (var rodada = 1; rodada <= 20; rodada++) {
      var anuncios = {}, ups = [];
      ids.forEach(function (r) {
        viz[r].forEach(function (p) {
          Object.keys(rib[r]).forEach(function (k) {
            var x = rib[r][k]; if (p.tipo === 'ibgp' && x.tipo === 'ibgp') return; /* iBGP não repassa o que aprendeu de iBGP */
            var path = p.tipo === 'ebgp' ? [R[r].as].concat(x.aspath) : x.aspath.slice();
            if (p.tipo === 'ebgp' && path.indexOf(R[p.id].as) >= 0) return; /* não anuncia de volta a quem já está no caminho */
            var ch = r + '>' + p.id + '>' + k, sig = path.join(',');
            anuncios[ch] = { de: r, para: p.id, tipo: p.tipo, k: k, rede: x.rede, prefixo: x.prefixo, aspath: path, borda: p.tipo === 'ebgp' ? r : x.borda, sig: sig };
            if (anteriorAnuncios[ch] === undefined || anteriorAnuncios[ch].sig !== sig) ups.push(nome(r) + ' → ' + nome(p.id) + ' (' + (p.tipo === 'ebgp' ? 'eBGP' : 'iBGP') + '): ' + k + ' com ' + texto(path));
          });
        });
      });
      Object.keys(anteriorAnuncios).forEach(function (ch) { if (!anuncios[ch]) { var a = anteriorAnuncios[ch]; ups.push(nome(a.de) + ' → ' + nome(a.para) + ': RETIRA ' + a.k); } });
      var mudou = []; var novo = {};
      ids.forEach(function (i) {
        var cand = {}; Object.keys(locais[i]).forEach(function (k) { (cand[k] = cand[k] || []).push(locais[i][k]); });
        Object.keys(anuncios).forEach(function (ch) {
          var a = anuncios[ch]; if (a.para !== i) return;
          if (a.aspath.indexOf(R[i].as) >= 0) return; /* laço: o próprio AS já está no caminho */
          (cand[a.k] = cand[a.k] || []).push({ rede: a.rede, prefixo: a.prefixo, aspath: a.aspath, de: a.de, tipo: a.tipo, borda: a.tipo === 'ebgp' ? i : a.borda });
        });
        novo[i] = {}; Object.keys(cand).forEach(function (k) { novo[i][k] = melhor(cand[k]); });
        Object.keys(novo[i]).concat(Object.keys(rib[i])).forEach(function (k) {
          var a = rib[i][k], b = novo[i][k]; if ((a && a.aspath.join(',') + a.de + a.tipo) === (b && b.aspath.join(',') + b.de + b.tipo)) return;
          if (mudou.indexOf(nome(i) + k) < 0) mudou.push(nome(i) + k);
        });
      });
      var alterou = mudou.length > 0; rib = novo; anteriorAnuncios = anuncios;
      foto('Rodada ' + rodada, ups.length ? 'Os roteadores trocaram UPDATEs. ' + (alterou ? 'Alguns escolheram um caminho melhor (veja as tabelas).' : 'Ninguém mudou de escolha: convergiu.') : 'Nada novo a anunciar: convergiu.', ups.slice(0, 40));
      if (!alterou) break;
    }
    return { rodadas: rodadas, rib: rib };
  }
  /* Exemplo didático: AS 100 (cliente) quer chegar à rede 10.4.0.0/24 do AS 400 por dois caminhos. */
  function exemplo() {
    var rs = [{ id: 'R1', nome: 'R1 (AS100)', as: 100, redes: [{ rede: '10.1.0.0', prefixo: 24 }] }, { id: 'R2', nome: 'R2 (AS200)', as: 200, redes: [{ rede: '10.2.0.0', prefixo: 24 }] }, { id: 'R3', nome: 'R3 (AS300)', as: 300, redes: [{ rede: '10.3.0.0', prefixo: 24 }] },
      { id: 'R5', nome: 'R5 (AS500)', as: 500, redes: [{ rede: '10.5.0.0', prefixo: 24 }] }, { id: 'R4', nome: 'R4 (AS400)', as: 400, redes: [{ rede: '10.4.0.0', prefixo: 24 }] }];
    var ss = [['R1', 'R2'], ['R2', 'R4'], ['R1', 'R3'], ['R3', 'R5'], ['R5', 'R4']].map(function (p) { return { id: p[0] + '|' + p[1], a: p[0], b: p[1] }; });
    return { titulo: 'Exemplo: 5 sistemas autônomos', roteadores: rs, sessoes: ss };
  }
  BC.bgp = { convergir: convergir, exemplo: exemplo, texto: texto, melhor: melhor };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
