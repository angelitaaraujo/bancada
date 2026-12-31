/* Vista Planta: planta baixa em metros, equipamentos, tomadas/rack/patch panel, traçado e medição de cabos. */
(function () {
  'use strict';
  var BC = window.BC, NS = 'http://www.w3.org/2000/svg';
  function s(tag, attrs, pai) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (pai) pai.appendChild(e); return e; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fm(n) { return (Math.round(n * 10) / 10).toLocaleString('pt-BR') + ' m'; }
  var INFRA = { tomada: { nome: 'Tomada de rede', sigla: 'T', w: 0.5, h: 0.5 }, rack: { nome: 'Rack', sigla: 'R', w: 0.9, h: 0.9 }, patch: { nome: 'Patch panel', sigla: 'PP', w: 1.1, h: 0.4 } };

  BC.planta = {
    criar: function (ctx) {
      var modelo = ctx.modelo, area = ctx.area, ativo = false, modo = null, trace = null, calib = null, sel = null, view = null, passoAtual = 0, ultimaTecla = 0;
      var svg = s('svg', { 'class': 'planta-svg', role: 'group', 'aria-label': 'Planta baixa. Tab percorre os equipamentos; as setas movem o item em foco (Shift move 1 m).', preserveAspectRatio: 'xMidYMid meet' });
      var gFundo = s('g', {}, svg), gParedes = s('g', { 'aria-hidden': 'true' }, svg), gMoveis = s('g', { 'aria-hidden': 'true' }, svg), gCalhas = s('g', { 'aria-hidden': 'true' }, svg), gCabos = s('g', { 'aria-hidden': 'true' }, svg), gInfra = s('g', {}, svg), gDisp = s('g', {}, svg), gPrev = s('g', { 'aria-hidden': 'true', 'pointer-events': 'none' }, svg);
      area.insertBefore(svg, area.firstChild);
      var ui = document.createElement('section'); ui.id = 'planta-ui'; ui.className = 'planta-ui'; ui.hidden = true; ui.setAttribute('aria-label', 'Controles da planta');
      ctx.corpo.insertBefore(ui, ctx.corpo.firstChild);
      function P() { return modelo.projeto.planta; }
      function d(id) { return modelo.dispositivo(id); }
      function tela(ev) { var pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; var m = svg.getScreenCTM(); if (!m) return { x: 0, y: 0 }; var r = pt.matrixTransform(m.inverse()); return { x: r.x, y: r.y }; }
      function r1(n) { return Math.round(n * 100) / 100; }

      /* ----- tamanho da área ----- */
      function dims() { var p = P(); if (p.fundo) return { w: p.fundo.larguraPx * p.fundo.mPorPx, h: p.fundo.alturaPx * p.fundo.mPorPx }; return { w: p.largura, h: p.altura }; }
      function ajustar() { var dm = dims(); view = { x: -1, y: -1, w: dm.w + 2, h: dm.h + 3 }; aplicarView(); }
      function aplicarView() { svg.setAttribute('viewBox', view.x + ' ' + view.y + ' ' + view.w + ' ' + view.h); }
      function zoom(f, cx, cy) { if (cx === undefined) { cx = view.x + view.w / 2; cy = view.y + view.h / 2; } view = { x: cx - (cx - view.x) / f, y: cy - (cy - view.y) / f, w: view.w / f, h: view.h / f }; aplicarView(); }

      /* ----- desenho ----- */
      function render() {
        if (!ativo) return; var p = P(); if (!p) return;
        BC.plantas.posicionarFaltantes(p, modelo.projeto.dispositivos);
        [gFundo, gParedes, gMoveis, gCalhas, gCabos, gInfra, gDisp].forEach(function (g) { while (g.firstChild) g.removeChild(g.firstChild); });
        var dm = dims();
        if (p.fundo) s('image', { href: p.fundo.url, x: 0, y: 0, width: dm.w, height: dm.h, preserveAspectRatio: 'none', opacity: 0.85 }, gFundo);
        else {
          s('rect', { x: 0, y: 0, width: dm.w, height: dm.h, fill: 'var(--painel)', stroke: 'none' }, gFundo);
          for (var gx = 1; gx < dm.w; gx++) s('line', { x1: gx, y1: 0, x2: gx, y2: dm.h, stroke: 'var(--borda)', 'stroke-width': gx % 5 === 0 ? 0.04 : 0.015 }, gFundo);
          for (var gy = 1; gy < dm.h; gy++) s('line', { x1: 0, y1: gy, x2: dm.w, y2: gy, stroke: 'var(--borda)', 'stroke-width': gy % 5 === 0 ? 0.04 : 0.015 }, gFundo);
        }
        if (!p.fundo) {
          (p.moveis || []).forEach(function (m) { s('rect', { x: m.x, y: m.y, width: m.w, height: m.h, fill: 'var(--bg)', stroke: 'var(--borda)', 'stroke-width': 0.05 }, gMoveis); if (m.w >= 1.4) { var t = s('text', { x: m.x + m.w / 2, y: m.y + m.h / 2 + 0.13, 'text-anchor': 'middle', 'font-size': 0.34, fill: 'var(--texto)' }, gMoveis); t.textContent = m.nome; } });
          (p.portas || []).forEach(function (o) {
            var h = o.eixo === 'h'; s('rect', { x: h ? o.x : o.x - 0.12, y: h ? o.y - 0.12 : o.y, width: h ? o.w : 0.24, height: h ? 0.24 : o.w, fill: 'var(--painel)', stroke: 'none' }, gParedes);
            s('path', { d: h ? 'M ' + o.x + ' ' + o.y + ' A ' + o.w + ' ' + o.w + ' 0 0 0 ' + (o.x + o.w) + ' ' + (o.y - o.w) : 'M ' + o.x + ' ' + o.y + ' A ' + o.w + ' ' + o.w + ' 0 0 1 ' + (o.x + o.w) + ' ' + (o.y + o.w), fill: 'none', stroke: 'var(--texto)', 'stroke-width': 0.04, 'stroke-dasharray': '0.12 0.1' }, gParedes);
          });
          (p.paredes || []).forEach(function (w) { s('line', { x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, stroke: 'var(--texto)', 'stroke-width': 0.2, 'stroke-linecap': 'square' }, gParedes); });
          (p.portas || []).forEach(function (o) { var h = o.eixo === 'h'; s('rect', { x: h ? o.x : o.x - 0.13, y: h ? o.y - 0.13 : o.y, width: h ? o.w : 0.26, height: h ? 0.26 : o.w, fill: 'var(--painel)', stroke: 'none' }, gParedes); });
        }
        /* régua de 5 m */
        var rg = s('g', { 'aria-hidden': 'true' }, gParedes); s('line', { x1: 0, y1: dm.h + 0.6, x2: 5, y2: dm.h + 0.6, stroke: 'var(--texto)', 'stroke-width': 0.08 }, rg); var rt = s('text', { x: 2.5, y: dm.h + 1.2, 'text-anchor': 'middle', 'font-size': 0.5, fill: 'var(--texto)' }, rg); rt.textContent = '5 m';
        /* eletrocalhas */
        var usos = BC.materiais.usoCalhas(p, modelo.projeto);
        usos.forEach(function (u) {
          var ca = u.calha, esp = ca.secao === '300x75' ? 0.45 : ca.secao === '200x50' ? 0.32 : 0.22;
          s('line', { x1: ca.x1, y1: ca.y1, x2: ca.x2, y2: ca.y2, stroke: 'var(--borda)', 'stroke-width': esp, 'stroke-linecap': 'butt', opacity: 0.9 }, gCalhas);
          s('line', { x1: ca.x1, y1: ca.y1, x2: ca.x2, y2: ca.y2, stroke: 'var(--texto)', 'stroke-width': esp * 0.35, 'stroke-dasharray': '0.25 0.25', 'stroke-linecap': 'butt' }, gCalhas);
          var mx = (ca.x1 + ca.x2) / 2, my = (ca.y1 + ca.y2) / 2, t = s('text', { x: mx, y: my - esp - 0.1, 'text-anchor': 'middle', 'font-size': 0.34, 'font-weight': 700, fill: 'var(--texto)', stroke: 'var(--painel)', 'stroke-width': 0.1, 'paint-order': 'stroke' }, gCalhas);
          t.textContent = ca.nome + ' · ' + Math.round(u.pct * 100) + '%' + (u.status === 'excedido' ? ' ✕ cheia' : u.status === 'atenção' ? ' ⚠' : '');
        });
        /* cabos traçados */
        modelo.projeto.cabos.forEach(function (c) { var pc = p.cabos[c.id]; if (!pc) return; desenharCabo(c, pc.caminho || [], pc.modo, pc.total, false, pc.rotulo); });
        if (trace) { var c0 = modelo.cabo(trace.caboId); if (c0) desenharCabo(c0, trace.pontos, trace.modo, null, true); }
        /* infraestrutura */
        (p.infra || []).forEach(function (it) {
          var inf = INFRA[it.tipo], g = s('g', { 'data-pid': 'i:' + it.id, transform: 'translate(' + it.x + ' ' + it.y + ')', tabindex: 0, role: 'button', 'aria-label': it.nome + ' (' + inf.nome + ') em x ' + r1(it.x) + ' m, y ' + r1(it.y) + ' m. Setas movem.', 'class': 'pl-item' + (sel === 'i:' + it.id ? ' sel' : '') }, gInfra);
          s('rect', { x: -inf.w / 2, y: -inf.h / 2, width: inf.w, height: inf.h, rx: 0.06, fill: 'var(--bg)', stroke: 'var(--destaque)', 'stroke-width': sel === 'i:' + it.id ? 0.12 : 0.07 }, g);
          var tx = s('text', { x: 0, y: 0.15, 'text-anchor': 'middle', 'font-size': 0.42, 'font-weight': 700, fill: 'var(--texto)' }, g); tx.textContent = inf.sigla;
          var nm = s('text', { x: 0, y: inf.h / 2 + 0.45, 'text-anchor': 'middle', 'font-size': 0.34, fill: 'var(--texto)', stroke: 'var(--painel)', 'stroke-width': 0.1, 'paint-order': 'stroke' }, g); nm.textContent = it.nome;
        });
        /* equipamentos */
        modelo.projeto.dispositivos.forEach(function (dv) {
          var ps = p.pos[dv.id]; if (!ps || dv.trava === 'oculto') return;
          var g = s('g', { 'data-pid': 'd:' + dv.id, transform: 'translate(' + ps.x + ' ' + ps.y + ')', tabindex: 0, role: 'button', 'aria-label': dv.nome + ' na planta, x ' + r1(ps.x) + ' m, y ' + r1(ps.y) + ' m, a ' + BC.plantas.alturaDe(dv.tipo) + ' m do piso. Setas movem.', 'class': 'pl-item' + (sel === 'd:' + dv.id ? ' sel' : '') }, gDisp);
          s('rect', { x: -0.55, y: -0.55, width: 1.1, height: 1.1, rx: 0.12, fill: '#eef3f8', stroke: sel === 'd:' + dv.id ? 'var(--destaque)' : 'var(--borda)', 'stroke-width': sel === 'd:' + dv.id ? 0.1 : 0.04 }, g);
          var ic = s('svg', { x: -0.45, y: -0.45, width: 0.9, height: 0.9, viewBox: '0 0 48 48' }, g); ic.innerHTML = BC.icones.corpo[dv.tipo] || '';
          var nm = s('text', { x: 0, y: 1.05, 'text-anchor': 'middle', 'font-size': 0.4, 'font-weight': 600, fill: 'var(--texto)', stroke: 'var(--painel)', 'stroke-width': 0.12, 'paint-order': 'stroke' }, g); nm.textContent = dv.nome;
        });
        tabelaTexto(); preencherSelects();
      }
      function pontosDoCabo(c, caminho) { var p = P(), a = p.pos[c.a[0]], b = p.pos[c.b[0]]; if (!a || !b) return null; return [a].concat(caminho, [b]); }
      function desenharCabo(c, caminho, modoC, total, emTraco, rotulo) {
        var pts = pontosDoCabo(c, caminho); if (!pts) return;
        var d2 = pts.map(function (q, i) { return (i ? 'L ' : 'M ') + q.x + ' ' + q.y; }).join(' ');
        s('path', { d: d2, fill: 'none', stroke: 'var(--destaque)', 'stroke-width': emTraco ? 0.18 : 0.1, 'stroke-dasharray': modoC === 'rodape' ? '0.35 0.2' : (emTraco ? '0.3 0.15' : ''), 'stroke-linejoin': 'round' }, gCabos);
        var pe = BC.estadoCabo.pontas(modelo.projeto, c, null), pa0 = pts[0], pa1 = pts[1], pb0 = pts[pts.length - 1], pb1 = pts[pts.length - 2];
        function perto(p, q) { var dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, k = Math.min(0.9, d * 0.4); return { x: p.x + dx / d * k, y: p.y + dy / d * k }; }
        var ma = perto(pa0, pa1), mb = perto(pb0, pb1);
        BC.estadoCabo.marcador(s, gCabos, ma.x, ma.y, pe.a.estado, (modelo.dispositivo(c.a[0]) || {}).nome, 0.05); BC.estadoCabo.marcador(s, gCabos, mb.x, mb.y, pe.b.estado, (modelo.dispositivo(c.b[0]) || {}).nome, 0.05);
        if (emTraco) caminho.forEach(function (q, i) { s('circle', { cx: q.x, cy: q.y, r: 0.17, fill: 'var(--painel)', stroke: 'var(--destaque)', 'stroke-width': 0.07 }, gCabos); });
        if (total !== null && total !== undefined) { var m = pts[Math.floor(pts.length / 2)], mm = pts.length % 2 === 0 ? { x: (pts[pts.length / 2 - 1].x + pts[pts.length / 2].x) / 2, y: (pts[pts.length / 2 - 1].y + pts[pts.length / 2].y) / 2 } : m, w = 2.2;
          s('rect', { x: mm.x - w / 2, y: mm.y - 0.32, width: w, height: 0.5, rx: 0.1, fill: 'var(--painel)', stroke: 'var(--destaque)', 'stroke-width': 0.05 }, gCabos); var t = s('text', { x: mm.x, y: mm.y + 0.06, 'text-anchor': 'middle', 'font-size': 0.36, 'font-weight': 700, fill: 'var(--texto)' }, gCabos); t.textContent = (rotulo ? rotulo + ' · ' : '') + fm(total); }
      }
      function prever() {
        while (gPrev.firstChild) gPrev.removeChild(gPrev.firstChild);
        if (calib) calib.p.forEach(function (q) { s('circle', { cx: q.x, cy: q.y, r: 0.25, fill: 'var(--painel)', stroke: 'var(--destaque)', 'stroke-width': 0.1 }, gPrev); });
        if (calib && calib.p.length === 2) s('line', { x1: calib.p[0].x, y1: calib.p[0].y, x2: calib.p[1].x, y2: calib.p[1].y, stroke: 'var(--destaque)', 'stroke-width': 0.1, 'stroke-dasharray': '0.3 0.2' }, gPrev);
      }

      /* ----- tabela em texto (alternativa ao desenho) ----- */
      function tabelaTexto() {
        var alvo = ui.querySelector('#pl-tabela'); if (!alvo) return; var p = P(), h = '<table class="med"><caption class="ac-so-leitor">Posições e cabos da planta</caption><thead><tr><th scope="col">Item</th><th scope="col">x (m)</th><th scope="col">y (m)</th></tr></thead><tbody>';
        modelo.projeto.dispositivos.forEach(function (dv) { var q = p.pos[dv.id]; if (q) h += '<tr><td>' + esc(dv.nome) + '</td><td>' + r1(q.x) + '</td><td>' + r1(q.y) + '</td></tr>'; });
        (p.infra || []).forEach(function (it) { h += '<tr><td>' + esc(it.nome) + '</td><td>' + r1(it.x) + '</td><td>' + r1(it.y) + '</td></tr>'; });
        h += '</tbody></table><table class="med"><thead><tr><th scope="col">Cabo</th><th scope="col">Modo</th><th scope="col">Total</th><th scope="col">Permanente</th></tr></thead><tbody>';
        var n = 0; modelo.projeto.cabos.forEach(function (c) { var pc = p.cabos[c.id]; if (!pc) return; n++; var a = d(c.a[0]), b = d(c.b[0]); h += '<tr><td>' + esc(a.nome + ' ⇄ ' + b.nome) + '</td><td>' + (pc.modo === 'rodape' ? 'pelo rodapé' : 'pelo teto') + '</td><td>' + fm(pc.total) + '</td><td>' + fm(pc.permanente) + '</td></tr>'; });
        alvo.innerHTML = h + (n ? '' : '<tr><td colspan="4" class="suave">Nenhum cabo traçado ainda.</td></tr>') + '</tbody></table>';
      }

      /* ----- controles ----- */
      function montarUI() {
        var p = P();
        ui.innerHTML = '<h2 class="ac-so-leitor">Planta</h2>' +
          '<details open><summary>Planta e escala</summary><label for="pl-modelo">Planta modelo</label><select id="pl-modelo">' + BC.plantas.ordem.map(function (k) { return '<option value="' + k + '"' + (p.modelo === k ? ' selected' : '') + '>' + esc(BC.plantas.modelos[k].nome) + '</option>'; }).join('') + '</select> <button type="button" id="pl-usar">Usar esta planta</button><p class="suave" id="pl-desc"></p>' +
          '<label for="pl-pd">Pé-direito (altura do teto, em metros)</label><input type="number" id="pl-pd" min="2" max="8" step="0.1" value="' + p.peDireito + '">' +
          '<label for="pl-img">Importar planta real (imagem PNG ou JPG)</label><input type="file" id="pl-img" accept="image/png,image/jpeg"> <button type="button" id="pl-cal"' + (p.fundo ? '' : ' disabled') + '>Calibrar escala</button> <button type="button" id="pl-rmimg"' + (p.fundo ? '' : ' disabled') + '>Tirar a imagem</button>' +
          '<div id="pl-calform" hidden><label for="pl-dist">Distância real entre os dois pontos (em metros)</label><input type="number" id="pl-dist" min="0.1" step="any"> <button type="button" id="pl-calok">Aplicar escala</button></div></details>' +
          '<details><summary>Equipamentos, tomadas, rack e patch panel</summary><label for="pl-item">Item</label><select id="pl-item"></select><label for="pl-x">x (m)</label><input type="number" id="pl-x" step="0.1"><label for="pl-y">y (m)</label><input type="number" id="pl-y" step="0.1"> <button type="button" id="pl-mover">Mover para x e y</button>' +
          '<div class="linha"><button type="button" data-inf="tomada">+ Tomada</button><button type="button" data-inf="rack">+ Rack</button><button type="button" data-inf="patch">+ Patch panel</button><button type="button" id="pl-rmitem">Remover o item</button></div></details>' +
          '<details open><summary>Cabo: traçar e medir</summary><label for="pl-cabo">Cabo</label><select id="pl-cabo"></select>' +
          '<label for="pl-modocabo">Por onde passa</label><select id="pl-modocabo"><option value="teto">Pelo teto (sobe e desce pelo pé-direito)</option><option value="rodape">Pelo rodapé (canaleta)</option></select>' +
          '<label for="pl-folga">Folga e sobras (%)</label><input type="number" id="pl-folga" min="0" max="50" value="10"><label for="pl-cord">Cordões nas pontas (m, soma dos dois)</label><input type="number" id="pl-cord" min="0" max="20" step="0.5" value="4">' +
          '<div class="linha"><button type="button" id="pl-tracar">Traçar caminho</button><button type="button" id="pl-concluir" disabled>Concluir cabo</button><button type="button" id="pl-cancelar" disabled>Cancelar</button><button type="button" id="pl-limpar">Apagar o caminho</button></div>' +
          '<label for="pl-px">Ponto do caminho: x (m)</label><input type="number" id="pl-px" step="0.1"><label for="pl-py">y (m)</label><input type="number" id="pl-py" step="0.1"> <button type="button" id="pl-addpt" disabled>Adicionar ponto</button></details>' +
          '<details><summary>Eletrocalhas</summary><p class="suave">A calha passa por cima, junto ao teto. Os cabos traçados pelo teto que correm até 0,5 m dela contam na ocupação. O recomendado é no máximo 40% da seção.</p>' +
          '<label for="pl-secao">Seção da calha (largura × altura, mm)</label><select id="pl-secao"><option value="100x50">100 × 50</option><option value="200x50">200 × 50</option><option value="300x75">300 × 75</option></select>' +
          '<label for="pl-cx1">Início: x (m)</label><input type="number" id="pl-cx1" step="0.1"><label for="pl-cy1">y (m)</label><input type="number" id="pl-cy1" step="0.1"><label for="pl-cx2">Fim: x (m)</label><input type="number" id="pl-cx2" step="0.1"><label for="pl-cy2">y (m)</label><input type="number" id="pl-cy2" step="0.1">' +
          '<div class="linha"><button type="button" id="pl-calha-add">Adicionar calha pelos números</button><button type="button" id="pl-calha-clq">Traçar calha com 2 cliques</button></div>' +
          '<label for="pl-calha">Calha</label><select id="pl-calha"></select> <button type="button" id="pl-calha-rm">Remover calha</button><div id="pl-calhas"></div></details>' +
          '<details><summary>Identificação, norma e conferência</summary><label for="pl-norma">Norma de referência</label><select id="pl-norma"><option value="ambas">As duas: NBR 14565 e TIA-568</option><option value="nbr">ABNT NBR 14565</option><option value="tia">ANSI/TIA-568</option></select><p class="suave" id="pl-normatxt"></p>' +
          '<div class="linha"><button type="button" id="pl-ger">Gerar identificação dos cabos</button></div><label for="pl-rot">Rótulo do cabo escolhido acima (igual nas duas pontas)</label><input type="text" id="pl-rot" maxlength="12"> <button type="button" id="pl-rot-ok">Guardar rótulo</button>' +
          '<div class="linha"><button type="button" id="pl-conf">Conferir o projeto</button></div><ul id="pl-confl" class="sem-marcador"></ul></details>' +
          '<details><summary>Lista de materiais e preço aproximado</summary><div class="linha"><button type="button" id="pl-lista-b">Gerar lista</button><button type="button" id="pl-lista-csv">Baixar planilha (CSV)</button></div><div id="pl-lista"></div></details>' +
          '<p id="pl-res" role="status" aria-live="polite"></p><details><summary>Tabela da planta (texto)</summary><div id="pl-tabela"></div></details>';
        ui.querySelector('#pl-norma').value = p.norma || 'ambas';
        ui.querySelector('#pl-normatxt').textContent = 'Termos: ' + BC.materiais.NORMAS[p.norma || 'ambas'].termos + '. Os limites usados são os mesmos nas duas: 90 m permanente, 10 m de cordões, 100 m no total.';
        ui.querySelector('#pl-desc').textContent = (BC.plantas.modelos[p.modelo] || {}).descricao || (p.fundo ? 'Planta real importada.' : '');
        ligar();
      }
      function preencherSelects() {
        var p = P(), si = ui.querySelector('#pl-item'), sc = ui.querySelector('#pl-cabo'); if (!si) return; var v1 = si.value, v2 = sc.value;
        si.innerHTML = modelo.projeto.dispositivos.map(function (dv) { return '<option value="d:' + esc(dv.id) + '">' + esc(dv.nome) + '</option>'; }).join('') + (p.infra || []).map(function (it) { return '<option value="i:' + esc(it.id) + '">' + esc(it.nome) + '</option>'; }).join('');
        sc.innerHTML = modelo.projeto.cabos.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(d(c.a[0]).nome + ' ⇄ ' + d(c.b[0]).nome + ' (' + c.comprimento + ' m)') + '</option>'; }).join('');
        if (sel && si.querySelector('option[value="' + sel + '"]')) si.value = sel; else if (v1) si.value = v1; if (v2) sc.value = v2;
        var sk = ui.querySelector('#pl-calha'); if (sk) { var vk = sk.value; sk.innerHTML = (p.calhas || []).map(function (ca) { return '<option value="' + esc(ca.id) + '">' + esc(ca.nome + ' (' + ca.secao + ')') + '</option>'; }).join(''); if (vk) sk.value = vk; }
        var cl = ui.querySelector('#pl-calhas'); if (cl) cl.innerHTML = (p.calhas || []).length ? '<table class="med"><thead><tr><th scope="col">Calha</th><th scope="col">Seção (mm)</th><th scope="col">Cabos</th><th scope="col">Ocupação</th><th scope="col">Situação</th></tr></thead><tbody>' + BC.materiais.usoCalhas(p, modelo.projeto).map(function (u) { return '<tr><td>' + esc(u.calha.nome) + '</td><td>' + u.calha.secao + '</td><td>' + u.cabos.length + '</td><td>' + (u.pct * 100).toFixed(0) + '%</td><td>' + (u.status === 'excedido' ? '✕ cheia (passa de 40%)' : u.status === 'atenção' ? '⚠ quase no limite' : '✓ ok') + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="suave">Nenhuma calha. Adicione uma para ver a ocupação.</p>';
        var pr = ui.querySelector('#pl-rot'); if (pr && sc.value) { var pcx = p.cabos[sc.value]; pr.value = pcx && pcx.rotulo ? pcx.rotulo : ''; }
        mostrarPos();
      }
      function itemPos(chave) { var p = P(); if (!chave) return null; var t = chave.split(':'), id = t.slice(1).join(':'); if (t[0] === 'd') return p.pos[id] || null; return (p.infra || []).filter(function (x) { return x.id === id; })[0] || null; }
      function mostrarPos() { var q = itemPos(ui.querySelector('#pl-item').value); if (q) { ui.querySelector('#pl-x').value = r1(q.x); ui.querySelector('#pl-y').value = r1(q.y); } }
      function msg(t) { ui.querySelector('#pl-res').textContent = t; ctx.aviso(t); }
      function limites(q) { var dm = dims(); return { x: Math.max(0, Math.min(dm.w, q.x)), y: Math.max(0, Math.min(dm.h, q.y)) }; }

      function remedirTodos(ids) {
        var p = P(), msgs = [];
        modelo.projeto.cabos.forEach(function (c) { var pc = p.cabos[c.id]; if (!pc || (ids && ids.indexOf(c.a[0]) < 0 && ids.indexOf(c.b[0]) < 0)) return; var r = medir(c, pc.caminho, pc.modo, pc.folga, pc.cordoes); pc.total = r.total; pc.permanente = r.permanente; modelo.alterarCabo(c.id, { comprimento: r.arredondado }); msgs.push(d(c.a[0]).nome + ' ⇄ ' + d(c.b[0]).nome + ': ' + fm(r.total)); });
        return msgs;
      }
      function medir(c, caminho, modoC, folga, cordoes) { var pts = pontosDoCabo(c, caminho), A = d(c.a[0]), B = d(c.b[0]); return BC.plantas.comprimento(pts, { peDireito: P().peDireito, modo: modoC, folga: folga, cordoes: cordoes, alturaA: BC.plantas.alturaDe(A.tipo), alturaB: BC.plantas.alturaDe(B.tipo) }); }

      function novaCalha(x1, y1, x2, y2) {
        var pl = P(); modelo.iniciarMovimento(); pl.seq = (pl.seq || 0) + 1; pl.calhas = pl.calhas || []; var ca = { id: 'c' + pl.seq, nome: 'Calha ' + (pl.calhas.length + 1), x1: r1(x1), y1: r1(y1), x2: r1(x2), y2: r1(y2), secao: ui.querySelector('#pl-secao').value };
        pl.calhas.push(ca); modelo.definirPlanta(null, true); render(); msg(ca.nome + ' (' + ca.secao + ' mm) com ' + fm(Math.hypot(x2 - x1, y2 - y1)) + '.');
      }
      function ligar() {
        var q = function (i) { return ui.querySelector(i); }, p = P();
        q('#pl-usar').addEventListener('click', function () { var novo = BC.plantas.novaPlanta(q('#pl-modelo').value), at = P(); novo.pos = at.pos; novo.infra = at.infra; novo.cabos = at.cabos; novo.seq = at.seq; novo.norma = at.norma || novo.norma; modelo.definirPlanta(novo); montarUI(); ajustar(); render(); msg('Planta trocada. Equipamentos e cabos foram mantidos.'); });
        q('#pl-pd').addEventListener('change', function () { var v = parseFloat(q('#pl-pd').value); if (!(v >= 2 && v <= 8)) { msg('O pé-direito precisa estar entre 2 e 8 metros.'); return; } modelo.iniciarMovimento(); P().peDireito = v; modelo.definirPlanta(null, true); var m = remedirTodos(); msg('Pé-direito ' + fm(v) + '.' + (m.length ? ' Cabos remedidos: ' + m.join('; ') : '')); render(); });
        q('#pl-img').addEventListener('change', function () { var f = q('#pl-img').files[0]; if (f) importar(f); });
        q('#pl-rmimg').addEventListener('click', function () { var at = JSON.parse(JSON.stringify(P())); at.fundo = null; at.modelo = at.modelo === 'imagem' ? 'sala' : at.modelo; if (!BC.plantas.modelos[at.modelo]) at.modelo = 'sala'; var m0 = BC.plantas.modelos[at.modelo]; if (!at.paredes || !at.paredes.length) { var n = BC.plantas.novaPlanta(at.modelo); at.paredes = n.paredes; at.portas = n.portas; at.moveis = n.moveis; at.largura = n.largura; at.altura = n.altura; } modelo.definirPlanta(at); montarUI(); ajustar(); render(); msg('Imagem retirada.'); });
        q('#pl-cal').addEventListener('click', function () { modo = 'calibrar'; calib = { p: [] }; prever(); msg('Clique no primeiro ponto da planta cuja distância real você conhece (por exemplo, as pontas de uma parede).'); });
        q('#pl-calok').addEventListener('click', function () {
          var dist = parseFloat(q('#pl-dist').value), nova = BC.plantas.calibrar(P().fundo, calib.p[0], calib.p[1], dist); if (!nova) { msg('Escreva a distância real em metros (maior que zero).'); return; }
          modelo.iniciarMovimento(); var f = P().fundo, fator = nova / f.mPorPx, pl = P(); f.mPorPx = nova;
          Object.keys(pl.pos).forEach(function (k) { pl.pos[k].x = r1(pl.pos[k].x * fator); pl.pos[k].y = r1(pl.pos[k].y * fator); }); (pl.infra || []).forEach(function (it) { it.x = r1(it.x * fator); it.y = r1(it.y * fator); });
          Object.keys(pl.cabos).forEach(function (k) { (pl.cabos[k].caminho || []).forEach(function (pt) { pt.x = r1(pt.x * fator); pt.y = r1(pt.y * fator); }); });
          modelo.definirPlanta(null, true); modo = null; calib = null; q('#pl-calform').hidden = true; prever(); var m = remedirTodos(); ajustar(); render(); msg('Escala calibrada: a imagem agora tem ' + fm(dims().w) + ' de largura.' + (m.length ? ' Cabos remedidos: ' + m.join('; ') : ''));
        });
        q('#pl-item').addEventListener('change', function () { sel = q('#pl-item').value; mostrarPos(); render(); });
        q('#pl-mover').addEventListener('click', function () { var ch = q('#pl-item').value, it = itemPos(ch), x = parseFloat(q('#pl-x').value), y = parseFloat(q('#pl-y').value); if (!it || isNaN(x) || isNaN(y)) { msg('Escolha o item e escreva x e y em metros.'); return; } modelo.iniciarMovimento(); var l = limites({ x: x, y: y }); it.x = l.x; it.y = l.y; modelo.definirPlanta(null, true); depoisDeMover(ch); });
        ui.querySelectorAll('[data-inf]').forEach(function (b) { b.addEventListener('click', function () { var pl = P(), t = b.getAttribute('data-inf'), inf = INFRA[t], dm = dims(); modelo.iniciarMovimento(); pl.seq = (pl.seq || 0) + 1; var it = { id: 'x' + pl.seq, tipo: t, nome: inf.nome + ' ' + (pl.infra.filter(function (z) { return z.tipo === t; }).length + 1), x: r1(dm.w / 2), y: r1(dm.h / 2) }; pl.infra.push(it); sel = 'i:' + it.id; modelo.definirPlanta(null, true); render(); ui.querySelector('#pl-item').value = sel; mostrarPos(); msg(it.nome + ' colocado no centro da planta. Arraste, use as setas ou digite x e y.'); }); });
        q('#pl-rmitem').addEventListener('click', function () { var ch = q('#pl-item').value; if (!ch || ch.charAt(0) !== 'i') { msg('Só tomadas, racks e patch panels podem ser removidos aqui. Equipamentos saem pela vista Lógica.'); return; } modelo.iniciarMovimento(); var pl = P(); pl.infra = pl.infra.filter(function (z) { return 'i:' + z.id !== ch; }); sel = null; modelo.definirPlanta(null, true); render(); msg('Item removido.'); });
        q('#pl-tracar').addEventListener('click', function () { var id = q('#pl-cabo').value; if (!id) { msg('Ainda não há cabos. Ligue os equipamentos na vista Lógica.'); return; } var pc = P().cabos[id]; trace = { caboId: id, pontos: [], modo: q('#pl-modocabo').value }; modo = 'tracar'; q('#pl-concluir').disabled = false; q('#pl-cancelar').disabled = false; q('#pl-addpt').disabled = false; render(); msg('Clique na planta para marcar os cantos por onde o cabo passa, na ordem. Depois use Concluir cabo. Sem pontos, o cabo vai em linha reta.'); });
        q('#pl-addpt').addEventListener('click', function () { var x = parseFloat(q('#pl-px').value), y = parseFloat(q('#pl-py').value); if (!trace || isNaN(x) || isNaN(y)) { msg('Escreva x e y do ponto em metros.'); return; } trace.pontos.push(limites({ x: x, y: y })); render(); msg(trace.pontos.length + ' ponto(s) no caminho.'); });
        q('#pl-concluir').addEventListener('click', concluir);
        q('#pl-cancelar').addEventListener('click', fimTraco);
        q('#pl-limpar').addEventListener('click', function () { var id = q('#pl-cabo').value, pl = P(); if (!id || !pl.cabos[id]) { msg('Este cabo não tem caminho traçado.'); return; } modelo.iniciarMovimento(); delete pl.cabos[id]; modelo.definirPlanta(null, true); render(); msg('Caminho apagado. O comprimento do cabo na vista Lógica continua como estava.'); });
        q('#pl-norma').addEventListener('change', function () { modelo.iniciarMovimento(); P().norma = q('#pl-norma').value; modelo.definirPlanta(null, true); q('#pl-normatxt').textContent = 'Termos: ' + BC.materiais.NORMAS[P().norma].termos + '. Os limites usados são os mesmos nas duas: 90 m permanente, 10 m de cordões, 100 m no total.'; msg('Norma de referência: ' + BC.materiais.NORMAS[P().norma].nome + '.'); });
        q('#pl-calha-add').addEventListener('click', function () { var v = ['#pl-cx1', '#pl-cy1', '#pl-cx2', '#pl-cy2'].map(function (i) { return parseFloat(q(i).value); }); if (v.some(isNaN) || (v[0] === v[2] && v[1] === v[3])) { msg('Escreva início e fim da calha (x e y em metros), em pontos diferentes.'); return; } novaCalha(v[0], v[1], v[2], v[3]); });
        q('#pl-calha-clq').addEventListener('click', function () { modo = 'calha'; calib = { p: [] }; msg('Clique no início da calha e depois no fim.'); });
        q('#pl-calha-rm').addEventListener('click', function () { var id = q('#pl-calha').value, pl = P(); if (!id) { msg('Não há calha para remover.'); return; } modelo.iniciarMovimento(); pl.calhas = pl.calhas.filter(function (z) { return z.id !== id; }); modelo.definirPlanta(null, true); render(); msg('Calha removida.'); });
        q('#pl-ger').addEventListener('click', function () { modelo.iniciarMovimento(); BC.materiais.gerarRotulos(P(), modelo.projeto); modelo.definirPlanta(null, true); render(); msg('Identificação gerada: ' + modelo.projeto.cabos.filter(function (c) { return P().cabos[c.id]; }).map(function (c) { return P().cabos[c.id].rotulo; }).join(', ') + '.'); });
        q('#pl-cabo').addEventListener('change', function () { var pc = P().cabos[q('#pl-cabo').value]; q('#pl-rot').value = pc && pc.rotulo ? pc.rotulo : ''; });
        q('#pl-rot-ok').addEventListener('click', function () { var id = q('#pl-cabo').value, pc = P().cabos[id]; if (!pc) { msg('Trace o caminho deste cabo antes de identificá-lo.'); return; } modelo.iniciarMovimento(); pc.rotulo = q('#pl-rot').value.trim().slice(0, 12); modelo.definirPlanta(null, true); render(); msg('Rótulo guardado: ' + (pc.rotulo || '(vazio)') + '.'); });
        q('#pl-conf').addEventListener('click', function () { var r = BC.materiais.conferir(P(), modelo.projeto, P().norma); q('#pl-confl').innerHTML = r.length ? r.map(function (x) { return '<li>' + (x.ok ? '✓ ' : '✕ ') + esc(x.msg) + '</li>'; }).join('') : '<li class="suave">Nada para conferir ainda: trace pelo menos um cabo.</li>'; var ruins = r.filter(function (x) { return !x.ok; }).length; ctx.aviso(ruins ? ruins + ' problema(s) encontrado(s).' : 'Tudo certo na conferência.'); });
        function lista() { var L = BC.materiais.lista(P(), modelo.projeto, BC.precos); q('#pl-lista').innerHTML = '<p class="suave">' + esc(BC.precos.aviso) + ' Tabela de ' + esc(BC.precos.semestre) + ' (' + esc(BC.precos.data) + ').</p><table class="med"><thead><tr><th scope="col">Item</th><th scope="col">Qtd.</th><th scope="col">Un.</th><th scope="col">Preço (R$)</th><th scope="col">Total (R$)</th></tr></thead><tbody>' + L.linhas.map(function (x) { return '<tr><td>' + esc(x.item) + '</td><td>' + x.qtd + '</td><td>' + esc(x.unidade) + '</td><td>' + x.preco.toFixed(2).replace('.', ',') + '</td><td>' + x.total.toFixed(2).replace('.', ',') + '</td></tr>'; }).join('') + '<tr><th scope="row" colspan="4">Total estimado</th><td><strong>' + L.total.toFixed(2).replace('.', ',') + '</strong></td></tr></tbody></table>' + L.aviso.map(function (a) { return '<p class="alerta">' + esc(a) + '</p>'; }).join(''); return L; }
        q('#pl-lista-b').addEventListener('click', function () { var L = lista(); ctx.aviso('Lista gerada: ' + L.linhas.length + ' itens, total estimado R$ ' + L.total.toFixed(2).replace('.', ',') + '.'); });
        q('#pl-lista-csv').addEventListener('click', function () { var L = lista(), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([BC.materiais.csv(L)], { type: 'text/csv;charset=utf-8' })); a.download = 'lista-de-materiais.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); ctx.aviso('Planilha baixada.'); });
        tabelaTexto(); preencherSelects();
      }
      function fimTraco() { trace = null; if (modo === 'tracar') modo = null; ['#pl-concluir', '#pl-cancelar', '#pl-addpt'].forEach(function (i) { var e = ui.querySelector(i); if (e) e.disabled = true; }); render(); }
      function concluir() {
        if (!trace) return; var c = modelo.cabo(trace.caboId), pl = P(); if (!c) return;
        var folga = parseFloat(ui.querySelector('#pl-folga').value), cord = parseFloat(ui.querySelector('#pl-cord').value), r = medir(c, trace.pontos, trace.modo, isNaN(folga) ? 10 : folga, isNaN(cord) ? 4 : cord);
        modelo.iniciarMovimento(); pl.cabos[c.id] = { caminho: trace.pontos.slice(), modo: trace.modo, folga: isNaN(folga) ? 10 : folga, cordoes: isNaN(cord) ? 4 : cord, total: r.total, permanente: r.permanente };
        modelo.definirPlanta(null, true); modelo.alterarCabo(c.id, { comprimento: r.arredondado });
        var avisos = BC.plantas.conferir(r), a = d(c.a[0]).nome + ' ⇄ ' + d(c.b[0]).nome;
        fimTraco(); preencherSelects();
        msg(a + ': ' + fm(r.horizontal) + ' na horizontal + ' + fm(r.vertical) + ' de subida e descida + ' + fm(r.folga) + ' de folga = ' + fm(r.total) + '. Enlace permanente ' + fm(r.permanente) + ' (limite 90 m), cordões ' + fm(r.cordoes) + ' (limite 10 m). O cabo da vista Lógica agora tem ' + r.arredondado + ' m.' + (avisos.length ? ' ⚠ ' + avisos.join(' ') : ' ✓ Dentro dos limites.'));
      }
      function depoisDeMover(ch) {
        var ids = ch.charAt(0) === 'd' ? [ch.slice(2)] : null, m = ids ? remedirTodos(ids) : []; render(); mostrarPos();
        ctx.aviso('Movido.' + (m.length ? ' Cabos remedidos: ' + m.join('; ') : ''));
        if (m.length) ui.querySelector('#pl-res').textContent = 'Cabos remedidos: ' + m.join('; ');
      }

      function importar(f) {
        if (f.size > 8 * 1024 * 1024) { msg('Imagem grande demais (máximo 8 MB).'); return; }
        var fr = new FileReader();
        fr.onload = function () {
          var im = new Image();
          im.onload = function () {
            var mx = 1400, k = Math.min(1, mx / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
            var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
            var url = cv.toDataURL('image/jpeg', 0.72), at = JSON.parse(JSON.stringify(P()));
            at.fundo = { url: url, larguraPx: cv.width, alturaPx: cv.height, mPorPx: 30 / cv.width }; at.modelo = 'imagem';
            modelo.definirPlanta(at); montarUI(); ajustar(); render(); msg('Planta importada com ' + fm(30) + ' de largura (provisório). Use Calibrar escala: marque dois pontos de distância conhecida.');
          };
          im.onerror = function () { msg('Não consegui abrir essa imagem.'); }; im.src = fr.result;
        };
        fr.readAsDataURL(f);
      }

      /* ----- mouse, toque e teclado no desenho ----- */
      var arraste = null;
      svg.addEventListener('pointerdown', function (ev) {
        if (ev.button !== 0) return;
        var alvo = ev.target.closest && ev.target.closest('[data-pid]'), m = tela(ev);
        if (alvo && modo !== 'tracar' && modo !== 'calibrar' && modo !== 'calha') {
          var ch = alvo.getAttribute('data-pid'), it = itemPos(ch); sel = ch; arraste = { ch: ch, dx: it.x - m.x, dy: it.y - m.y, mov: false, ini: { x: ev.clientX, y: ev.clientY } };
        } else arraste = { pan: true, ini: { x: ev.clientX, y: ev.clientY }, view: JSON.parse(JSON.stringify(view)), m: m, mov: false };
        try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* ok */ }
      });
      svg.addEventListener('pointermove', function (ev) {
        if (!arraste) return; var dist = Math.abs(ev.clientX - arraste.ini.x) + Math.abs(ev.clientY - arraste.ini.y); if (dist < 4 && !arraste.mov) return; arraste.mov = true;
        if (arraste.pan) { var r = svg.getBoundingClientRect(), esc2 = arraste.view.w / r.width; view = { x: arraste.view.x - (ev.clientX - arraste.ini.x) * esc2, y: arraste.view.y - (ev.clientY - arraste.ini.y) * esc2, w: arraste.view.w, h: arraste.view.h }; aplicarView(); return; }
        if (!arraste.antes) { modelo.iniciarMovimento(); arraste.antes = true; }
        var m = tela(ev), it = itemPos(arraste.ch), l = limites({ x: m.x + arraste.dx, y: m.y + arraste.dy }); it.x = r1(l.x); it.y = r1(l.y);
        var g = svg.querySelector('[data-pid="' + arraste.ch + '"]'); if (g) g.setAttribute('transform', 'translate(' + it.x + ' ' + it.y + ')');
      });
      svg.addEventListener('pointerup', function (ev) {
        if (!arraste) return; var a = arraste; arraste = null;
        if (a.pan && !a.mov) {
          var m = tela(ev), l = limites(m);
          if (modo === 'tracar' && trace) { trace.pontos.push({ x: r1(l.x), y: r1(l.y) }); render(); ctx.aviso(trace.pontos.length + ' ponto(s) no caminho.'); }
          else if (modo === 'calha' && calib) { calib.p.push({ x: r1(l.x), y: r1(l.y) }); prever(); if (calib.p.length === 2) { var a1 = calib.p[0], a2 = calib.p[1]; modo = null; calib = null; prever(); if (a1.x === a2.x && a1.y === a2.y) msg('Os dois pontos são iguais. Tente de novo.'); else novaCalha(a1.x, a1.y, a2.x, a2.y); } else ctx.aviso('Clique no fim da calha.'); }
          else if (modo === 'calibrar' && calib) { calib.p.push({ x: m.x, y: m.y }); prever(); if (calib.p.length === 2) { ui.querySelector('#pl-calform').hidden = false; ui.querySelector('#pl-dist').focus(); msg('Agora escreva a distância real entre os dois pontos e aplique a escala.'); } else msg('Clique no segundo ponto.'); }
          else { sel = null; render(); }
        } else if (!a.pan && a.mov) { modelo.definirPlanta(null, true); depoisDeMover(a.ch); }
        else if (!a.pan) { render(); ui.querySelector('#pl-item').value = sel; mostrarPos(); }
      });
      svg.addEventListener('pointercancel', function () { arraste = null; });
      svg.addEventListener('wheel', function (ev) { ev.preventDefault(); var m = tela(ev); zoom(ev.deltaY < 0 ? 1.15 : 1 / 1.15, m.x, m.y); }, { passive: false });
      svg.addEventListener('keydown', function (ev) {
        var alvo = ev.target.closest && ev.target.closest('[data-pid]'); if (!alvo) return;
        var passo = ev.shiftKey ? 1 : 0.1, dx = ev.key === 'ArrowRight' ? passo : ev.key === 'ArrowLeft' ? -passo : 0, dy = ev.key === 'ArrowDown' ? passo : ev.key === 'ArrowUp' ? -passo : 0;
        if (!dx && !dy) return; ev.preventDefault(); var ch = alvo.getAttribute('data-pid'), it = itemPos(ch), agora = Date.now();
        if (agora - ultimaTecla > 900) modelo.iniciarMovimento(); ultimaTecla = agora; var l = limites({ x: it.x + dx, y: it.y + dy }); it.x = r1(l.x); it.y = r1(l.y); sel = ch; modelo.definirPlanta(null, true);
        render(); var g = svg.querySelector('[data-pid="' + ch + '"]'); if (g) g.focus(); mostrarPos();
        clearTimeout(passoAtual); passoAtual = setTimeout(function () { if (ch.charAt(0) === 'd') { var m = remedirTodos([ch.slice(2)]); if (m.length) { render(); msg('Cabos remedidos: ' + m.join('; ')); var g2 = svg.querySelector('[data-pid="' + ch + '"]'); if (g2) g2.focus(); } } }, 700);
      });
      document.addEventListener('keydown', function (ev) { if (!ativo || !trace) return; if (ev.key === 'Escape') { ev.preventDefault(); fimTraco(); ctx.aviso('Traçado cancelado'); } });

      function entrar() {
        if (ativo) return; if (!P()) modelo.definirPlanta(BC.plantas.novaPlanta('sala')); if (!P().calhas) P().calhas = []; if (!P().norma) P().norma = 'ambas';
        ativo = true; ui.hidden = false; area.classList.add('em-planta'); ctx.corpo.classList.add('com-planta'); montarUI(); ajustar(); render();
        ctx.aviso('Vista Planta: ' + (BC.plantas.modelos[P().modelo] ? BC.plantas.modelos[P().modelo].nome : 'planta importada') + '.');
      }
      function sair() { if (!ativo) return; ativo = false; modo = null; trace = null; calib = null; ui.hidden = true; area.classList.remove('em-planta'); ctx.corpo.classList.remove('com-planta'); }
      modelo.aoMudar(function (tipo) { if (ativo && (tipo === 'dispositivos' || tipo === 'cabos' || tipo === 'tudo' || tipo === 'carregado')) { if (!P()) return; render(); } });
      return { entrar: entrar, sair: sair, ativo: function () { return ativo; }, zoom: zoom, ajustar: ajustar };
    }
  };
})();
