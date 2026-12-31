/* Painéis redimensionáveis e colapsáveis (seção 15). Alças com mouse, toque e teclado; Alt+1/2/3/0.
   Em telas estreitas (< 900 px) os painéis viram gavetas. Redimensionar nunca mexe na simulação. */
(function () {
  'use strict';
  var BC = window.BC = window.BC || {};
  var CHAVE = 'bancada-paineis', ESTREITA = window.matchMedia('(max-width: 899px)'), MUITO_ESTREITA = window.matchMedia('(max-width: 599px)');
  var MIN = 160, FAIXA = 52, MIN_RODAPE = 64, PADRAO = { lp: 200, ll: 280, ar: 260, cp: false, cl: false, cr: false };
  var st = Object.assign({}, PADRAO);
  try { var s = JSON.parse(localStorage.getItem(CHAVE) || '{}'); Object.keys(PADRAO).forEach(function (k) { if (s[k] !== undefined) st[k] = s[k]; }); } catch (e) { /* padrão */ }

  function $(id) { return document.getElementById(id); }
  var raiz = document.documentElement;
  var defs = {
    paleta: { painel: $('painel-paleta'), alca: $('alca-paleta'), eixo: 'x', lado: 'esq', tam: 'lp', col: 'cp', nome: 'Dispositivos', tecla: '1' },
    lateral: { painel: $('painel-lateral'), alca: $('alca-lateral'), eixo: 'x', lado: 'dir', tam: 'll', col: 'cl', nome: 'Item selecionado', tecla: '2' },
    rodape: { painel: $('painel-rodape'), alca: $('alca-rodape'), eixo: 'y', lado: 'baixo', tam: 'ar', col: 'cr', nome: 'Atividade e tempo', tecla: '3' }
  };
  var ordem = ['paleta', 'lateral', 'rodape'];

  function guardar() { if (!ESTREITA.matches) try { localStorage.setItem(CHAVE, JSON.stringify(st)); } catch (e) { /* ok */ } }
  function limites(d) {
    if (d.eixo === 'x') return { min: MIN, max: Math.max(MIN, Math.floor(window.innerWidth * 0.5)) };
    return { min: MIN_RODAPE, max: Math.max(MIN_RODAPE, Math.floor(window.innerHeight * 0.5)) };
  }
  function aviso(t) { var a = $('avisos'); if (a) { a.textContent = ''; setTimeout(function () { a.textContent = t; }, 30); } }

  function aplicar() {
    var est = ESTREITA.matches;
    ordem.forEach(function (n) {
      var d = defs[n], col = !!st[d.col], p = d.painel, tam = st[d.tam], l = limites(d);
      tam = Math.max(l.min, Math.min(l.max, tam)); st[d.tam] = tam;
      p.classList.toggle('colapsado', col);
      var v = col ? (d.eixo === 'x' ? FAIXA : 48) : tam;
      if (d.tam === 'lp') raiz.style.setProperty('--lp', v + 'px');
      if (d.tam === 'll') raiz.style.setProperty('--ll', v + 'px');
      if (d.tam === 'ar') raiz.style.setProperty('--ar', v + 'px');
      var b = p.querySelector('.painel-topo button');
      if (b) { b.setAttribute('aria-expanded', !col); b.setAttribute('aria-label', (col ? 'Abrir painel ' : 'Recolher painel ') + d.nome + ' (Alt+' + d.tecla + ')'); b.title = b.getAttribute('aria-label'); }
      var a = d.alca;
      a.setAttribute('aria-orientation', d.eixo === 'x' ? 'vertical' : 'horizontal');
      a.setAttribute('aria-label', 'Ajustar tamanho: ' + d.nome + '. Setas mudam, Enter recolhe, duplo clique restaura.');
      a.setAttribute('aria-controls', p.id);
      a.setAttribute('aria-valuemin', l.min); a.setAttribute('aria-valuemax', l.max); a.setAttribute('aria-valuenow', tam);
      a.classList.toggle('travada', col);
    });
  }
  function mudar(n, valor) { var d = defs[n], l = limites(d); st[d.tam] = Math.max(l.min, Math.min(l.max, Math.round(valor))); if (st[d.col]) st[d.col] = false; aplicar(); guardar(); }
  function alternar(n, forcar) {
    if (n === 'lateral') fechadoPeloCabo = false;
    var d = defs[n], novo = forcar === undefined ? !st[d.col] : forcar;
    st[d.col] = novo;
    if (ESTREITA.matches && !novo && MUITO_ESTREITA.matches) ordem.forEach(function (o) { if (o !== n && o !== 'rodape') st[defs[o].col] = true; });
    aplicar(); guardar();
    aviso('Painel ' + d.nome + (novo ? ' recolhido' : ' aberto'));
  }
  function restaurar() {
    Object.keys(PADRAO).forEach(function (k) { st[k] = PADRAO[k]; });
    if (ESTREITA.matches) { st.cp = true; st.cl = true; st.cr = true; }
    aplicar(); guardar(); aviso('Painéis restaurados');
  }

  ordem.forEach(function (n) {
    var d = defs[n], topo = d.painel.querySelector('.painel-topo');
    var seta = d.eixo === 'y' ? ['▾', '▴'] : d.lado === 'esq' ? ['◂', '▸'] : ['▸', '◂'];
    topo.innerHTML = '<button type="button"><span class="rot-aberto" aria-hidden="true">' + seta[0] + ' Recolher</span><span class="rot-fechado rot" aria-hidden="true">' + seta[1] + ' ' + d.nome + '</span></button>';
    topo.querySelector('button').addEventListener('click', function () { alternar(n); });

    var a = d.alca, ini = null;
    a.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0 || st[d.col]) return;
      ini = { x: ev.clientX, y: ev.clientY, v: st[d.tam] }; a.classList.add('arrastando');
      try { a.setPointerCapture(ev.pointerId); } catch (e) { /* ok */ }
      ev.preventDefault();
    });
    a.addEventListener('pointermove', function (ev) {
      if (!ini) return;
      var dx = ev.clientX - ini.x, dy = ev.clientY - ini.y;
      mudar(n, d.eixo === 'y' ? ini.v - dy : d.lado === 'esq' ? ini.v + dx : ini.v - dx);
    });
    function fim() { ini = null; a.classList.remove('arrastando'); }
    a.addEventListener('pointerup', fim); a.addEventListener('pointercancel', fim);
    a.addEventListener('dblclick', function () { st[d.tam] = PADRAO[d.tam]; st[d.col] = false; aplicar(); guardar(); aviso('Tamanho padrão do painel ' + d.nome); });
    a.addEventListener('keydown', function (ev) {
      var passo = ev.shiftKey ? 64 : 16, l = limites(d), cresce = 0;
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alternar(n); return; }
      if (ev.key === 'Home') { ev.preventDefault(); mudar(n, l.min); return; }
      if (ev.key === 'End') { ev.preventDefault(); mudar(n, l.max); return; }
      if (d.eixo === 'x') { if (ev.key === 'ArrowRight') cresce = d.lado === 'esq' ? 1 : -1; if (ev.key === 'ArrowLeft') cresce = d.lado === 'esq' ? -1 : 1; }
      else { if (ev.key === 'ArrowUp') cresce = 1; if (ev.key === 'ArrowDown') cresce = -1; }
      if (cresce) { ev.preventDefault(); mudar(n, st[d.tam] + cresce * passo); }
    });
  });

  document.addEventListener('keydown', function (ev) {
    if (!ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var n = { '1': 'paleta', '2': 'lateral', '3': 'rodape' }[ev.key];
    if (n) { ev.preventDefault(); alternar(n); } else if (ev.key === '0') { ev.preventDefault(); restaurar(); }
    if (ev.key === 'Escape') return;
  });
  /* Esc fecha a gaveta aberta em telas estreitas. */
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape' || !ESTREITA.matches) return;
    var aberta = ['paleta', 'lateral'].filter(function (n) { return !st[defs[n].col]; })[0];
    if (aberta && document.getElementById('painel-' + aberta).contains(document.activeElement)) { alternar(aberta, true); document.querySelector('#painel-' + aberta + ' .painel-topo button').focus(); }
  });

  function aoMudarTela() { if (ESTREITA.matches) { st.cp = true; st.cl = true; st.cr = true; } else { try { var s = JSON.parse(localStorage.getItem(CHAVE) || '{}'); st.cp = !!s.cp; st.cl = !!s.cl; st.cr = !!s.cr; } catch (e) { st.cp = false; st.cl = false; st.cr = false; } } aplicar(); }
  if (ESTREITA.addEventListener) ESTREITA.addEventListener('change', aoMudarTela);
  window.addEventListener('resize', aplicar);
  if (ESTREITA.matches) { st.cp = true; st.cl = true; st.cr = true; }
  aplicar();
  /* No celular o rodapé começa recolhido (sobra mais espaço para o desenho); a vista Tempo o abre, porque tem os controles da simulação. */
  function garantirRodape() { if (ESTREITA.matches && st.cr) alternar('rodape', false); }
  /* No celular o painel do item é uma gaveta: abre ao tocar num cabo e fecha depois de apagar. */
  /* No celular, tocar fora da gaveta aberta fecha a gaveta (o toque segue para o desenho normalmente). */
  document.addEventListener('pointerdown', function (ev) {
    if (!ESTREITA.matches) return;
    ['paleta', 'lateral'].forEach(function (n) {
      var d = defs[n]; if (st[d.col] || d.painel.contains(ev.target)) return;
      if (ev.target.closest && ev.target.closest('[role="dialog"], .acess, [id$="-jan"], .topo, #menu-ctx, .access-button, [vw]')) return;
      alternar(n, true);
    });
  }, true);
  /* `sempre`: também em tela larga (tablet, celular deitado ou "site para computador"), usado pelo painel do cabo */
  var fechadoPeloCabo = false;
  function abrirLateral(sempre) { if ((sempre === true || ESTREITA.matches || fechadoPeloCabo) && st.cl) alternar('lateral', false); }
  function recolherLateral(sempre) { if ((sempre === true || ESTREITA.matches) && !st.cl) { alternar('lateral', true); fechadoPeloCabo = sempre === true && !ESTREITA.matches; } }
  function reabrirSeFechadoPeloCabo() { if (fechadoPeloCabo && st.cl) alternar('lateral', false); }
  BC.paineis = { reabrirSeFechadoPeloCabo: reabrirSeFechadoPeloCabo, abrirLateral: abrirLateral, recolherLateral: recolherLateral, alternar: alternar, restaurar: restaurar, estado: st, garantirRodape: garantirRodape };
})();
