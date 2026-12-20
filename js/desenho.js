/* Vista Lógica em SVG: dispositivos, cabos, rótulos, zoom e arrastar. Depende do modelo. */
(function () {
  'use strict';
  var BC = window.BC, NS = 'http://www.w3.org/2000/svg', TAM = 56;

  function s(tag, attrs, pai) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (pai) pai.appendChild(e);
    return e;
  }

  function criar(area, modelo, cb) {
    cb = cb || {};
    var svg = s('svg', { 'class': 'tela', role: 'application', 'aria-label': 'Área de trabalho da rede. Use Tab para percorrer os dispositivos e as setas para movê-los.' });
    var defs = s('defs', {}, svg);
    var vista = s('g', {}, svg), gCabos = s('g', {}, vista), gDisp = s('g', {}, vista);
    area.insertBefore(svg, area.firstChild);
    var z = 1, tx = 0, ty = 0, sel = null, arraste = null, mundoMov = false;

    function aplicar() { vista.setAttribute('transform', 'translate(' + tx + ' ' + ty + ') scale(' + z + ')'); }
    function mundo(ev) { var r = svg.getBoundingClientRect(); return { x: (ev.clientX - r.left - tx) / z, y: (ev.clientY - r.top - ty) / z }; }
    function centro() { var r = svg.getBoundingClientRect(); return { x: (r.width / 2 - tx) / z, y: (r.height / 2 - ty) / z }; }

    function descricao(d) {
      var p = modelo.projeto, lig = [];
      p.cabos.forEach(function (c) {
        var outro = c.a[0] === d.id ? c.b[0] : c.b[0] === d.id ? c.a[0] : null;
        if (outro) lig.push(modelo.dispositivo(outro).nome + ' por ' + (BC.catalogo.cabo(c.tipo) || { nome: c.tipo }).nome + ' de ' + c.comprimento + ' m, ' + BC.util.fmtTaxa(modelo.taxaCabo(c).taxa));
      });
      var t = BC.catalogo.dispositivo(d.tipo);
      return d.nome + ', ' + (t ? t.nome : d.tipo) + ', ' + d.portas.length + (d.portas.length === 1 ? ' porta' : ' portas') +
        (lig.length ? ', ligado a ' + lig.join('; ') : ', sem cabos');
    }

    function render() {
      while (gCabos.firstChild) gCabos.removeChild(gCabos.firstChild);
      while (gDisp.firstChild) gDisp.removeChild(gDisp.firstChild);
      var p = modelo.projeto;
      p.cabos.forEach(function (c) {
        var a = modelo.dispositivo(c.a[0]), b = modelo.dispositivo(c.b[0]);
        if (!a || !b) return;
        var r = modelo.taxaCabo(c), cor = r.perdaErro > 0 ? 'var(--destaque)' : 'var(--texto)';
        var g = s('g', { 'data-cabo': c.id }, gCabos);
        s('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: cor, 'stroke-width': 3, 'stroke-dasharray': r.perdaErro > 0 ? '8 5' : '' }, g);
        var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, txt = BC.util.fmtTaxa(r.taxa) + (r.perdaErro > 0 ? ' ⚠' : '');
        var w = txt.length * 7 + 10;
        s('rect', { x: mx - w / 2, y: my - 10, width: w, height: 20, rx: 4, fill: 'var(--painel)', stroke: 'var(--borda)' }, g);
        var t = s('text', { x: mx, y: my + 4, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--texto)' }, g); t.textContent = txt;
        g.setAttribute('aria-hidden', 'true');
      });
      p.dispositivos.forEach(function (d) {
        var g = s('g', { 'data-id': d.id, transform: 'translate(' + (d.x - TAM / 2) + ' ' + (d.y - TAM / 2) + ')', tabindex: 0, role: 'button',
          'aria-label': descricao(d), 'aria-pressed': d.id === sel ? 'true' : 'false', 'class': 'disp' + (d.id === sel ? ' sel' : '') }, gDisp);
        s('rect', { x: -4, y: -4, width: TAM + 8, height: TAM + 8, rx: 10, 'class': 'moldura' }, g);
        s('rect', { x: 0, y: 0, width: TAM, height: TAM, rx: 8, fill: '#eef3f8' }, g);
        var ic = s('svg', { x: 4, y: 4, width: TAM - 8, height: TAM - 8, viewBox: '0 0 48 48' }, g);
        ic.innerHTML = BC.icones.corpo[d.tipo] || '';
        var t = s('text', { x: TAM / 2, y: TAM + 18, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 600, fill: 'var(--texto)' }, g); t.textContent = d.nome;
      });
      area.classList.toggle('com-itens', p.dispositivos.length > 0);
    }

    function selecionar(id) {
      sel = id; render();
      if (cb.aoSelecionar) cb.aoSelecionar(id ? modelo.dispositivo(id) : null);
    }
    function focarSel() { var e = sel && gDisp.querySelector('[data-id="' + sel + '"]'); if (e) e.focus(); }

    svg.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0) return;
      var alvo = ev.target.closest && ev.target.closest('[data-id]');
      mundoMov = false;
      if (alvo) {
        var d = modelo.dispositivo(alvo.getAttribute('data-id')), m = mundo(ev);
        arraste = { tipo: 'disp', id: d.id, dx: d.x - m.x, dy: d.y - m.y, ini: foto(ev), antes: false };
        if (sel !== d.id) selecionar(d.id);
      } else {
        arraste = { tipo: 'pan', x: ev.clientX, y: ev.clientY, tx: tx, ty: ty, ini: foto(ev) };
      }
      try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* ok */ }
    });
    function foto(ev) { return { x: ev.clientX, y: ev.clientY }; }
    svg.addEventListener('pointermove', function (ev) {
      if (!arraste) return;
      var dist = Math.abs(ev.clientX - arraste.ini.x) + Math.abs(ev.clientY - arraste.ini.y);
      if (dist < 4 && !mundoMov) return;
      mundoMov = true;
      if (arraste.tipo === 'disp') {
        if (!arraste.antes) { modelo.iniciarMovimento(); arraste.antes = true; }
        var m = mundo(ev); modelo.mover(arraste.id, m.x + arraste.dx, m.y + arraste.dy, true); render();
      } else { tx = arraste.tx + ev.clientX - arraste.x; ty = arraste.ty + ev.clientY - arraste.y; aplicar(); }
    });
    function soltar(ev) {
      if (!arraste) return;
      var foiClique = !mundoMov, tipo = arraste.tipo;
      arraste = null;
      if (foiClique && tipo === 'pan') {
        var m = mundo(ev);
        if (cb.aoToqueVazio && cb.aoToqueVazio(m.x, m.y)) return;
        selecionar(null);
      }
    }
    svg.addEventListener('pointerup', soltar);
    svg.addEventListener('pointercancel', function () { arraste = null; });
    svg.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      var r = svg.getBoundingClientRect(), px = ev.clientX - r.left, py = ev.clientY - r.top;
      zoom(ev.deltaY < 0 ? 1.1 : 1 / 1.1, px, py);
    }, { passive: false });

    function zoom(f, px, py) {
      var r = svg.getBoundingClientRect();
      if (px === undefined) { px = r.width / 2; py = r.height / 2; }
      var nz = Math.max(0.3, Math.min(3, z * f)), k = nz / z;
      tx = px - (px - tx) * k; ty = py - (py - ty) * k; z = nz; aplicar();
    }
    function ajustar() {
      var p = modelo.projeto.dispositivos, r = svg.getBoundingClientRect();
      if (!p.length || !r.width) { z = 1; tx = 0; ty = 0; aplicar(); return; }
      var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      p.forEach(function (d) { x0 = Math.min(x0, d.x - 50); y0 = Math.min(y0, d.y - 50); x1 = Math.max(x1, d.x + 50); y1 = Math.max(y1, d.y + 70); });
      z = Math.max(0.3, Math.min(1.5, Math.min(r.width / (x1 - x0), r.height / (y1 - y0))));
      tx = (r.width - (x1 - x0) * z) / 2 - x0 * z; ty = (r.height - (y1 - y0) * z) / 2 - y0 * z; aplicar();
    }

    svg.addEventListener('keydown', function (ev) {
      var alvo = ev.target.closest && ev.target.closest('[data-id]');
      if (ev.key === '+' || ev.key === '=') { zoom(1.2); ev.preventDefault(); return; }
      if (ev.key === '-') { zoom(1 / 1.2); ev.preventDefault(); return; }
      if (ev.key === '0') { ajustar(); ev.preventDefault(); return; }
      if (!alvo) return;
      var id = alvo.getAttribute('data-id'), d = modelo.dispositivo(id), passo = ev.shiftKey ? 40 : 8;
      var mv = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }[ev.key];
      if (mv) { ev.preventDefault(); modelo.mover(id, d.x + mv[0], d.y + mv[1]); render(); sel = id; focarSel(); if (cb.aoSelecionar) cb.aoSelecionar(modelo.dispositivo(id)); }
      else if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); selecionar(id); focarSel(); }
      else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); modelo.remover(id); selecionar(null); if (cb.aoRemover) cb.aoRemover(d); }
    });
    svg.addEventListener('focusin', function (ev) {
      var alvo = ev.target.closest && ev.target.closest('[data-id]');
      if (alvo && alvo.getAttribute('data-id') !== sel) {
        sel = alvo.getAttribute('data-id');
        gDisp.querySelectorAll('.disp').forEach(function (g) { var on = g.getAttribute('data-id') === sel; g.classList.toggle('sel', on); g.setAttribute('aria-pressed', on); });
        if (cb.aoSelecionar) cb.aoSelecionar(modelo.dispositivo(sel));
      }
    });

    modelo.aoMudar(function (tipo) {
      if (sel && !modelo.dispositivo(sel)) sel = null;
      if (tipo !== 'posicao') render();
    });
    if (window.ResizeObserver) {
      var ult = null;
      new ResizeObserver(function () {
        var r = svg.getBoundingClientRect();
        if (ult && r.width && r.height) { tx += (r.width - ult.w) / 2; ty += (r.height - ult.h) / 2; aplicar(); }
        ult = { w: r.width, h: r.height };
      }).observe(svg);
    }
    render(); aplicar();
    return { render: render, selecionar: selecionar, selecionado: function () { return sel; }, zoom: zoom, ajustar: ajustar, centro: centro, svg: svg, focarSel: focarSel };
  }
  BC.desenho = { criar: criar };
})();
