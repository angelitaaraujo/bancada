/* Algoritmos de roteamento passo a passo (sem DOM): Dijkstra, vetor de distância e OSPF simplificado. */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  var INF = Infinity, INFINITO_RIP = 16, REFERENCIA = 10e9;

  /* Custo de uma interface pela velocidade (como o OSPF faz): banda de referência ÷ velocidade. */
  function custoDe(taxa) { return taxa > 0 ? Math.max(1, Math.round(REFERENCIA / taxa)) : INF; }

  /* Grafo de exemplo (o clássico do livro-texto): u v w x y z. */
  function exemplo() {
    var nos = ['u', 'v', 'w', 'x', 'y', 'z'].map(function (n, i) { return { id: n, nome: n }; });
    var A = [['u', 'v', 2], ['u', 'x', 1], ['u', 'w', 5], ['v', 'x', 2], ['v', 'w', 3], ['w', 'x', 3], ['w', 'y', 1], ['x', 'y', 1], ['w', 'z', 5], ['y', 'z', 2]];
    return montar(nos, A.map(function (a) { return { a: a[0], b: a[1], custo: a[2] }; }), 'Exemplo do livro');
  }
  /* Três roteadores em linha (para a contagem até o infinito): A — B — C. */
  function linha() {
    var nos = ['A', 'B', 'C'].map(function (n) { return { id: n, nome: n }; });
    return montar(nos, [{ a: 'A', b: 'B', custo: 1 }, { a: 'B', b: 'C', custo: 1 }], 'Três roteadores em linha');
  }
  function montar(nos, arestas, titulo) {
    arestas.forEach(function (e) { e.id = e.a < e.b ? e.a + '|' + e.b : e.b + '|' + e.a; });
    return { titulo: titulo, nos: nos, arestas: arestas };
  }
  /* Grafo da rede do aluno: roteadores ligados (direto ou por switch/hub) no mesmo segmento. */
  function deProjeto(proj) {
    var C = BC.catalogo, segs = BC.enderecos.segmentos(proj), por = {}, nos = [], arestas = {};
    proj.dispositivos.forEach(function (d) { var t = C.dispositivo(d.tipo); if (t && t.comportamento === 'roteador') { nos.push({ id: d.id, nome: d.nome }); por[d.id] = d; } });
    function taxaPorta(dev, pid) {
      var d = por[dev], p = d.portas.filter(function (x) { return x.id === pid; })[0], cb = proj.cabos.filter(function (c) { return (c.a[0] === dev && c.a[1] === pid) || (c.b[0] === dev && c.b[1] === pid); })[0];
      if (!p || !cb) return 0; return Math.min(p.nic, C.capacidadeCabo(cb.tipo, cb.comprimento).taxa);
    }
    segs.forEach(function (s) {
      var rs = s.filter(function (e) { return por[e.dev]; });
      for (var i = 0; i < rs.length; i++) for (var j = i + 1; j < rs.length; j++) {
        if (rs[i].dev === rs[j].dev) continue;
        var ta = taxaPorta(rs[i].dev, rs[i].porta), tb = taxaPorta(rs[j].dev, rs[j].porta), tx = Math.min(ta, tb); if (tx <= 0) continue;
        var a = rs[i].dev, b = rs[j].dev, id = a < b ? a + '|' + b : b + '|' + a;
        if (!arestas[id] || arestas[id].taxa < tx) arestas[id] = { id: id, a: a, b: b, taxa: tx, custo: custoDe(tx) };
      }
    });
    return { titulo: 'Minha rede', nos: nos, arestas: Object.keys(arestas).map(function (k) { return arestas[k]; }) };
  }
  function vizinhos(g, n, caidas) {
    var r = {}; g.arestas.forEach(function (e) { if (caidas && caidas.indexOf(e.id) >= 0) return; if (e.a === n) r[e.b] = e.custo; else if (e.b === n) r[e.a] = e.custo; }); return r;
  }
  function f(x) { return x === INF ? '∞' : String(x); }
  function nome(g, id) { var n = g.nos.filter(function (x) { return x.id === id; })[0]; return n ? n.nome : id; }

  /* Dijkstra (estado de enlace): cada passo escolhe o nó de menor custo ainda fora de N'. */
  function dijkstra(g, origem, caidas) {
    var viz = {}, D = {}, P = {}, N = [origem], passos = [], tabela = {};
    g.nos.forEach(function (n) { viz[n.id] = vizinhos(g, n.id, caidas); });
    g.nos.forEach(function (n) { if (n.id === origem) { D[n.id] = 0; P[n.id] = null; } else if (viz[origem][n.id] !== undefined) { D[n.id] = viz[origem][n.id]; P[n.id] = origem; } else { D[n.id] = INF; P[n.id] = null; } });
    function foto(titulo, texto, esc) { passos.push({ titulo: titulo, texto: texto, N: N.slice(), D: JSON.parse(JSON.stringify(D, function (k, v) { return v === INF ? '∞' : v; })), P: Object.assign({}, P), escolhido: esc || null }); }
    foto('Início', 'Origem: ' + nome(g, origem) + '. N\' (nós já resolvidos) = {' + nome(g, origem) + '}. Custo até os vizinhos diretos = custo do enlace; até os demais = ∞.');
    while (N.length < g.nos.length) {
      var melhor = null; g.nos.forEach(function (n) { if (N.indexOf(n.id) < 0 && D[n.id] !== INF && (melhor === null || D[n.id] < D[melhor])) melhor = n.id; });
      if (melhor === null) { foto('Fim', 'Os nós restantes não são alcançáveis (custo ∞): não existe caminho até eles.'); break; }
      N.push(melhor); var muda = [];
      Object.keys(viz[melhor]).forEach(function (v) { if (N.indexOf(v) >= 0) return; var novo = D[melhor] + viz[melhor][v]; if (novo < D[v]) { D[v] = novo; P[v] = melhor; muda.push(nome(g, v) + ' agora custa ' + novo + ' passando por ' + nome(g, melhor)); } });
      foto('Passo ' + (N.length - 1), 'Entre os que faltam, o mais barato é ' + nome(g, melhor) + ' (custo ' + D[melhor] + '). Entra em N\'. ' + (muda.length ? 'Atualizações: ' + muda.join('; ') + '.' : 'Nenhum custo melhorou.'), melhor);
    }
    g.nos.forEach(function (n) {
      if (n.id === origem) return; var salto = n.id; while (P[salto] !== null && P[salto] !== undefined && P[salto] !== origem) salto = P[salto];
      tabela[n.id] = { custo: D[n.id], via: D[n.id] === INF ? null : salto };
    });
    if (passos.length && N.length === g.nos.length) foto('Fim', 'Todos os nós foram resolvidos. A tabela de encaminhamento de ' + nome(g, origem) + ' guarda, para cada destino, o primeiro salto do melhor caminho.');
    return { passos: passos, tabela: tabela, origem: origem };
  }

  /* Vetor de distância (Bellman-Ford distribuído), rodada a rodada. Opcional: horizonte dividido e envenenamento reverso. */
  function vetor(g, opc) {
    opc = opc || {}; var falha = opc.falha || null, caidas = [], T = {}, rodadas = [], ids = g.nos.map(function (n) { return n.id; });
    function iniciar() { ids.forEach(function (x) { T[x] = {}; ids.forEach(function (y) { T[x][y] = { custo: x === y ? 0 : INF, via: x === y ? x : null }; }); }); }
    function anuncio(v, para, y) { /* o que v diz a `para` sobre o destino y */
      var t = T[v][y]; if (opc.envenenamento && t.via === para && y !== v) return INF; if (opc.horizonte && t.via === para && y !== v) return null; return t.custo;
    }
    function rodada(rot, comentario) {
      var N = {}, mudou = []; ids.forEach(function (x) { N[x] = {}; var vz = vizinhos(g, x, caidas);
        ids.forEach(function (y) {
          if (x === y) { N[x][y] = { custo: 0, via: x }; return; }
          var m = INF, via = null;
          Object.keys(vz).forEach(function (v) { var a = anuncio(v, x, y); if (a === null || a === INF) return; var c = vz[v] + a; if (c < m) { m = c; via = v; } });
          if (m >= INFINITO_RIP) { m = INF; via = null; }
          N[x][y] = { custo: m, via: via };
          if (N[x][y].custo !== T[x][y].custo) mudou.push(nome(g, x) + '→' + nome(g, y) + ': ' + f(T[x][y].custo) + ' vira ' + f(m));
        }); });
      T = N; var snap = {}; ids.forEach(function (x) { snap[x] = {}; ids.forEach(function (y) { snap[x][y] = { custo: f(T[x][y].custo), via: T[x][y].via }; }); });
      rodadas.push({ titulo: rot, texto: comentario + (mudou.length ? ' Mudanças: ' + mudou.slice(0, 14).join('; ') + (mudou.length > 14 ? '…' : '') + '.' : ' Nada mudou: convergiu.'), tabelas: snap, mudou: mudou.length });
      return mudou.length;
    }
    iniciar();
    rodadas.push({ titulo: 'Início', texto: 'Cada roteador só conhece a si mesmo (custo 0). Todo o resto é ∞. A cada rodada os vizinhos trocam seus vetores e cada um recalcula: D(x,y) = menor de custo(x,v) + D(v,y).', tabelas: (function () { var s = {}; ids.forEach(function (x) { s[x] = {}; ids.forEach(function (y) { s[x][y] = { custo: f(T[x][y].custo), via: T[x][y].via }; }); }); return s; })(), mudou: 0 });
    var n = 0; while (n < 30 && rodada('Rodada ' + (++n), 'Os vizinhos trocaram vetores.')) { /* até convergir */ }
    var infinito = false;
    if (falha) {
      caidas = [falha]; var ar = g.arestas.filter(function (e) { return e.id === falha; })[0];
      rodadas.push({ titulo: 'Falha', texto: 'O enlace ' + (ar ? nome(g, ar.a) + '–' + nome(g, ar.b) : falha) + ' caiu. Cada ponta percebe e passa a considerá-lo ∞. ' + (opc.envenenamento ? 'Envenenamento reverso ligado.' : opc.horizonte ? 'Horizonte dividido ligado.' : 'Horizonte dividido DESLIGADO: os roteadores podem se enganar um ao outro.'), tabelas: rodadas[rodadas.length - 1].tabelas, mudou: 0 });
      var k = 0, maxC = 0; while (k < 24) { k++; var ch = rodada('Após a falha, rodada ' + k, 'Os vizinhos trocaram vetores de novo.'); ids.forEach(function (x) { ids.forEach(function (y) { if (T[x][y].custo !== INF && T[x][y].custo > maxC) maxC = T[x][y].custo; }); }); if (!ch) break; }
      infinito = k > 4 && maxC >= 4; rodadas[rodadas.length - 1].texto += infinito ? ' Os custos subiram de 1 em 1 a cada rodada: é a CONTAGEM ATÉ O INFINITO (aqui o infinito é ' + INFINITO_RIP + ').' : '';
    }
    return { rodadas: rodadas, contagemInfinito: infinito, infinito: INFINITO_RIP };
  }

  /* OSPF simplificado: Hello (vizinhos), inundação de LSAs até todos terem o mesmo banco de dados, depois SPF (Dijkstra) em cada roteador. */
  function ospf(g, caidas) {
    var ids = g.nos.map(function (n) { return n.id; }), passos = [], viz = {}, bd = {};
    ids.forEach(function (x) { viz[x] = vizinhos(g, x, caidas); bd[x] = {}; bd[x][x] = viz[x]; });
    function lista(o) { return Object.keys(o).map(function (k) { return nome(g, k); }).join(', ') || '—'; }
    passos.push({ titulo: 'Hello', texto: 'Cada roteador manda pacotes Hello pelas interfaces. Quem responde vira VIZINHO. ' + ids.map(function (x) { return nome(g, x) + ': ' + lista(viz[x]); }).join(' · ') + '.', bd: tam(bd), tabela: null });
    function tam(b) { var o = {}; ids.forEach(function (x) { o[x] = Object.keys(b[x]).map(function (k) { return nome(g, k); }); }); return o; }
    var r = 0, mudou = true; while (mudou && r < 20) {
      mudou = false; r++; var novo = {}; ids.forEach(function (x) { novo[x] = Object.assign({}, bd[x]); });
      ids.forEach(function (x) { Object.keys(viz[x]).forEach(function (v) { Object.keys(bd[x]).forEach(function (o) { if (!novo[v][o]) { novo[v][o] = bd[x][o]; mudou = true; } }); }); });
      bd = novo;
      passos.push({ titulo: 'Inundação ' + r, texto: 'Cada roteador repassa aos vizinhos os LSAs (anúncios do estado dos enlaces) que conhece. ' + (mudou ? 'Os bancos de dados crescem: ' : 'Ninguém aprendeu nada novo: ') + ids.map(function (x) { return nome(g, x) + ' tem ' + Object.keys(bd[x]).length + ' de ' + ids.length; }).join(', ') + '.', bd: tam(bd), tabela: null });
    }
    var tabelas = {}; ids.forEach(function (x) { tabelas[x] = dijkstra(g, x, caidas).tabela; });
    passos.push({ titulo: 'SPF', texto: 'Todos têm o MESMO mapa da rede (o LSDB). Cada um roda Dijkstra sozinho com ele como origem e monta a própria tabela de rotas. Como o mapa é igual, as rotas são coerentes e não há contagem até o infinito.', bd: tam(bd), tabela: tabelas });
    return { passos: passos, tabelas: tabelas };
  }
  BC.roteamento = { exemplo: exemplo, linha: linha, deProjeto: deProjeto, dijkstra: dijkstra, vetor: vetor, ospf: ospf, custoDe: custoDe, REFERENCIA: REFERENCIA, INFINITO_RIP: INFINITO_RIP };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
