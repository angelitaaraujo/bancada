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
    var vista = s('g', {}, svg), gCabos = s('g', {}, vista), gDisp = s('g', {}, vista), gPrev = s('g', { 'aria-hidden': 'true', 'pointer-events': 'none' }, vista), gAnim = s('g', { 'aria-hidden': 'true', 'pointer-events': 'none' }, vista);
    function so() { return cb.somenteLeitura && cb.somenteLeitura(); }
    area.insertBefore(svg, area.firstChild);
    var z = 1, tx = 0, ty = 0, sel = null, selCabo = null, origem = null, ultimo = { x: 0, y: 0 }, arraste = null, mundoMov = false;
    function ferr() { return cb.ferramenta ? cb.ferramenta() : 'selecionar'; }

    function aplicar() { vista.setAttribute('transform', 'translate(' + tx + ' ' + ty + ') scale(' + z + ')'); }
    function mundo(ev) { var r = svg.getBoundingClientRect(); return { x: (ev.clientX - r.left - tx) / z, y: (ev.clientY - r.top - ty) / z }; }
    function centro() { var r = svg.getBoundingClientRect(); return { x: (r.width / 2 - tx) / z, y: (r.height / 2 - ty) / z }; }

    function descricao(d) {
      var p = modelo.projeto, lig = [];
      p.cabos.forEach(function (c) {
        var outro = c.a[0] === d.id ? c.b[0] : c.b[0] === d.id ? c.a[0] : null;
        if (outro) { var pt = BC.estadoCabo.pontas(p, c, cb.estadoSim ? cb.estadoSim() : null), meu = c.a[0] === d.id ? pt.a : pt.b; lig.push(modelo.dispositivo(outro).nome + ' por ' + (BC.catalogo.cabo(c.tipo) || { nome: c.tipo }).nome + ' de ' + c.comprimento + ' m, ' + BC.util.fmtTaxa(modelo.taxaCabo(c).taxa) + ', ' + BC.estadoCabo.texto(meu.estado).toLowerCase()); }
      });
      var t = BC.catalogo.dispositivo(d.tipo);
      return d.nome + ', ' + (t ? t.nome : d.tipo) + ', ' + d.portas.length + (d.portas.length === 1 ? ' porta' : ' portas') +
        (lig.length ? ', ligado a ' + lig.join('; ') : ', sem cabos') + (d.trava === 'travado' ? ', travado pela atividade' : '') + wifiTexto(d);
    }
    function wifiTexto(d) {
      var Wf = BC.wifi; if (!Wf || !Wf.ativo(d)) return '';
      if (Wf.ehAp(d)) { var n = Wf.associar(modelo.projeto).filter(function (x) { return x.ap === d.id; }).length; return ', ponto de acesso Wi-Fi com alcance de ' + Wf.alcance(d) + ' metros, ' + n + ' aparelho(s) associado(s)'; }
      var as = Wf.associar(modelo.projeto).filter(function (x) { return x.sta === d.id; })[0];
      return as ? ', Wi-Fi associado a ' + modelo.dispositivo(as.ap).nome + ' a ' + as.dist.toFixed(0) + ' metros, ' + BC.util.fmtTaxa(as.taxa) : ', Wi-Fi sem sinal: fora do alcance de qualquer ponto de acesso';
    }

    function render() {
      while (gCabos.firstChild) gCabos.removeChild(gCabos.firstChild);
      while (gDisp.firstChild) gDisp.removeChild(gDisp.firstChild);
      var p = modelo.projeto, Wf = BC.wifi;
      if (Wf) {
        p.dispositivos.forEach(function (d) {
          if (d.trava === 'oculto' || !Wf.ativo(d) || !(Wf.ehAp(d) || d.id === sel)) return;
          var r = Wf.alcance(d) * Wf.PX_POR_M, g = s('g', { 'class': 'alcance', 'aria-hidden': 'true', 'pointer-events': 'none' }, gCabos);
          s('circle', { cx: d.x, cy: d.y, r: r, fill: 'var(--destaque)', 'fill-opacity': 0.06, stroke: 'var(--destaque)', 'stroke-width': 2, 'stroke-dasharray': '10 6' }, g);
          var tt = s('text', { x: d.x, y: d.y - r - 6, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--texto)' }, g); tt.textContent = 'alcance ' + Wf.alcance(d) + ' m';
        });
        Wf.associar(p).forEach(function (as) {
          var a = modelo.dispositivo(as.sta), b = modelo.dispositivo(as.ap); if (!a || !b) return;
          var g = s('g', { 'class': 'wifi-lig', 'aria-hidden': 'true', 'pointer-events': 'none' }, gCabos);
          s('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: 'var(--texto)', 'stroke-width': 3, 'stroke-dasharray': '2 7', 'stroke-linecap': 'round' }, g);
          var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - 26, txt = 'Wi-Fi ' + BC.util.fmtTaxa(as.taxa) + ' · ' + as.dist.toFixed(0) + ' m', w = txt.length * 7 + 10;
          s('rect', { x: mx - w / 2, y: my - 10, width: w, height: 20, rx: 4, fill: 'var(--painel)', stroke: 'var(--borda)' }, g);
          var t2 = s('text', { x: mx, y: my + 4, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--texto)' }, g); t2.textContent = txt;
        });
      }
      p.cabos.forEach(function (c) {
        var a = modelo.dispositivo(c.a[0]), b = modelo.dispositivo(c.b[0]);
        if (!a || !b || a.trava === 'oculto' || b.trava === 'oculto') return;
        var r = modelo.taxaCabo(c), cor = r.perdaErro > 0 ? 'var(--destaque)' : 'var(--texto)', est = BC.estadoCabo.estiloCabo(c.tipo), pt = BC.estadoCabo.pontas(p, c, cb.estadoSim ? cb.estadoSim() : null), sl = c.id === selCabo;
        var g = s('g', { 'data-cabo': c.id, 'class': 'cabo cabo-' + est.id + (sl ? ' sel' : '') }, gCabos);
        s('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, 'class': 'acerto', stroke: 'transparent', 'stroke-width': 18 }, g);
        var larg = function (k) { return 'stroke-width:calc(var(--cabo) * ' + k + ')'; };
        if (sl) s('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, 'class': 'cabo-sel-fundo', stroke: 'var(--destaque)', style: larg(est.largura + 1.4) + ';stroke-linecap:round' }, g);
        s('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: cor, 'stroke-dasharray': est.traco, style: larg(est.largura) + (est.redondo ? ';stroke-linecap:round' : '') }, g);
        if (est.vazada) s('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: 'var(--painel)', style: larg(est.largura * 0.4) }, g);
        if (est.pontos) s('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: 'var(--painel)', 'stroke-dasharray': '1 9', style: larg(est.largura * 0.4) + ';stroke-linecap:round' }, g);
        var pa = BC.estadoCabo.posicaoPonta(a, b, TAM), pb = BC.estadoCabo.posicaoPonta(b, a, TAM);
        BC.estadoCabo.marcador(s, g, pa.x, pa.y, pt.a.estado, a.nome); BC.estadoCabo.marcador(s, g, pb.x, pb.y, pt.b.estado, b.nome);
        var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, txt = BC.util.fmtTaxa(r.taxa) + (r.perdaErro > 0 || r.errado ? ' ⚠' : '') + (c.trava === 'travado' ? ' 🔒' : '');
        var w = txt.length * 6.2 + 8;
        s('rect', { x: mx - w / 2, y: my - 8, width: w, height: 16, rx: 4, 'class': 'cabo-rotulo', fill: 'var(--painel)', stroke: 'var(--borda)' }, g);
        var t = s('text', { x: mx, y: my + 4, 'text-anchor': 'middle', 'class': 'cabo-rotulo', 'font-size': 11, fill: 'var(--texto)' }, g); t.textContent = txt;
        g.setAttribute('aria-hidden', 'true');
      });
      p.dispositivos.forEach(function (d) {
        if (d.trava === 'oculto') return;
        var g = s('g', { 'data-id': d.id, transform: 'translate(' + (d.x - TAM / 2) + ' ' + (d.y - TAM / 2) + ')', tabindex: 0, role: 'button',
          'aria-label': descricao(d), 'aria-pressed': d.id === sel ? 'true' : 'false', 'class': 'disp' + (d.id === sel ? ' sel' : '') + (d.id === origem ? ' origem' : '') }, gDisp);
        s('rect', { x: -4, y: -4, width: TAM + 8, height: TAM + 8, rx: 10, 'class': 'moldura' }, g);
        s('rect', { x: 0, y: 0, width: TAM, height: TAM, rx: 8, fill: '#eef3f8' }, g);
        var ic = s('svg', { x: 4, y: 4, width: TAM - 8, height: TAM - 8, viewBox: '0 0 48 48' }, g);
        ic.innerHTML = BC.icones.corpo[d.tipo] || '';
        if (Wf && !Wf.ehAp(d) && Wf.ativo(d) && !Wf.associar(p).some(function (x) { return x.sta === d.id; })) { var sn = s('text', { x: TAM / 2, y: TAM + 34, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--texto)' }, g); sn.textContent = '📶✕ sem sinal'; }
        var t = s('text', { x: TAM / 2, y: TAM + 18, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 600, fill: 'var(--texto)' }, g); t.textContent = d.nome + (d.trava === 'travado' ? ' 🔒' : '');
      });
      area.classList.toggle('com-itens', p.dispositivos.length > 0);
    }

    function selecionar(id) {
      sel = id; selCabo = null; render();
      if (cb.aoSelecionar) cb.aoSelecionar(id ? modelo.dispositivo(id) : null);
    }
    function selecionarCabo(id) {
      selCabo = id; sel = null; render();
      if (cb.aoSelecionarCabo) cb.aoSelecionarCabo(id ? modelo.cabo(id) : null);
    }
    function definirOrigem(id) { origem = id; render(); previa(); }
    svg.addEventListener('contextmenu', function (ev) {
      var alvo = ev.target.closest && ev.target.closest('[data-id]');
      if (!alvo || !cb.aoMenu) return;
      ev.preventDefault();
      var r = alvo.getBoundingClientRect(), teclado = ev.clientX === 0 && ev.clientY === 0;
      cb.aoMenu(alvo.getAttribute('data-id'), teclado ? r.left + r.width / 2 : ev.clientX, teclado ? r.top + r.height / 2 : ev.clientY);
    });
    function focarSel() { var e = sel && gDisp.querySelector('[data-id="' + sel + '"]'); if (e) e.focus(); }

    svg.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0) return;
      var alvo = ev.target.closest && ev.target.closest('[data-id]'), alvoCabo = ev.target.closest && ev.target.closest('[data-cabo]');
      mundoMov = false;
      if (alvo && (ferr() === 'cabo' || ferr() === 'envio')) {
        arraste = { tipo: 'cabo-clique', id: alvo.getAttribute('data-id'), ini: foto(ev) };
      } else if (alvo) {
        var d = modelo.dispositivo(alvo.getAttribute('data-id')), m = mundo(ev);
        arraste = { tipo: so() ? 'disp-so' : 'disp', id: d.id, dx: d.x - m.x, dy: d.y - m.y, ini: foto(ev), antes: false };
        if (sel !== d.id) selecionar(d.id);
      } else if (alvoCabo && ferr() !== 'cabo' && ferr() !== 'envio' && !(cb.armado && cb.armado())) {
        arraste = { tipo: 'cabo-sel', id: alvoCabo.getAttribute('data-cabo'), ini: foto(ev) };
      } else {
        arraste = { tipo: 'pan', x: ev.clientX, y: ev.clientY, tx: tx, ty: ty, ini: foto(ev) };
      }
      try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* ok */ }
    });
    function foto(ev) { return { x: ev.clientX, y: ev.clientY }; }
    function previa() {
      while (gPrev.firstChild) gPrev.removeChild(gPrev.firstChild);
      var o = origem && modelo.dispositivo(origem);
      if (o) s('line', { x1: o.x, y1: o.y, x2: ultimo.x, y2: ultimo.y, stroke: 'var(--destaque)', 'stroke-width': 3, 'stroke-dasharray': '6 6' }, gPrev);
    }
    svg.addEventListener('pointermove', function (ev) {
      ultimo = mundo(ev); if (origem) previa();
      if (!arraste) return;
      var dist = Math.abs(ev.clientX - arraste.ini.x) + Math.abs(ev.clientY - arraste.ini.y);
      if (dist < 4 && !mundoMov) return;
      mundoMov = true;
      if (arraste.tipo === 'cabo-sel') arraste = { tipo: 'pan', x: arraste.ini.x, y: arraste.ini.y, tx: tx, ty: ty, ini: arraste.ini }; /* arrastar a partir do cabo move o fundo, não seleciona */
      if (arraste.tipo === 'cabo-clique' || arraste.tipo === 'disp-so') return;
      if (arraste.tipo === 'disp') {
        if (!arraste.antes) { modelo.iniciarMovimento(); arraste.antes = true; }
        var m = mundo(ev); modelo.mover(arraste.id, m.x + arraste.dx, m.y + arraste.dy, true); render();
      } else { tx = arraste.tx + ev.clientX - arraste.x; ty = arraste.ty + ev.clientY - arraste.y; aplicar(); }
    });
    function soltar(ev) {
      if (!arraste) return;
      var foiClique = !mundoMov, tipo = arraste.tipo, idA = arraste.id;
      arraste = null;
      if (tipo === 'cabo-clique') { if (cb.aoCliqueDisp) cb.aoCliqueDisp(idA); return; }
      if (tipo === 'cabo-sel') { if (foiClique) selecionarCabo(idA); return; }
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
      /* Reserva espaço para a barra de ferramentas e o zoom, que flutuam sobre o desenho */
      var mt = 56, mb = 8, fe = document.querySelector('.ferramentas');
      if (fe && fe.offsetParent) { var fr = fe.getBoundingClientRect(); if (fr.top - r.top > r.height / 2) mb = Math.max(mb, r.bottom - fr.top + 8); else mt = Math.max(mt, fr.bottom - r.top + 8); }
      var h = Math.max(60, r.height - mt - mb);
      z = Math.max(0.3, Math.min(1.5, Math.min(r.width / (x1 - x0), h / (y1 - y0))));
      tx = (r.width - (x1 - x0) * z) / 2 - x0 * z; ty = mt + (h - (y1 - y0) * z) / 2 - y0 * z; aplicar();
    }

    svg.addEventListener('keydown', function (ev) {
      var alvo = ev.target.closest && ev.target.closest('[data-id]');
      if (ev.key === '+' || ev.key === '=') { zoom(1.2); ev.preventDefault(); return; }
      if (ev.key === '-') { zoom(1 / 1.2); ev.preventDefault(); return; }
      if (ev.key === '0') { ajustar(); ev.preventDefault(); return; }
      if (!alvo) return;
      var id = alvo.getAttribute('data-id'), d = modelo.dispositivo(id), passo = ev.shiftKey ? 40 : 8;
      if (so() && (ev.key.indexOf('Arrow') === 0 || ev.key === 'Delete' || ev.key === 'Backspace')) return;
      var mv = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }[ev.key];
      if (mv) { ev.preventDefault(); modelo.mover(id, d.x + mv[0], d.y + mv[1]); render(); sel = id; focarSel(); if (cb.aoSelecionar) cb.aoSelecionar(modelo.dispositivo(id)); }
      else if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); if ((ferr() === 'cabo' || ferr() === 'envio') && cb.aoCliqueDisp) cb.aoCliqueDisp(id); else { selecionar(id); focarSel(); } }
      else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); modelo.remover(id); selecionar(null); if (cb.aoRemover) cb.aoRemover(d); }
    });
    svg.addEventListener('focusin', function (ev) {
      if (ferr() === 'cabo' || ferr() === 'envio') return; /* no toque o foco chega depois do clique e trocaria o painel do envio pelo do dispositivo */
      var alvo = ev.target.closest && ev.target.closest('[data-id]');
      if (alvo && alvo.getAttribute('data-id') !== sel) {
        sel = alvo.getAttribute('data-id'); selCabo = null; gCabos.querySelectorAll('.cabo.sel').forEach(function (g) { g.classList.remove('sel'); }); gCabos.querySelectorAll('.cabo-sel-fundo').forEach(function (n) { n.remove(); });
        gDisp.querySelectorAll('.disp').forEach(function (g) { var on = g.getAttribute('data-id') === sel; g.classList.toggle('sel', on); g.setAttribute('aria-pressed', on); });
        if (cb.aoSelecionar) cb.aoSelecionar(modelo.dispositivo(sel));
      }
    });

    modelo.aoMudar(function (tipo) {
      if (sel && !modelo.dispositivo(sel)) sel = null;
      if (selCabo && !modelo.cabo(selCabo)) selCabo = null;
      if (origem && !modelo.dispositivo(origem)) origem = null;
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
    return { camada: gAnim, defs: defs, ns: NS, mk: s, render: render, selecionar: selecionar, selecionarCabo: selecionarCabo, definirOrigem: definirOrigem, selecionadoCabo: function () { return selCabo; }, selecionado: function () { return sel; }, zoom: zoom, ajustar: ajustar, centro: centro, svg: svg, focarSel: focarSel };
  }
  BC.desenho = { criar: criar };
})();
