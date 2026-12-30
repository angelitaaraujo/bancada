/* Eletrocalhas, identificação, conferência pela norma e lista de materiais da Planta (sem DOM). */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  var SECOES = { '100x50': { l: 100, a: 50 }, '200x50': { l: 200, a: 50 }, '300x75': { l: 300, a: 75 } };
  var DIAMETRO = { cat5e: 5.0, cat6: 6.0, cat6a: 7.5, 'fibra-multi': 3.0, 'fibra-mono': 3.0 };
  var OCUPACAO_MAX = 0.4;
  var NORMAS = {
    nbr: { id: 'nbr', nome: 'ABNT NBR 14565', termos: 'enlace permanente (até 90 m) + cordões (até 10 m); cordão de equipamento e cordão da área de trabalho; ponto de distribuição/consolidação' },
    ambas: { id: 'ambas', nome: 'ABNT NBR 14565 e ANSI/TIA-568', termos: 'termos equivalentes (NBR = TIA): enlace permanente = permanent link; cordão de equipamento = equipment cord; cordão da área de trabalho = work area cord; distribuidor de piso = horizontal cross-connect' },
    tia: { id: 'tia', nome: 'ANSI/TIA-568', termos: 'permanent link (até 90 m) + patch cords (até 10 m); equipment cord e work area cord; horizontal cross-connect' }
  };
  function area(tipo) { var d = DIAMETRO[tipo] || 6; return Math.PI * d * d / 4; }
  function distSeg(p, a, b) {
    var dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }
  function pontosCabo(planta, c) { var pc = planta.cabos[c.id], a = planta.pos[c.a[0]], b = planta.pos[c.b[0]]; if (!pc || !a || !b) return null; return [a].concat(pc.caminho || [], [b]); }
  /* metros do caminho horizontal que ficam a até `raio` m da calha */
  function metrosPerto(pts, calha, raio) {
    var tot = 0, passo = 0.25;
    for (var i = 1; i < pts.length; i++) {
      var L = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y), n = Math.max(1, Math.ceil(L / passo));
      for (var k = 0; k < n; k++) { var f = (k + 0.5) / n, q = { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f }; if (distSeg(q, { x: calha.x1, y: calha.y1 }, { x: calha.x2, y: calha.y2 }) <= raio) tot += L / n; }
    }
    return tot;
  }
  /* Ocupação de cada eletrocalha: soma das seções dos cabos que correm junto dela (pelo teto). */
  function usoCalhas(planta, projeto) {
    return (planta.calhas || []).map(function (ca) {
      var sec = SECOES[ca.secao] || SECOES['100x50'], usados = [], soma = 0;
      projeto.cabos.forEach(function (c) {
        var pc = planta.cabos[c.id], pts = pontosCabo(planta, c); if (!pts || pc.modo === 'rodape') return;
        if (metrosPerto(pts, ca, 0.5) >= 1) { usados.push(c); soma += area(c.tipo); }
      });
      var total = sec.l * sec.a, pct = soma / total;
      return { calha: ca, cabos: usados, areaUsada: soma, areaTotal: total, pct: pct, status: pct > OCUPACAO_MAX ? 'excedido' : pct > OCUPACAO_MAX * 0.75 ? 'atenção' : 'ok', comprimento: Math.hypot(ca.x2 - ca.x1, ca.y2 - ca.y1) };
    });
  }
  /* Identificação automática C01, C02... para os cabos traçados que ainda não têm rótulo. */
  function gerarRotulos(planta, projeto) {
    var n = 0; Object.keys(planta.cabos).forEach(function (k) { var m = /^C(\d+)$/.exec(planta.cabos[k].rotulo || ''); if (m) n = Math.max(n, +m[1]); });
    projeto.cabos.forEach(function (c) { var pc = planta.cabos[c.id]; if (pc && !pc.rotulo) { n++; pc.rotulo = 'C' + (n < 10 ? '0' : '') + n; } });
  }
  function conferir(planta, projeto, normaId) {
    var N = NORMAS[normaId] || NORMAS.ambas, r = [], P = BC.plantas, sem = [];
    projeto.cabos.forEach(function (c) {
      var pc = planta.cabos[c.id], a = projeto.dispositivos.filter(function (d) { return d.id === c.a[0]; })[0], b = projeto.dispositivos.filter(function (d) { return d.id === c.b[0]; })[0], nome = a.nome + ' ⇄ ' + b.nome, cat = BC.catalogo.cabo(c.tipo);
      if (!pc) { sem.push(nome); return; }
      var cob = !cat || cat.meio === 'cobre';
      if (cob) {
        var av = P.conferir({ permanente: pc.permanente, cordoes: pc.cordoes, total: pc.total });
        if (av.length) av.forEach(function (m) { r.push({ ok: false, msg: nome + ': ' + m }); }); else r.push({ ok: true, msg: nome + ': ' + pc.total.toFixed(1) + ' m no total, permanente ' + pc.permanente.toFixed(1) + ' m. Dentro dos limites ' + (N.id === 'ambas' ? 'das normas ' : 'da ') + N.nome + '.' });
      } else if (cat && pc.total > cat.alcance) r.push({ ok: false, msg: nome + ': ' + pc.total.toFixed(0) + ' m passa do alcance da ' + cat.nome.toLowerCase() + ' (' + cat.alcance + ' m).' });
    });
    if (sem.length) r.push({ ok: false, msg: 'Cabos ainda sem caminho traçado na planta: ' + sem.join(', ') + '.' });
    usoCalhas(planta, projeto).forEach(function (u) {
      var t = u.calha.nome + ' (' + u.calha.secao + ' mm): ' + (u.pct * 100).toFixed(0) + '% ocupada, ' + u.cabos.length + ' cabo(s). ';
      r.push({ ok: u.status !== 'excedido', msg: u.status === 'excedido' ? t + 'Passou de 40%: use uma calha maior ou divida os cabos.' : t + 'Dentro do recomendado (até 40%).' });
    });
    var rot = {}, dup = [], faltam = 0;
    projeto.cabos.forEach(function (c) { var pc = planta.cabos[c.id]; if (!pc) return; if (!pc.rotulo) { faltam++; return; } if (rot[pc.rotulo]) dup.push(pc.rotulo); rot[pc.rotulo] = 1; });
    if (faltam) r.push({ ok: false, msg: faltam + ' cabo(s) sem identificação. Use "Gerar identificação": os dois lados do cabo levam o mesmo rótulo.' });
    if (dup.length) r.push({ ok: false, msg: 'Rótulos repetidos: ' + dup.join(', ') + '. Cada cabo precisa de um rótulo só dele.' });
    if (!faltam && !dup.length && Object.keys(planta.cabos).length) r.push({ ok: true, msg: 'Todos os cabos traçados estão identificados e sem repetição.' });
    var temSwitch = projeto.dispositivos.some(function (d) { return d.tipo === 'switch'; });
    if (temSwitch && !(planta.infra || []).some(function (i) { return i.tipo === 'rack'; })) r.push({ ok: false, msg: 'Há switch mas nenhum rack na planta. Coloque o rack (ou patch panel) na sala de equipamentos.' });
    return r;
  }
  function lista(planta, projeto, precos) {
    var L = {}, aviso = [];
    function soma(id, qtd, extra) { if (!qtd) return; L[id] = L[id] || { id: id, qtd: 0, nota: '' }; L[id].qtd += qtd; if (extra) L[id].nota = extra; }
    var utp = 0, estimados = 0, ptos = 0, fib = 0;
    projeto.cabos.forEach(function (c) {
      var pc = planta.cabos[c.id], m = pc ? pc.total : c.comprimento, cat = BC.catalogo.cabo(c.tipo); if (!pc) estimados++;
      if (cat && cat.meio === 'fibra') { soma(c.tipo, Math.ceil(m)); soma('conector-lc', 2); fib++; }
      else { soma('cabo-' + c.tipo, Math.ceil(m)); soma('conector-rj45', 2); ptos++; if (pc && pc.cordoes > 0) soma('patch-cord', 2); }
    });
    if (ptos) { soma('keystone', ptos); soma('patch-panel', Math.ceil(ptos / 24)); }
    var tom = (planta.infra || []).filter(function (i) { return i.tipo === 'tomada'; }).length; soma('caixa-tomada', tom || ptos);
    soma('rack', (planta.infra || []).filter(function (i) { return i.tipo === 'rack'; }).length);
    (planta.calhas || []).forEach(function (ca) { soma('calha-' + ca.secao, Math.ceil(Math.hypot(ca.x2 - ca.x1, ca.y2 - ca.y1))); });
    if (estimados) aviso.push(estimados + ' cabo(s) sem caminho traçado entram com o comprimento da vista Lógica.');
    var linhas = Object.keys(L).map(function (k) { var pr = precos.itens[k] || { nome: k, unidade: 'un', preco: 0 }, it = L[k]; return { id: k, item: pr.nome, unidade: pr.unidade, qtd: it.qtd, preco: pr.preco, total: it.qtd * pr.preco }; });
    var total = linhas.reduce(function (a, x) { return a + x.total; }, 0);
    return { linhas: linhas, total: total, aviso: aviso, semestre: precos.semestre, data: precos.data };
  }
  function csv(l) {
    function n(x) { return String(x).replace('.', ','); }
    return '\ufeffitem;unidade;quantidade;preco unitario (R$);total (R$)\r\n' + l.linhas.map(function (x) { return [x.item, x.unidade, x.qtd, n(x.preco.toFixed(2)), n(x.total.toFixed(2))].join(';'); }).join('\r\n') + '\r\n;;;total;' + n(l.total.toFixed(2)) + '\r\n';
  }
  BC.materiais = { SECOES: SECOES, NORMAS: NORMAS, area: area, usoCalhas: usoCalhas, gerarRotulos: gerarRotulos, conferir: conferir, lista: lista, csv: csv, OCUPACAO_MAX: OCUPACAO_MAX };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
