/* Inicialização da página: paleta, modelo, desenho, arquivo, autosave, tema e alternâncias. */
(function () {
  'use strict';
  var BC = window.BC, CHAVE = 'bancada-autosave';
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (html) e.innerHTML = html; return e; }
  function $(id) { return document.getElementById(id); }
  function aviso(txt) { $('avisos').textContent = ''; setTimeout(function () { $('avisos').textContent = txt; }, 30); if (typeof ferr !== 'undefined' && (ferr === 'envio' || ferr === 'cabo') && /^(Envio|Emissor|Preencha|Primeira ponta|Cabo|Ligação|Coloque)|é equipamento de rede/.test(txt)) dica(txt); }
  /* Faixa visível com a instrução da ferramenta ativa (o #avisos fica só para leitor de tela) */
  function tempo_ativo() { return typeof tempo !== 'undefined' && tempo && tempo.ativo && tempo.ativo(); }
  function dica(txt) { var b = $('dica-ferr'); if (!b) return; var mudou = b.hidden === !!txt; b.hidden = !txt; if (mudou && typeof desenho !== 'undefined' && desenho && desenho.ajustar && !tempo_ativo()) setTimeout(function () { desenho.ajustar(); }, 0); $('dica-txt').textContent = txt || ''; }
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
  var fixo = false;
  function armar(tipo, fixar) {
    armado = tipo; fixo = !!(tipo && fixar);
    paleta.querySelectorAll('.item').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-tipo') === tipo); });
    area.classList.toggle('armado', !!tipo);
  }
  function colocar(tipo, x, y) {
    var d = modelo.adicionar(tipo, x, y);
    aviso(d.nome + ' colocado' + (fixo ? ' (Ctrl+clique mantém o item; Esc termina)' : ''));
    if (fixo) { desenho.render(); } else { armar(null); desenho.selecionar(d.id); }
    return d;
  }
  BC.catalogo.dispositivos.forEach(function (d) {
    if (d.categoria !== cat) { cat = d.categoria; var acs = cat === 'Acesso e provedor' ? ' cat-acesso' : cat === 'Mapa e WAN' ? ' cat-mapa' : ''; paleta.appendChild(el('h2', { 'class': acs.trim() }, cat)); grade = el('div', { 'class': 'itens' + acs }); paleta.appendChild(grade); }
    var b = el('button', { type: 'button', 'class': 'item', 'data-tipo': d.id, 'aria-pressed': 'false', title: d.dica }, BC.icones.svg(d.id, 40) + '<span>' + d.nome + '</span>');
    b.addEventListener('click', function (ev) {
      if (tempo.ativo()) { aviso('Volte à vista Lógica para editar a rede'); return; }
      if (ev.detail === 0) { /* teclado: coloca no centro, com deslocamento para não empilhar */
        var c = desenho.centro(); ofset = (ofset + 1) % 8; colocar(d.id, c.x + ofset * 30 - 100, c.y + ofset * 20 - 60);
      } else if (ev.ctrlKey || ev.metaKey) armar(d.id, true);
      else armar(armado === d.id && !fixo ? null : d.id, false);
    });
    grade.appendChild(b);
  });
  document.addEventListener('keydown', function (ev) {
    var campo = /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName);
    if (ev.key === 'Escape' && !$('menu-ctx')) {
      if (origemCabo) { origemCabo = null; desenho.definirOrigem(null); aviso('Ligação cancelada'); }
      else if (armado) { armar(null); aviso('Colocação cancelada'); }
      else if (ferr === 'cabo' || ferr === 'envio') { ferramenta('selecionar'); aviso('Ferramenta Selecionar'); }
    }
    if (campo && !((ev.ctrlKey || ev.metaKey) && ev.target.tagName === 'SELECT')) return;
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'z' || ev.key === 'Z')) { ev.preventDefault(); desfazer(); }
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'y' || ev.key === 'Y')) { ev.preventDefault(); refazer(); }
  });

  /* ---------- Desenho ---------- */
  var ferr = 'selecionar', origemCabo = null, tCabo = null, tPainel = null;
  var desenho = BC.desenho.criar(area, modelo, {
    ferramenta: function () { return ferr; },
    aoSelecionar: function (d) { clearTimeout(tCabo); clearTimeout(tPainel); if (d) { pn.dispositivo(d); if (BC.paineis && BC.paineis.reabrirSeFechadoPeloCabo) BC.paineis.reabrirSeFechadoPeloCabo(); } else pn.vazio(); },
    aoSelecionarCabo: function (c) { clearTimeout(tCabo); clearTimeout(tPainel); if (c) { pn.cabo(c); /* depois do clique do toque, para ele não cair no painel que acabou de abrir; só se o cabo continua selecionado */ tCabo = setTimeout(function () { if (desenho.selecionadoCabo() === c.id && BC.paineis && BC.paineis.abrirLateral) BC.paineis.abrirLateral(true); }, 350); } else pn.vazio(); },
    aoCliqueDisp: cliqueCabo,
    aoMenu: menuContexto,
    somenteLeitura: function () { return tempo.ativo(); },
    armado: function () { return !!armado; },
    estadoSim: function () { return typeof tempo !== 'undefined' && tempo && tempo.ativo() ? tempo.estadoSim() : null; },
    aoToqueVazio: function (x, y) { if (!armado || tempo.ativo()) return false; colocar(armado, x, y); return true; },
    aoRemover: function (d) { aviso(d.nome + ' apagado'); }
  });
  $('z-mais').addEventListener('click', function () { desenho.zoom(1.2); });
  $('z-menos').addEventListener('click', function () { desenho.zoom(1 / 1.2); });
  $('z-ajustar').addEventListener('click', function () { desenho.ajustar(); });

  /* ---------- Painel do item e ferramentas ---------- */
  var envios = BC.envios.criar({ modelo: modelo, aviso: aviso, lateral: $('lateral'), corpo: document.querySelector('#painel-rodape .painel-corpo'),
    simular: function () { simularAgora(); },
    abrirPainel: function () { clearTimeout(tPainel); tPainel = setTimeout(function () { if (!document.getElementById('en-form')) return; if (BC.paineis && BC.paineis.abrirLateral) BC.paineis.abrirLateral(true); var t = document.getElementById('en-tipo'); if (t) t.focus(); }, 350); },
    marcar: function (id) { desenho.definirOrigem(id); }, fecharForm: function () { clearTimeout(tPainel); pn.atualizar(); if (BC.paineis && BC.paineis.recolherLateral) BC.paineis.recolherLateral(); } });
  var pn = BC.painel.criar($('lateral'), modelo, { desenho: desenho, aviso: aviso, estadoSim: function () { return typeof tempo !== 'undefined' && tempo && tempo.ativo() ? tempo.estadoSim() : null; }, tabelas: function (id) { return tempo.tabelas(id); }, permitido: function (t) { return !atividade || atividade.tipoPermitido(t); },
    novoEnvio: function (id) { envios.formulario(null, { de: id }); }, editarEnvio: function (id) { envios.formulario(id); } });
  function ferramenta(f) {
    ferr = f; origemCabo = null; desenho.definirOrigem(null);
    envios.cancelar(); desenho.definirOrigem(null);
    $('f-selecionar').setAttribute('aria-pressed', f === 'selecionar'); $('f-cabo').setAttribute('aria-pressed', f === 'cabo'); $('f-envio').setAttribute('aria-pressed', f === 'envio');
    $('f-tipo-cabo').hidden = f !== 'cabo'; $('f-tipo-cabo-r').hidden = f !== 'cabo';
    area.classList.toggle('modo-cabo', f === 'cabo' || f === 'envio');
    dica(f === 'envio' ? 'Envio: toque no EMISSOR.' : f === 'cabo' ? 'Cabo: toque no 1º e depois no 2º dispositivo.' : '');
    if (f === 'cabo') armar(null);
  }
  $('f-selecionar').addEventListener('click', function () { ferramenta('selecionar'); aviso('Ferramenta Selecionar'); });
  $('dica-cancelar').addEventListener('click', function () { ferramenta('selecionar'); aviso('Ferramenta Selecionar'); $('f-selecionar').focus(); });
  $('f-cabo').addEventListener('click', function () { ferramenta(ferr === 'cabo' ? 'selecionar' : 'cabo'); if (ferr === 'cabo') aviso('Ferramenta Cabo: clique no primeiro dispositivo (primeira ponta) e depois no segundo (segunda ponta). Depois o cabo é solto. Esc cancela.'); });
  $('f-envio').addEventListener('click', function () { ferramenta(ferr === 'envio' ? 'selecionar' : 'envio'); if (ferr === 'envio') aviso('Envio: toque no EMISSOR e depois no RECEPTOR. Esc termina.'); });
  function cliqueCabo(id) {
    if (ferr === 'envio') { envios.cliqueDisp(id); return; }
    var d = modelo.dispositivo(id);
    if (!origemCabo) { origemCabo = id; desenho.definirOrigem(id); aviso('Primeira ponta em ' + d.nome + '. Clique no outro dispositivo para a segunda ponta.'); return; }
    if (origemCabo === id) { ferramenta('selecionar'); aviso('Ligação cancelada'); return; }
    var a = modelo.dispositivo(origemCabo), dist = Math.hypot(a.x - d.x, a.y - d.y), comp = Math.max(1, Math.round(dist / 10));
    try { var c = modelo.ligar(origemCabo, id, $('f-tipo-cabo').value, comp); aviso('Cabo ' + (BC.catalogo.cabo(c.tipo) || {}).nome + ' de ' + c.comprimento + ' m entre ' + a.nome + ' e ' + d.nome); }
    catch (e) { aviso(e.message); }
    /* Cada ponta é um clique. Depois da segunda, o cabo é solto: a ferramenta volta para Selecionar (o botão Cabo liga outro). */
    ferramenta('selecionar'); desenho.render();
  }

  /* ---------- Menu de contexto: Trocar por… ---------- */
  function fecharMenu(devolverFoco) {
    var m = $('menu-ctx'); if (!m) return; var alvo = m.getAttribute('data-alvo'); m.remove();
    if (devolverFoco) { var e = document.querySelector('[data-id="' + alvo + '"]'); if (e) e.focus(); }
  }
  function menuContexto(id, x, y) {
    fecharMenu(false);
    var d = modelo.dispositivo(id); if (!d) return;
    var m = el('div', { id: 'menu-ctx', role: 'menu', 'aria-label': 'Ações de ' + d.nome, 'data-alvo': id, 'class': 'menu-ctx' });
    m.appendChild(el('div', { 'class': 'menu-tit', role: 'presentation' }, 'Trocar ' + esc(d.nome) + ' por…'));
    BC.catalogo.dispositivos.filter(function (t) { return t.id !== d.tipo && atividade.tipoPermitido(t.id); }).forEach(function (t) {
      var b = el('button', { type: 'button', role: 'menuitem' }, BC.icones.svg(t.id, 24) + '<span>' + esc(t.nome) + '</span>');
      b.addEventListener('click', function () {
        var r = modelo.trocar(id, t.id); fecharMenu(false); desenho.render(); desenho.selecionar(id); desenho.focarSel();
        aviso(modelo.dispositivo(id).nome + ' trocado' + (r.removidos ? '; ' + r.removidos + ' cabo(s) removido(s) por falta de portas' : ', cabos mantidos'));
      });
      m.appendChild(b);
    });
    var ap = el('button', { type: 'button', role: 'menuitem', 'class': 'perigo' }, '<span>Apagar ' + esc(d.nome) + '</span>');
    ap.addEventListener('click', function () { fecharMenu(false); modelo.remover(id); desenho.selecionar(null); aviso(d.nome + ' apagado'); });
    m.appendChild(ap);
    document.body.appendChild(m);
    m.style.left = Math.max(4, Math.min(x, window.innerWidth - m.offsetWidth - 4)) + 'px';
    m.style.top = Math.max(4, Math.min(y, window.innerHeight - m.offsetHeight - 4)) + 'px';
    var itens = m.querySelectorAll('[role=menuitem]'); itens[0].focus();
    m.addEventListener('keydown', function (ev) {
      var i = Array.prototype.indexOf.call(itens, document.activeElement);
      if (ev.key === 'ArrowDown') { ev.preventDefault(); itens[(i + 1) % itens.length].focus(); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); itens[(i - 1 + itens.length) % itens.length].focus(); }
      else if (ev.key === 'Home') { ev.preventDefault(); itens[0].focus(); }
      else if (ev.key === 'End') { ev.preventDefault(); itens[itens.length - 1].focus(); }
      else if (ev.key === 'Escape' || ev.key === 'Tab') { ev.preventDefault(); ev.stopPropagation(); fecharMenu(true); }
    });
    setTimeout(function () { document.addEventListener('pointerdown', function fora(ev) { var mm = $('menu-ctx'); if (mm && !mm.contains(ev.target)) { fecharMenu(false); } document.removeEventListener('pointerdown', fora); }); }, 0);
  }

  /* ---------- Desfazer, refazer, apagar ---------- */
  function desfazer() { if (bloqueado()) return; if (modelo.desfazer()) { desenho.render(); pn.atualizar(); aviso('Desfeito'); } else aviso('Nada para desfazer'); }
  function refazer() { if (bloqueado()) return; if (modelo.refazer()) { desenho.render(); pn.atualizar(); aviso('Refeito'); } else aviso('Nada para refazer'); }
  $('b-ip').addEventListener('click', function () { if (bloqueado()) return; var r = modelo.enderecarAutomatico(); desenho.render(); pn.atualizarTabelas && pn.atualizarTabelas(); aviso('Endereços IP preenchidos.'); });
  $('b-desfazer').addEventListener('click', desfazer);
  $('b-refazer').addEventListener('click', refazer);
  function apagarCabo(cid) {
    var c = modelo.cabo(cid); if (!c) return; var a = modelo.dispositivo(c.a[0]), b = modelo.dispositivo(c.b[0]);
    modelo.removerCabo(cid); if (modelo.cabo(cid)) return;
    desenho.selecionarCabo(null); desenho.render(); if (BC.paineis && BC.paineis.recolherLateral) BC.paineis.recolherLateral();
    aviso('Cabo entre ' + (a ? a.nome : '?') + ' e ' + (b ? b.nome : '?') + ' apagado');
  }
  /* Delete ou Backspace apaga o cabo selecionado (a ponta de cada dispositivo continua apagando o dispositivo, no foco dele). */
  document.addEventListener('keydown', function (ev) {
    if ((ev.key !== 'Delete' && ev.key !== 'Backspace') || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName) || ev.target.closest && ev.target.closest('[data-id]')) return;
    var cid = desenho.selecionadoCabo(); if (!cid || planta.ativo() || bloqueado()) return; ev.preventDefault(); apagarCabo(cid);
  });
  $('b-apagar').addEventListener('click', function () {
    if (bloqueado() || planta.ativo()) return;
    var cid = desenho.selecionadoCabo(); if (cid && modelo.cabo(cid)) { apagarCabo(cid); return; }
    var id = desenho.selecionado(); if (!id) { aviso('Selecione um dispositivo ou um cabo para apagar'); return; }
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
    if (bloqueado()) return;
    if (modelo.projeto.dispositivos.length && !window.confirm('Começar um projeto novo? Dá para desfazer logo em seguida.')) return;
    modelo.novo(); desenho.selecionar(null); aviso('Projeto novo');
  });
  $('b-salvar').addEventListener('click', function () {
    var blob = new Blob([modelo.serializar()], { type: 'application/json' }), a = el('a', { href: URL.createObjectURL(blob), download: 'projeto.bancada' });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); aviso('Arquivo projeto.bancada baixado');
  });
  $('b-abrir').addEventListener('click', function () { if (!bloqueado()) $('arquivo').click(); });
  $('arquivo').addEventListener('change', function (ev) {
    var f = ev.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try { var obj = JSON.parse(r.result); modelo.carregar(obj); desenho.selecionar(null); desenho.ajustar(); aviso('Arquivo aberto: ' + f.name + (atividade.aoAbrirArquivo(obj) ? '. ' + atividade.aoAbrirArquivo(obj) : '')); }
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

  /* ---------- Vistas: Lógica (editar) e Tempo (simular) ---------- */
  var analise = BC.analise.criar({ modelo: modelo, lateral: $('lateral'), corpo: document.querySelector('#painel-rodape .painel-corpo'), aviso: aviso, fechar: function () { pn.atualizar(); } });
  var tempo = BC.tempo.criar({ modelo: modelo, desenho: desenho, aviso: aviso, area: area, corpo: document.querySelector('#painel-rodape .painel-corpo'), envios: envios, analise: analise, aoFalhas: function () { desenho.render(); pn.atualizar(); }, aoTick: function () { pn.atualizarTabelas(); } });
  var planta = BC.planta.criar({ modelo: modelo, area: area, corpo: document.querySelector('#painel-rodape .painel-corpo'), aviso: aviso });
  function vista(v) {
    var sim = v === 'tempo', pl = v === 'planta';
    if (sim) { ferramenta('selecionar'); armar(null); fecharMenu(false); planta.sair(); tempo.entrar(); if (BC.paineis && BC.paineis.garantirRodape) BC.paineis.garantirRodape(); } else { tempo.sair(); desenho.render(); pn.atualizar(); if (pl) { ferramenta('selecionar'); armar(null); fecharMenu(false); planta.entrar(); if (BC.paineis && BC.paineis.garantirRodape) BC.paineis.garantirRodape(); } else planta.sair(); }
    $('v-logica').setAttribute('aria-selected', v === 'logica'); $('v-logica').classList.toggle('ativo', v === 'logica');
    $('v-planta').setAttribute('aria-selected', pl); $('v-planta').classList.toggle('ativo', pl);
    $('v-tempo').setAttribute('aria-selected', sim); $('v-tempo').classList.toggle('ativo', sim);
    document.body.classList.toggle('em-simulacao', sim);
    envios.bloquear(sim); if (sim) envios.progresso({ med: { fluxos: {} }, t: 0, terminou: false });
  }
  /* Botão Simular: vai para a vista Tempo, volta ao zero e toca. Só começa a mexer porque a pessoa apertou o botão. */
  function simularAgora() {
    if (!modelo.projeto.envios.length) { aviso('Ainda não há envios. Use a ferramenta Envio: clique no emissor e depois no receptor.'); return; }
    if (!tempo.ativo()) vista('tempo'); else $('t-recomecar').click();
    var b = $('t-tocar');
    if (b && b.disabled) { /* Reduzir movimento ligado: nada anda sozinho; a pessoa avança com Passo */
      aviso('Reduzir movimento está ligado, então a animação não toca sozinha. Use Passo ou Próximo evento interessante para ver os pacotes.'); var ps = $('t-passo'); if (ps) ps.focus(); return;
    }
    if (b && b.getAttribute('aria-pressed') !== 'true') b.click();
    if (b) b.focus();
    aviso('Simulando: veja os pacotes andando nos cabos. Para pausar, use o botão Pausar ou a barra de espaço.');
  }
  $('f-simular').addEventListener('click', simularAgora);
  function aplicarEscala() {
    var e = modelo.projeto.meta.escala || 'predio';
    document.body.classList.toggle('escala-predio', e === 'predio'); document.body.classList.toggle('escala-acesso', e !== 'predio'); document.body.classList.toggle('escala-mapa', e === 'mapa');
    [['predio', 'b-esc-predio'], ['acesso', 'b-esc-acesso'], ['mapa', 'b-esc-mapa']].forEach(function (x) { var b = $(x[1]); b.classList.toggle('ativo', e === x[0] || (x[0] === 'acesso' && e === 'mapa')); b.setAttribute('aria-pressed', e === x[0]); });
  }
  $('b-esc-predio').addEventListener('click', function () { if (bloqueado()) return; modelo.definirEscala('predio'); aplicarEscala(); aviso('Escala Prédio: só a rede local.'); });
  $('b-esc-acesso').addEventListener('click', function () { if (bloqueado()) return; modelo.definirEscala('acesso'); aplicarEscala(); aviso('Escala Acesso: a paleta agora mostra os equipamentos do provedor.'); });
  $('b-esc-mapa').addEventListener('click', function () { if (bloqueado()) return; modelo.definirEscala('mapa'); aplicarEscala(); aviso('Escala Mapa: a paleta mostra a nuvem MAN, o roteador do provedor e os cabos de WAN (link dedicado, Metro Ethernet, MPLS).'); });
  modelo.aoMudar(function (tipo) { if (tipo === 'carregado' || tipo === 'tudo') aplicarEscala(); });
  aplicarEscala();
  $('v-logica').addEventListener('click', function () { vista('logica'); });
  $('v-planta').addEventListener('click', function () { vista('planta'); });
  $('v-tempo').addEventListener('click', function () { vista('tempo'); });
  function bloqueado() { if (tempo.ativo()) { aviso('Volte à vista Lógica para editar a rede'); return true; } return false; }
  ['click', 'change'].forEach(function (tipo) {
    $('lateral').addEventListener(tipo, function (ev) { if (tempo.ativo() && !(ev.target.closest && ev.target.closest('.aba, #pk-fechar'))) { ev.stopPropagation(); ev.preventDefault(); bloqueado(); } }, true);
  });
  /* ---------- Exemplos e Comparar ---------- */
  var exPainel = el('section', { id: 'exemplos', 'class': 'acess', role: 'region', 'aria-labelledby': 'ex-t', hidden: '' });
  exPainel.innerHTML = '<h2 id="ex-t">Exemplos</h2><p class="suave">Escolha um exemplo para abrir. A rede atual é trocada, mas dá para desfazer logo em seguida.</p><ul class="ex-lista"></ul><div class="linha"><button type="button" id="ex-fechar">Fechar</button></div>';
  document.body.appendChild(exPainel);
  BC.exemplos.lista.forEach(function (x) {
    var li = el('li', {}, '<strong>' + esc(x.nome) + '</strong> <span class="suave">(' + esc(x.nivel) + ')</span><br>' + esc(x.descricao) + '<br>');
    var b = el('button', { type: 'button' }, 'Abrir este exemplo'); li.appendChild(b); exPainel.querySelector('.ex-lista').appendChild(li);
    var bj = el('button', { type: 'button', title: 'Coloca este exemplo ao lado da rede atual, como um bloco' }, 'Juntar à rede atual'); li.appendChild(document.createTextNode(' ')); li.appendChild(bj);
    bj.addEventListener('click', function () {
      if (bloqueado()) return;
      var p = modelo.projeto, ex = x.montar(), maxX = -1e9, minY = 1e9, bMinX = 1e9, bMinY = 1e9;
      p.dispositivos.forEach(function (d) { maxX = Math.max(maxX, d.x); minY = Math.min(minY, d.y); });
      ex.dispositivos.forEach(function (d) { bMinX = Math.min(bMinX, d.x); bMinY = Math.min(bMinY, d.y); });
      var vazio = !p.dispositivos.length, r = modelo.inserirBloco(ex, vazio ? 0 : maxX + 220 - bMinX, vazio ? 0 : minY - bMinY, vazio ? '' : x.nome.split(':')[0].slice(0, 12));
      desenho.selecionar(null); desenho.render(); desenho.ajustar(); exemplos(false); aviso('Bloco juntado: ' + r.dispositivos + ' equipamentos e ' + r.cabos + ' cabos. Confira os endereços IP para não repetir.');
    });
    b.addEventListener('click', function () {
      if (bloqueado()) return;
      modelo.carregar(x.montar()); desenho.selecionar(null); desenho.render(); desenho.ajustar(); exemplos(false); aviso('Exemplo aberto: ' + x.nome);
    });
  });
  function exemplos(abrir) { exPainel.hidden = !abrir; $('b-exemplos').setAttribute('aria-expanded', abrir); if (abrir) exPainel.querySelector('button').focus(); else $('b-exemplos').focus(); }
  $('b-exemplos').addEventListener('click', function () { exemplos(exPainel.hidden); });
  $('ex-fechar').addEventListener('click', function () { exemplos(false); });
  exPainel.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); exemplos(false); } });
  var registro = BC.entrega.criarRegistro(modelo, window.localStorage);
  var atividade = BC.atividade.criar({ modelo: modelo, aviso: aviso, corpo: document.querySelector('#painel-rodape .painel-corpo'), botaoEntrega: $('b-entregar'), registro: registro, aoPaleta: aplicarPaleta });
  modelo.aoBloqueio(aviso);
  function aplicarPaleta() {
    var tit = null, algum = false;
    Array.prototype.slice.call(paleta.children).forEach(function (n) {
      if (n.tagName === 'H2') { if (tit) tit.hidden = !algum; tit = n; algum = false; }
      else n.querySelectorAll('.item').forEach(function (b) { var ok = atividade ? atividade.tipoPermitido(b.getAttribute('data-tipo')) : true; b.hidden = !ok; if (ok) algum = true; });
    });
    if (tit) tit.hidden = !algum;
  }
  aplicarPaleta();
  BC.planoEnd.criar({ modelo: modelo, botao: $('b-end') });
  BC.roteamentoUI.criar({ modelo: modelo, botao: $('b-rot') });
  BC.bgpUI.criar({ modelo: modelo, botao: $('b-bgp') });
  BC.falhasPcap.criar({ modelo: modelo, tempo: tempo, aviso: aviso, botao: document.getElementById('t-falhas') });
  BC.ajuda.criar({ modelo: modelo, corpo: document.querySelector('#painel-rodape .painel-corpo'), botao: $('b-ajuda') });
  BC.comparar.criar({ modelo: modelo, aviso: aviso, corpo: document.querySelector('#painel-rodape .painel-corpo') });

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
    [a, b].forEach(function (x) { x.addEventListener('click', function () { a.setAttribute('aria-pressed', x === a); b.setAttribute('aria-pressed', x === b); modelo.projeto.meta.modo = (x === a ? 'tecnico' : 'graduacao'); analise.modoMudou(); aviso(x === a ? 'Modo Técnico: diagnóstico' : 'Modo Graduação: previsão e fórmulas'); }); });
  }
  par($('modo-tecnico'), $('modo-graduacao'));
  var un = $('unidade');
  un.addEventListener('click', function () {
    var bits = un.getAttribute('aria-pressed') !== 'true';
    un.setAttribute('aria-pressed', bits); un.textContent = bits ? 'bits' : 'bytes';
    BC.emBits = bits; envios.lista(); analise.modoMudou(); aviso('Tamanhos em ' + (bits ? 'bits' : 'bytes'));
  });
})();
