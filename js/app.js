/* Inicialização da página (L01): paleta, tema e alternâncias. Será ampliado em L02/L03. */
(function () {
  'use strict';
  var BC = window.BC;
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (html) e.innerHTML = html; return e; }
  function aviso(txt) { document.getElementById('avisos').textContent = txt; }

  var paleta = document.getElementById('paleta'), cat = null, grade = null;
  BC.catalogo.dispositivos.forEach(function (d) {
    if (d.categoria !== cat) { cat = d.categoria; paleta.appendChild(el('h2', {}, cat)); grade = el('div', { 'class': 'itens' }); paleta.appendChild(grade); }
    var b = el('button', { type: 'button', 'class': 'item', 'data-tipo': d.id, title: d.dica }, BC.icones.svg(d.id, 40) + '<span>' + d.nome + '</span>');
    b.addEventListener('click', function () { aviso(d.nome + ': ' + d.dica); });
    grade.appendChild(b);
  });

  var raiz = document.documentElement;
  document.getElementById('tema').addEventListener('click', function () {
    var novo = raiz.getAttribute('data-tema') === 'escuro' ? 'claro' : 'escuro';
    raiz.setAttribute('data-tema', novo);
    try { localStorage.setItem('bancada-tema', novo); } catch (e) {}
  });
  function par(a, b) {
    [a, b].forEach(function (x) { x.addEventListener('click', function () {
      a.setAttribute('aria-pressed', x === a); b.setAttribute('aria-pressed', x === b); }); });
  }
  par(document.getElementById('modo-tecnico'), document.getElementById('modo-graduacao'));
  var un = document.getElementById('unidade');
  un.addEventListener('click', function () {
    var bits = un.getAttribute('aria-pressed') !== 'true';
    un.setAttribute('aria-pressed', bits); un.textContent = bits ? 'bits' : 'bytes';
    BC.emBits = bits; aviso('Tamanhos em ' + (bits ? 'bits' : 'bytes'));
  });
})();
