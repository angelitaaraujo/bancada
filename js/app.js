/* Inicialização da página: paleta, modelo, desenho, arquivo, autosave, tema e alternâncias. */
(function () {
  'use strict';
  var BC = window.BC, CHAVE = 'bancada-autosave';
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (html) e.innerHTML = html; return e; }
  function $(id) { return document.getElementById(id); }
  function aviso(txt) { $('avisos').textContent = ''; setTimeout(function () { $('avisos').textContent = txt; }, 30); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- Modelo (com recuperação do autosave) ---------- */
  var inicial = null;
  try { var salvo = localStorage.getItem(CHAVE); if (salvo) inicial = JSON.parse(salvo); } catch (e) { inicial = null; }
  var modelo;
  try { modelo = BC.modelo.criar(inicial); } catch (e) { modelo = BC.modelo.criar(); }
  BC.app = { modelo: modelo };

  /* ---------- Paleta e colocação ---------- */
  var armado = null, ofset = 0, area = document.querySelector('.area');
  var paleta = $('paleta'), cat = null, grade = null;
  function armar(tipo) {
    armado = tipo;
    paleta.querySelectorAll('.item').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-tipo') === tipo); });
    area.classList.toggle('armado', !!tipo);
  }
  function colocar(tipo, x, y) {
    var d = modelo.adicionar(tipo, x, y);
    desenho.selecionar(d.id);
    aviso(d.nome + ' colocado');
    return d;
  }
  BC.catalogo.dispositivos.forEach(function (d) {
    if (d.categoria !== cat) { cat = d.categoria; paleta.appendChild(el('h2', {}, cat)); grade = el('div', { 'class': 'itens' }); paleta.appendChild(grade); }
    var b = el('button', { type: 'button', 'class': 'item', 'data-tipo': d.id, 'aria-pressed': 'false', title: d.dica }, BC.icones.svg(d.id, 40) + '<span>' + d.nome + '</span>');
    b.addEventListener('click', function (ev) {
      if (ev.detail === 0) { /* teclado: coloca no centro, com deslocamento para não empilhar */
        var c = desenho.centro(); ofset = (ofset + 1) % 8; colocar(d.id, c.x + ofset * 30 - 100, c.y + ofset * 20 - 60);
      } else armar(armado === d.id ? null : d.id);
    });
    grade.appendChild(b);
  });
  document.addEventListener('keydown', function (ev) {
    var campo = /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName);
    if (ev.key === 'Escape' && armado) { armar(null); aviso('Colocação cancelada'); }
    if (campo) return;
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'z' || ev.key === 'Z')) { ev.preventDefault(); desfazer(); }
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'y' || ev.key === 'Y')) { ev.preventDefault(); refazer(); }
  });

  /* ---------- Desenho ---------- */
  var desenho = BC.desenho.criar(area, modelo, {
    aoSelecionar: painel,
    aoToqueVazio: function (x, y) { if (!armado) return false; colocar(armado, x, y); return true; },
    aoRemover: function (d) { aviso(d.nome + ' apagado'); }
  });
  $('z-mais').addEventListener('click', function () { desenho.zoom(1.2); });
  $('z-menos').addEventListener('click', function () { desenho.zoom(1 / 1.2); });
  $('z-ajustar').addEventListener('click', function () { desenho.ajustar(); });

  /* ---------- Painel do item (abas completas vêm no L03) ---------- */
  function painel(d) {
    var p = $('lateral');
    if (!d) { p.innerHTML = '<h2>Item selecionado</h2><p>Nada selecionado.</p>'; return; }
    var t = BC.catalogo.dispositivo(d.tipo), cabos = modelo.projeto.cabos.filter(function (c) { return c.a[0] === d.id || c.b[0] === d.id; });
    p.innerHTML = '<h2>Item selecionado</h2><label for="p-nome">Nome</label><input type="text" id="p-nome" maxlength="30" value="' + esc(d.nome) + '">' +
      '<dl><dt>Tipo</dt><dd>' + esc(t ? t.nome : d.tipo) + '</dd><dt>Camadas em que atua</dt><dd>' + (t ? t.camadas.join(', ') : '') + '</dd>' +
      '<dt>Endereço MAC</dt><dd>' + esc(d.config.mac) + '</dd><dt>Portas</dt><dd>' + d.portas.length + ' de ' + BC.util.fmtTaxa(d.portas[0].nic) + ' (' + cabos.length + ' em uso)</dd></dl>' +
      '<p>' + esc(t ? t.dica : '') + '</p>';
    $('p-nome').addEventListener('change', function (ev) { modelo.renomear(d.id, ev.target.value); });
  }

  /* ---------- Desfazer, refazer, apagar ---------- */
  function desfazer() { if (modelo.desfazer()) { desenho.render(); painel(desenho.selecionado() && modelo.dispositivo(desenho.selecionado())); aviso('Desfeito'); } else aviso('Nada para desfazer'); }
  function refazer() { if (modelo.refazer()) { desenho.render(); painel(desenho.selecionado() && modelo.dispositivo(desenho.selecionado())); aviso('Refeito'); } else aviso('Nada para refazer'); }
  $('b-desfazer').addEventListener('click', desfazer);
  $('b-refazer').addEventListener('click', refazer);
  $('b-apagar').addEventListener('click', function () {
    var id = desenho.selecionado(); if (!id) { aviso('Selecione um dispositivo para apagar'); return; }
    var d = modelo.dispositivo(id); modelo.remover(id); desenho.selecionar(null); aviso(d.nome + ' apagado');
  });

  /* ---------- Arquivo e autosave ---------- */
  var tempoSalvo = null;
  function marcarSalvo() { var h = new Date(); $('salvo').textContent = 'Salvo ✓ ' + ('0' + h.getHours()).slice(-2) + ':' + ('0' + h.getMinutes()).slice(-2); }
  function autosalvar() {
    clearTimeout(tempoSalvo); $('salvo').textContent = 'Salvando…';
    tempoSalvo = setTimeout(function () {
      try { localStorage.setItem(CHAVE, JSON.stringify(modelo.projeto)); marcarSalvo(); }
      catch (e) { $('salvo').textContent = 'Não foi possível salvar neste navegador. Use Salvar.'; }
    }, 400);
  }
  modelo.aoMudar(autosalvar);
  marcarSalvo();
  $('b-novo').addEventListener('click', function () {
    if (modelo.projeto.dispositivos.length && !window.confirm('Começar um projeto novo? Dá para desfazer logo em seguida.')) return;
    modelo.novo(); desenho.selecionar(null); aviso('Projeto novo');
  });
  $('b-salvar').addEventListener('click', function () {
    var blob = new Blob([modelo.serializar()], { type: 'application/json' }), a = el('a', { href: URL.createObjectURL(blob), download: 'projeto.bancada' });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); aviso('Arquivo projeto.bancada baixado');
  });
  $('b-abrir').addEventListener('click', function () { $('arquivo').click(); });
  $('arquivo').addEventListener('change', function (ev) {
    var f = ev.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try { modelo.carregar(JSON.parse(r.result)); desenho.selecionar(null); desenho.ajustar(); aviso('Arquivo aberto: ' + f.name); }
      catch (e) { aviso('Não consegui abrir este arquivo: ' + e.message); window.alert('Não consegui abrir este arquivo.\n' + e.message); }
    };
    r.readAsText(f); ev.target.value = '';
  });
  desenho.ajustar();

  /* ---------- Tema, modo e unidade ---------- */
  var P = BC.prefs, ordemTemas = ['claro', 'escuro', 'contraste'], nomesTemas = { claro: 'claro', escuro: 'escuro', contraste: 'alto contraste' };
  $('tema').addEventListener('click', function () {
    var novo = ordemTemas[(ordemTemas.indexOf(P.dados.tema) + 1) % 3];
    P.definir('tema', novo); sincronizarPainel(); aviso('Tema ' + nomesTemas[novo]);
  });

  /* ---------- Menu em telas estreitas ---------- */
  $('b-menu').addEventListener('click', function () {
    var topo = document.querySelector('.topo'), aberto = !topo.classList.contains('menu-aberto');
    topo.classList.toggle('menu-aberto', aberto); this.setAttribute('aria-expanded', aberto);
  });

  /* ---------- Painel Acessibilidade (Alt+A) ---------- */
  var ac = $('acess'), abrirBtn = $('b-acess');
  function amostras() {
    var h = ''; for (var i = 0; i < 8; i++) h += '<span style="background:' + P.estiloFluxo(i).cor + '"></span>';
    $('amostras').innerHTML = h;
  }
  function sincronizarPainel() {
    var d = P.dados;
    ac.querySelectorAll('input[name=tema]').forEach(function (r) { r.checked = r.value === d.tema; });
    ac.querySelectorAll('input[name=paleta]').forEach(function (r) { r.checked = r.value === d.paleta; });
    $('a-fonte').value = d.fonte; $('a-fonte-v').textContent = d.fonte + '%';
    $('a-facil').checked = d.facil; $('a-linhas').checked = d.linhas; $('a-calmo').checked = d.calmo; $('a-movimento').checked = d.movimento;
    $('a-desenho').value = String(d.desenho); amostras();
  }
  function painelAcess(abrir) {
    ac.hidden = !abrir; abrirBtn.setAttribute('aria-expanded', abrir);
    if (abrir) { sincronizarPainel(); var r = ac.querySelector('input:checked') || ac.querySelector('input'); r.focus(); }
    else abrirBtn.focus();
  }
  abrirBtn.addEventListener('click', function () { painelAcess(ac.hidden); });
  $('a-fechar').addEventListener('click', function () { painelAcess(false); });
  ac.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); painelAcess(false); } });
  document.addEventListener('keydown', function (ev) { if (ev.altKey && (ev.key === 'a' || ev.key === 'A')) { ev.preventDefault(); painelAcess(ac.hidden); } });
  ac.querySelectorAll('input[name=tema]').forEach(function (r) { r.addEventListener('change', function () { P.definir('tema', r.value); aviso('Tema ' + nomesTemas[r.value]); }); });
  ac.querySelectorAll('input[name=paleta]').forEach(function (r) { r.addEventListener('change', function () { P.definir('paleta', r.value); amostras(); aviso('Cores dos envios: ' + r.parentNode.textContent.trim().split(' (')[0]); }); });
  $('a-fonte').addEventListener('input', function (ev) { P.definir('fonte', +ev.target.value); $('a-fonte-v').textContent = ev.target.value + '%'; });
  $('a-facil').addEventListener('change', function (ev) { P.definir('facil', ev.target.checked); });
  $('a-linhas').addEventListener('change', function (ev) { P.definir('linhas', ev.target.checked); });
  $('a-calmo').addEventListener('change', function (ev) { P.definir('calmo', ev.target.checked); });
  $('a-movimento').addEventListener('change', function (ev) { P.definir('movimento', ev.target.checked); });
  $('a-desenho').addEventListener('change', function (ev) { P.definir('desenho', +ev.target.value); });
  $('a-padrao').addEventListener('click', function () { P.padrao(); sincronizarPainel(); aviso('Preferências voltaram ao padrão'); });
  function par(a, b) {
    [a, b].forEach(function (x) { x.addEventListener('click', function () { a.setAttribute('aria-pressed', x === a); b.setAttribute('aria-pressed', x === b); modelo.projeto.meta.modo = (x === a ? 'tecnico' : 'graduacao'); }); });
  }
  par($('modo-tecnico'), $('modo-graduacao'));
  var un = $('unidade');
  un.addEventListener('click', function () {
    var bits = un.getAttribute('aria-pressed') !== 'true';
    un.setAttribute('aria-pressed', bits); un.textContent = bits ? 'bits' : 'bytes';
    BC.emBits = bits; aviso('Tamanhos em ' + (bits ? 'bits' : 'bytes'));
  });
})();
