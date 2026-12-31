/* Estado de cada ponta de cabo (cor + forma + texto) e estilo de cada tipo de cabo (linha). Sem depender do desenho:
   as vistas Lógica, Tempo e Planta e o painel usam estas mesmas funções, para o aluno ver sempre o mesmo código.
   Estado: ok (círculo, verde), espera (triângulo, laranja), erro (quadrado, vermelho), caido (triângulo invertido, roxo). */
(function (global) {
  'use strict';
  var BC = global.BC = global.BC || {};
  var ESTADOS = {
    ok: { id: 'ok', forma: 'circulo', cor: 'var(--estado-ok)', nome: 'Enlace estabelecido', dica: 'Cabo ligado e enlace funcionando.' },
    espera: { id: 'espera', forma: 'triangulo', cor: 'var(--estado-espera)', nome: 'Ligado, enlace ainda não funcional', dica: 'O cabo está ligado, mas o equipamento da outra ponta está desligado ou ainda não respondeu.' },
    erro: { id: 'erro', forma: 'quadrado', cor: 'var(--estado-erro)', nome: 'Erro no cabo', dica: 'Cabo errado para esta ligação ou comprimento acima do alcance.' },
    caido: { id: 'caido', forma: 'invertido', cor: 'var(--estado-caido)', nome: 'Cabo caído', dica: 'O cabo foi desconectado (falha simulada).' }
  };
  var ORDEM = ['ok', 'espera', 'erro', 'caido'];

  /* sim (opcional): { caidos: {idCabo: true}, desligados: {idDisp: true} }, vindo da simulação. */
  function pontas(proj, c, sim) {
    var cat = BC.catalogo, da = proj.dispositivos.filter(function (d) { return d.id === c.a[0]; })[0], db = proj.dispositivos.filter(function (d) { return d.id === c.b[0]; })[0];
    sim = sim || {};
    var cap = cat.capacidadeCabo(c.tipo, c.comprimento), tp = cat.cabo(c.tipo) || {};
    var errado = da && db && cat.caboErrado ? cat.caboErrado(c.tipo, da.tipo, db.tipo) : false;
    var motivo = '', e = 'ok';
    if (errado) { e = 'erro'; motivo = 'Cabo crossover entre equipamentos de classes diferentes: use um cabo direto.'; }
    else if (cap.perdaErro > 0) { e = 'erro'; motivo = 'O cabo de ' + c.comprimento + ' m passa do alcance de ' + tp.alcance + ' m' + (cap.perdaErro >= 1 ? ': sem sinal.' : ': o enlace cai para 100 Mb/s com perdas.'); }
    var r = { cabo: c.id, a: { disp: c.a[0], estado: e, motivo: motivo }, b: { disp: c.b[0], estado: e, motivo: motivo } };
    if (sim.caidos && sim.caidos[c.id]) { r.a.estado = r.b.estado = 'caido'; r.a.motivo = r.b.motivo = 'Cabo derrubado pela simulação.'; }
    else if (e === 'ok') {
      var offA = sim.desligados && sim.desligados[c.a[0]], offB = sim.desligados && sim.desligados[c.b[0]];
      if (offB) { r.a.estado = 'espera'; r.a.motivo = (db ? db.nome : 'O outro equipamento') + ' está desligado.'; r.b.estado = 'espera'; r.b.motivo = (db ? db.nome : 'O equipamento') + ' está desligado.'; }
      if (offA) { r.b.estado = 'espera'; r.b.motivo = (da ? da.nome : 'O outro equipamento') + ' está desligado.'; r.a.estado = 'espera'; r.a.motivo = (da ? da.nome : 'O equipamento') + ' está desligado.'; }
    }
    return r;
  }

  /* Estilo da linha de cada tipo de cabo: reta (direto), tracejada (crossover), vazada (fibra), grossa pontilhada (coaxial), pontilhada (WAN). */
  function estiloCabo(tipoId) {
    var t = BC.catalogo.cabo(tipoId) || {};
    if (t.cruzado) return { id: 'cruzado', nome: 'crossover (tracejada)', traco: '10 6', largura: 1, vazada: false, curto: 'Cruz.' };
    if (t.wan) return { id: 'wan', nome: 'WAN (pontilhada)', traco: '1 8', largura: 1.6, vazada: false, curto: 'WAN', redondo: true };
    if (t.meio === 'fibra') return { id: 'fibra', nome: 'fibra (linha vazada)', traco: '', largura: 2.2, vazada: true, curto: 'Fibra' };
    if (t.meio === 'coaxial') return { id: 'coaxial', nome: 'coaxial (linha grossa com pontos)', traco: '', largura: 2.4, pontos: true, curto: 'Coax' };
    return { id: 'direto', nome: 'par trançado direto (reta)', traco: '', largura: 1, vazada: false, curto: (t.nome || tipoId || '').split(' ')[0] };
  }

  /* Desenha o marcador (forma + cor) numa ponta. mk(tag, atributos, pai) cria elementos SVG. */
  function marcador(mk, pai, x, y, estado, titulo, escala) {
    var st = ESTADOS[estado] || ESTADOS.ok, r = 8, g = mk('g', { 'class': 'ponta ponta-' + st.id, 'data-estado': st.id }, pai), a = { fill: st.cor, stroke: 'var(--painel)', 'stroke-width': 2.2, 'stroke-linejoin': 'round' }, f;
    if (st.forma === 'circulo') f = mk('circle', Object.assign({ cx: x, cy: y, r: r }, a), g);
    else if (st.forma === 'quadrado') f = mk('rect', Object.assign({ x: x - r + 1, y: y - r + 1, width: 2 * r - 2, height: 2 * r - 2 }, a), g);
    else if (st.forma === 'triangulo') f = mk('polygon', Object.assign({ points: x + ',' + (y - r - 1) + ' ' + (x + r + 1) + ',' + (y + r - 1) + ' ' + (x - r - 1) + ',' + (y + r - 1) }, a), g);
    else f = mk('polygon', Object.assign({ points: x + ',' + (y + r + 1) + ' ' + (x + r + 1) + ',' + (y - r + 1) + ' ' + (x - r - 1) + ',' + (y - r + 1) }, a), g);
    if (escala) { g.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' + escala + ') translate(' + (-x) + ' ' + (-y) + ')'); }
    var t = mk('title', {}, f); t.textContent = (titulo ? titulo + ': ' : '') + st.nome;
    return g;
  }

  /* Posição da ponta: a meia distância da borda do ícone, em direção ao outro equipamento. */
  function posicaoPonta(de, para, tam) {
    var dx = para.x - de.x, dy = para.y - de.y, dist = Math.hypot(dx, dy) || 1, k = Math.min(tam / 2 + 12, dist * 0.3);
    return { x: de.x + dx / dist * k, y: de.y + dy / dist * k };
  }

  /* Texto curto para leitores de tela e para o painel. */
  function texto(estado) { var st = ESTADOS[estado] || ESTADOS.ok; return st.nome; }

  BC.estadoCabo = { ESTADOS: ESTADOS, ORDEM: ORDEM, pontas: pontas, estiloCabo: estiloCabo, marcador: marcador, posicaoPonta: posicaoPonta, texto: texto };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
