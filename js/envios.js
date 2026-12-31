/* Envios de dados: formulário (painel lateral), lista no rodapé com símbolo, estado e progresso. */
(function () {
  'use strict';
  var BC = window.BC;
  var TIPOS = [
    ['arquivo', 'Arquivo (TCP)', 'Um arquivo de tamanho conhecido. O TCP divide em segmentos, espera confirmações (ACK) e reenvia o que se perde.'],
    ['fluxo', 'Fluxo contínuo (UDP)', 'Manda pacotes num ritmo constante, sem confirmação. Parece voz ou vídeo ao vivo.'],
    ['rajadas', 'Rajadas (UDP)', 'Manda vários pacotes de uma vez, de tempos em tempos.'],
    ['pacote', 'Pacote único', 'Um pacote só, para ver o caminho que ele faz.'],
    ['ping', 'Ping', 'Pergunta "você está aí?" e mede o tempo da resposta (RTT).'],
    ['traceroute', 'Traceroute', 'Descobre o caminho: manda pacotes com TTL 1, 2, 3… Cada roteador que zera o TTL responde "o tempo acabou" e revela o seu endereço. Precisa de endereços IP.']
  ];
  var TAM = [['1', 'B'], ['1000', 'kB'], ['1000000', 'MB'], ['1000000000', 'GB']];
  var TAXA = [['1000', 'kb/s'], ['1000000', 'Mb/s'], ['1000000000', 'Gb/s']];
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function opts(l, atual) { return l.map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(atual) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
  /* melhor unidade para mostrar um valor no formulário */
  function melhor(valor, lista) { var u = lista[0]; lista.forEach(function (x) { if (valor >= +x[0] && valor % +x[0] === 0) u = x; else if (valor >= +x[0] && !(valor % +x[0])) u = x; }); return { v: valor / +u[0], u: u[0] }; }
  function caminhoForma(nome, r) {
    function poli(p) { return 'M' + p.map(function (q) { return (q[0] * r).toFixed(1) + ' ' + (q[1] * r).toFixed(1); }).join('L') + 'Z'; }
    switch (nome) {
      case 'circulo': return 'M' + (-r) + ' 0A' + r + ' ' + r + ' 0 1 0 ' + r + ' 0A' + r + ' ' + r + ' 0 1 0 ' + (-r) + ' 0Z';
      case 'quadrado': return poli([[-1, -1], [1, -1], [1, 1], [-1, 1]]);
      case 'triangulo': return poli([[0, -1.2], [1.1, 0.9], [-1.1, 0.9]]);
      case 'losango': return poli([[0, -1.3], [1.1, 0], [0, 1.3], [-1.1, 0]]);
      case 'hexagono': return poli([[1.1, 0], [0.55, 0.95], [-0.55, 0.95], [-1.1, 0], [-0.55, -0.95], [0.55, -0.95]]);
      case 'cruz': return poli([[0.4, -1.1], [0.4, -0.4], [1.1, -0.4], [1.1, 0.4], [0.4, 0.4], [0.4, 1.1], [-0.4, 1.1], [-0.4, 0.4], [-1.1, 0.4], [-1.1, -0.4], [-0.4, -0.4], [-0.4, -1.1]]);
      case 'estrela': { var p = []; for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 0.5 : 1.25; p.push([Math.cos(a) * rr, Math.sin(a) * rr]); } return poli(p); }
      default: return 'M' + (-r * 0.4) + ' ' + (-r) + 'A' + r + ' ' + r + ' 0 1 0 ' + (-r * 0.4) + ' ' + r + 'A' + r * 0.8 + ' ' + r * 0.8 + ' 0 0 1 ' + (-r * 0.4) + ' ' + (-r) + 'Z';
    }
  }
  /* símbolo do envio i: forma + padrão (o padrão vem de #pf-i, definido pela vista Tempo) + número */
  function simbolo(i) {
    var st = BC.prefs.estiloFluxo(i);
    return '<svg class="simb" width="28" height="28" viewBox="-14 -14 28 28" aria-hidden="true" focusable="false"><path d="' + caminhoForma(st.forma, 10) +
      '" fill="url(#pf-' + (i % 8) + ')" stroke="var(--contorno-fluxo)" stroke-width="1.6"/><text x="0" y="3.5" text-anchor="middle" font-size="10" font-weight="700" fill="var(--contorno-fluxo)" stroke="var(--painel)" stroke-width="2.4" paint-order="stroke">' + st.numero + '</text></svg>';
  }

  function criar(ctx) {
    var modelo = ctx.modelo, lateral = ctx.lateral, U = BC.util, editando = null, pre = null, bloqueado = false, prog = null;
    var secao = document.createElement('section'); secao.id = 'envios'; secao.setAttribute('aria-label', 'Envios de dados');
    ctx.corpo.insertBefore(secao, ctx.corpo.firstChild);
    function $(id) { return lateral.querySelector('#' + id); }
    function hosts() { return modelo.projeto.dispositivos.filter(function (d) { var t = BC.catalogo.dispositivo(d.tipo); return t && t.comportamento === 'host'; }); }
    function nome(id) { var d = modelo.dispositivo(id); return d ? d.nome : '(apagado)'; }
    function rotuloTipo(t) { var x = TIPOS.filter(function (y) { return y[0] === t; })[0]; return x ? x[1] : t; }

    function resumo(e) {
      var u = BC.emBits;
      switch (e.tipo) {
        case 'arquivo': return 'arquivo de ' + U.fmtTamanho(e.tamanho, u) + ' (= ' + U.fmtTamanho(e.tamanho, !u) + ', TCP)';
        case 'fluxo': return 'fluxo de ' + U.fmtTaxa(e.taxa) + ' por ' + U.fmtTempo(e.duracao || 10) + ' (UDP)';
        case 'rajadas': return (e.rajadas || 5) + ' rajadas de ' + (e.pacotes || 10) + ' pacotes (UDP)';
        case 'ping': return (e.repeticoes || 1) + ' ping(s)';
        case 'traceroute': return 'traceroute (até ' + (e.saltos || 12) + ' saltos)';
        default: return 'pacote de ' + U.fmtTamanho(e.tamanho || 1000, u);
      }
    }
    function estado(e, i) {
      if (!prog) return { txt: 'ainda não simulado', frac: null };
      var f = prog.med.fluxos[e.id];
      if (!f || (f.enviados === 0 && prog.t < (e.inicio || 0))) return { txt: 'ainda não começou', frac: 0 };
      var n = i + 1;
      if (e.tipo === 'arquivo') {
        var frac = e.tamanho ? Math.min(1, f.bytesEntregues / e.tamanho) : 0;
        return { txt: f.concluidoEm !== null ? '✓ concluído' : '… em andamento: ' + U.fmtTamanho(f.bytesEntregues, BC.emBits) + ' de ' + U.fmtTamanho(e.tamanho, BC.emBits), frac: frac };
      }
      if (e.tipo === 'traceroute') { var tn = f.trace ? Object.keys(f.trace).length : 0, tf = f.trace && Object.keys(f.trace).some(function (k) { return f.trace[k].fim; }); return { txt: tf ? '✓ chegou ao destino em ' + tn + ' salto(s)' : (prog.terminou ? '✕ o rastro parou no salto ' + tn : '… ' + tn + ' salto(s) descoberto(s)'), frac: tf ? 1 : null }; }
      if (e.tipo === 'ping') return { txt: (f.rtts.length ? '✓ ' + f.rtts.length + ' resposta(s), último RTT ' + U.fmtTempo(f.rtts[f.rtts.length - 1]) : '… sem resposta ainda'), frac: Math.min(1, f.rtts.length / (e.repeticoes || 1)) };
      var perd = f.perdidos ? ', ' + f.perdidos + ' perdido(s) ✕' : '';
      return { txt: (prog.terminou ? '✓ terminou: ' : '… ') + f.entregues + ' de ' + f.enviados + ' entregues' + perd, frac: f.enviados ? f.entregues / f.enviados : 0 };
    }

    /* ---------- Lista no rodapé ---------- */
    function lista() {
      var envios = modelo.projeto.envios, h = '<div class="envios-topo"><h2 id="envios-t">Envios</h2><button type="button" id="en-novo"' + (bloqueado ? ' disabled' : '') + ' title="Cria um envio de dados (também: ferramenta Envio na barra)">+ Novo envio</button></div>';
      if (!envios.length) h += '<p class="suave">Nenhum envio ainda. Use a ferramenta Envio (clique no emissor e depois no receptor) ou o botão "Novo envio".</p>';
      else {
        h += '<ul class="envios-lista" aria-labelledby="envios-t">';
        envios.forEach(function (e, i) {
          var s = estado(e, i), st = BC.prefs.estiloFluxo(i);
          h += '<li data-envio="' + e.id + '">' + simbolo(i) + '<div class="env-txt"><strong>Envio ' + (i + 1) + ' — ' + esc(rotuloTipo(e.tipo)) + '</strong> <span class="suave">(' + st.forma + ', ' + st.padrao + ')</span><br>' +
            esc(nome(e.de)) + ' → ' + esc(nome(e.para)) + ': ' + esc(resumo(e)) + (e.inicio ? ', começa em ' + esc(U.fmtTempo(e.inicio)) : '') + '<br><span class="env-estado">' + esc(s.txt) + '</span>' +
            (s.frac !== null ? '<progress max="100" value="' + Math.round(s.frac * 100) + '" aria-label="Progresso do envio ' + (i + 1) + '">' + Math.round(s.frac * 100) + '%</progress>' : '') + '</div>' +
            '<div class="env-bt"><button type="button" data-ed="' + e.id + '"' + (bloqueado ? ' disabled' : '') + ' aria-label="Editar envio ' + (i + 1) + '">Editar</button><button type="button" data-ap="' + e.id + '"' + (bloqueado ? ' disabled' : '') + ' aria-label="Apagar envio ' + (i + 1) + '">Apagar</button></div></li>';
        });
        h += '</ul>';
      }
      secao.innerHTML = h; ligarLista();
    }
    function ligarLista() {
      var n = secao.querySelector('#en-novo'); if (n) n.addEventListener('click', function () { formulario(null, {}); });
      secao.querySelectorAll('[data-ed]').forEach(function (b) { b.addEventListener('click', function () { formulario(b.getAttribute('data-ed')); }); });
      secao.querySelectorAll('[data-ap]').forEach(function (b) { b.addEventListener('click', function () {
        var id = b.getAttribute('data-ap'), i = modelo.projeto.envios.map(function (e) { return e.id; }).indexOf(id);
        modelo.removerEnvio(id); ctx.aviso('Envio ' + (i + 1) + ' apagado'); var k = secao.querySelector('#en-novo'); if (k) k.focus();
      }); });
    }
    /* Atualiza só o texto de estado e a barra (sem refazer a lista) durante a simulação. */
    function progresso(p) {
      var antes = !!prog; prog = p;
      if (!p || !antes) { lista(); return; }
      var envios = modelo.projeto.envios;
      envios.forEach(function (e, i) {
        var li = secao.querySelector('[data-envio="' + e.id + '"]'); if (!li) return;
        var s = estado(e, i), t = li.querySelector('.env-estado'), pr = li.querySelector('progress');
        if (t && t.textContent !== s.txt) t.textContent = s.txt;
        if (pr && s.frac !== null) pr.value = Math.round(s.frac * 100);
      });
    }

    /* ---------- Formulário (painel lateral) ---------- */
    function formulario(id, dados) {
      editando = id; var e = id ? modelo.envio(id) : null; if (id && !e) return;
      pre = e ? Object.assign({}, e) : Object.assign({ tipo: 'arquivo', inicio: 0, tamanho: 10e6, taxa: 1e6, duracao: 5, pacotes: 10, rajadas: 5, intervalo: 0.1, repeticoes: 4 }, dados || {});
      var hs = hosts(); if (hs.length < 2) { ctx.aviso('Coloque pelo menos dois dispositivos finais (computador, servidor…) para criar um envio.'); return; }
      if (!pre.de || !modelo.dispositivo(pre.de)) pre.de = hs[0].id;
      if (!pre.para || !modelo.dispositivo(pre.para) || pre.para === pre.de) pre.para = (hs.filter(function (d) { return d.id !== pre.de; })[0]).id;
      var tam = melhor(pre.tamanho || 1000, TAM), tx = melhor(pre.taxa || 1e6, TAXA);
      var dsel = function (sel, nid) { return '<select id="' + nid + '">' + hs.map(function (d) { return '<option value="' + d.id + '"' + (d.id === sel ? ' selected' : '') + '>' + esc(d.nome) + '</option>'; }).join('') + '</select>'; };
      var h = '<h2>' + (e ? 'Editar envio' : 'Novo envio') + '</h2><form id="en-form" novalidate>' +
        '<label for="en-tipo">Tipo de envio</label><select id="en-tipo">' + opts(TIPOS, pre.tipo) + '</select><p class="suave" id="en-dica"></p>' +
        '<label for="en-de">Quem envia (emissor)</label>' + dsel(pre.de, 'en-de') + '<label for="en-para">Quem recebe (receptor)</label>' + dsel(pre.para, 'en-para') +
        '<label for="en-inicio">Começa em (s)</label><input type="number" id="en-inicio" min="0" step="any" value="' + (pre.inicio || 0) + '">' +
        '<div data-so="arquivo pacote"><label for="en-tam">Tamanho</label><div class="linha"><input type="number" id="en-tam" min="1" step="any" value="' + tam.v + '"><select id="en-tam-u" aria-label="Unidade do tamanho">' + opts(TAM, tam.u) + '</select></div><p class="suave" id="en-seg"></p></div>' +
        '<div data-so="arquivo"><fieldset><legend>Opções do TCP</legend>' +
        '<label class="linha" for="en-hs"><input type="checkbox" id="en-hs"' + (pre.handshake ? ' checked' : '') + '> Mostrar a abertura da conexão (SYN, SYN-ACK, ACK)</label>' +
        '<label class="linha" for="en-fin"><input type="checkbox" id="en-fin"' + (pre.fechamento ? ' checked' : '') + '> Mostrar o encerramento (FIN, ACK, FIN, ACK)</label>' +
        '<label for="en-alg">Controle de congestionamento</label><select id="en-alg"><option value="reno"' + (pre.algoritmo !== 'cubic' ? ' selected' : '') + '>Reno (soma 1 por RTT, corta pela metade)</option><option value="cubic"' + (pre.algoritmo === 'cubic' ? ' selected' : '') + '>CUBIC (cresce em curva cúbica, corta 30%)</option></select>' +
        '<label for="en-rwnd">Buffer do receptor (segmentos; 0 = sem limite)</label><input type="number" id="en-rwnd" min="0" max="10000" value="' + (pre.rwnd || 0) + '">' +
        '<label for="en-leit">Leitura do programa receptor (segmentos por segundo; 0 = instantânea)</label><input type="number" id="en-leit" min="0" step="any" value="' + (pre.leitura || 0) + '">' +
        '<label class="linha" for="en-sack"><input type="checkbox" id="en-sack"' + (pre.sack ? ' checked' : '') + '> SACK (o receptor avisa quais segmentos já chegaram; o emissor reenvia só os que faltam)</label>' +
        '<label class="linha" for="en-red"><input type="checkbox" id="en-red"' + ((modelo.projeto.red && modelo.projeto.red.ativo) ? ' checked' : '') + '> RED nas filas (vale para a rede toda: descarta ao acaso antes de a fila encher, para o emissor reduzir cedo)</label>' +
        '<p class="suave">Com buffer e leitura lenta, o receptor avisa uma janela menor ou zero (controle de fluxo), e o emissor espera.</p></fieldset></div>' +
        '<div data-so="fluxo rajadas"><label for="en-tp">Tamanho de cada pacote (bytes)</label><input type="number" id="en-tp" min="64" max="65535" value="' + (pre.tamanhoPacote || 1000) + '"><p class="suave">Pacotes menores deixam o cabeçalho pesar mais e geram mais pacotes por segundo.</p></div>' +
        '<div data-so="fluxo"><label for="en-taxa">Ritmo</label><div class="linha"><input type="number" id="en-taxa" min="0.001" step="any" value="' + tx.v + '"><select id="en-taxa-u" aria-label="Unidade do ritmo">' + opts(TAXA, tx.u) + '</select></div>' +
        '<label for="en-dur">Duração (s)</label><input type="number" id="en-dur" min="0.000001" step="any" value="' + (pre.duracao || 5) + '"></div>' +
        '<div data-so="rajadas"><label for="en-pac">Pacotes por rajada</label><input type="number" id="en-pac" min="1" max="1000" value="' + (pre.pacotes || 10) + '">' +
        '<label for="en-raj">Número de rajadas</label><input type="number" id="en-raj" min="1" max="1000" value="' + (pre.rajadas || 5) + '">' +
        '<label for="en-int">Intervalo entre rajadas (s)</label><input type="number" id="en-int" min="0.000001" step="any" value="' + (pre.intervalo || 0.1) + '"></div>' +
        '<div data-so="ping"><label for="en-rep">Quantos pings</label><input type="number" id="en-rep" min="1" max="1000" value="' + (pre.repeticoes || 4) + '">' +
        '<label for="en-int2">Intervalo entre pings (s)</label><input type="number" id="en-int2" min="0.000001" step="any" value="' + (pre.intervalo || 1) + '"></div>' +
        '<label class="linha" for="en-v6"><input type="checkbox" id="en-v6"' + (pre.ipv6 ? ' checked' : '') + '> Usar IPv6 (precisa de prefixo /64 nos roteadores)</label>' +
        '<div data-so="traceroute"><label for="en-saltos">Máximo de saltos</label><input type="number" id="en-saltos" min="1" max="30" value="' + (pre.saltos || 12) + '"></div>' +
        '<p class="alerta" id="en-erro" role="alert" hidden></p><div class="linha"><button type="submit" id="en-ok">' + (e ? 'Salvar alterações' : 'Adicionar envio') + '</button><button type="button" id="en-ok-play" class="destaque-play">▶ ' + (e ? 'Salvar e simular' : 'Adicionar e simular') + '</button><button type="button" id="en-cancela">Cancelar</button></div></form>';
      lateral.innerHTML = h; if (ctx.abrirPainel) ctx.abrirPainel(); /* no celular o formulário fica na gaveta da direita */
      function mostrar() {
        var t = $('en-tipo').value; lateral.querySelectorAll('[data-so]').forEach(function (d) { d.hidden = d.getAttribute('data-so').split(' ').indexOf(t) < 0; });
        $('en-dica').textContent = TIPOS.filter(function (x) { return x[0] === t; })[0][2];
        if (t === 'pacote' && !e && +$('en-tam').value * +$('en-tam-u').value > 1e6) { $('en-tam').value = 1; $('en-tam-u').value = '1000'; }
        dica();
      }
      function dica() {
        var t = $('en-tipo').value, b = +$('en-tam').value * +$('en-tam-u').value, s = $('en-seg');
        if (t !== 'arquivo' || !(b > 0)) { s.textContent = ''; return; }
        var seg = Math.ceil(b / BC.motor.MSS);
        s.textContent = 'São cerca de ' + seg.toLocaleString('pt-BR') + ' segmentos de ' + BC.motor.MSS + ' bytes.' + (seg > 3e6 ? ' É muita coisa: na vista Tempo, use "Ir ao fim" e dê um tempo para calcular.' : '');
      }
      $('en-tipo').addEventListener('change', mostrar); $('en-tam').addEventListener('input', dica); $('en-tam-u').addEventListener('change', dica);
      $('en-cancela').addEventListener('click', fechar);
      $('en-ok-play').addEventListener('click', function () { salvar(true); });
      $('en-form').addEventListener('submit', function (ev) { ev.preventDefault(); salvar(); });
      mostrar(); $('en-tipo').focus();
      ctx.aviso((e ? 'Editando o envio.' : 'Novo envio.') + ' Preencha e escolha Adicionar.');
    }
    function fechar() { editando = null; if (ctx.fecharForm) ctx.fecharForm(); var n = secao.querySelector('#en-novo'); if (n) n.focus(); }
    function erro(t) { var p = $('en-erro'); p.textContent = t; p.hidden = !t; if (t) ctx.aviso(t); }
    function salvar(simular) {
      var t = $('en-tipo').value, de = $('en-de').value, para = $('en-para').value, ini = +$('en-inicio').value, c = { tipo: t, de: de, para: para, inicio: ini };
      if (de === para) return erro('O emissor e o receptor precisam ser dispositivos diferentes.');
      if (!(ini >= 0)) return erro('O início precisa ser zero ou mais.');
      if (t === 'arquivo' || t === 'pacote') { c.tamanho = Math.round(+$('en-tam').value * +$('en-tam-u').value); if (!(c.tamanho >= 1)) return erro('Informe um tamanho maior que zero.'); if (t === 'arquivo') { c.transporte = 'tcp'; c.handshake = $('en-hs').checked; c.fechamento = $('en-fin').checked; c.algoritmo = $('en-alg').value; c.rwnd = Math.max(0, Math.round(+$('en-rwnd').value) || 0); c.leitura = Math.max(0, +$('en-leit').value || 0); c.sack = $('en-sack').checked; if ($('en-red').checked !== !!(modelo.projeto.red && modelo.projeto.red.ativo)) modelo.definirRed({ ativo: $('en-red').checked }); } else if (c.tamanho > 65535) return erro('Pacote único: no máximo 65535 bytes.'); }
      if (t === 'fluxo' || t === 'rajadas') c.tamanhoPacote = Math.max(64, Math.min(65535, Math.round(+$('en-tp').value) || 1000));
      if (t === 'fluxo') { c.taxa = +$('en-taxa').value * +$('en-taxa-u').value; c.duracao = +$('en-dur').value; c.transporte = 'udp'; if (!(c.taxa > 0)) return erro('Informe um ritmo maior que zero.'); if (!(c.duracao > 0)) return erro('Informe uma duração maior que zero.'); if (c.taxa * c.duracao / (8 * c.tamanhoPacote) > 2e6) return erro('Esse fluxo gera mais de 2 milhões de pacotes. Diminua o ritmo ou a duração.'); }
      if (t === 'rajadas') { c.pacotes = Math.round(+$('en-pac').value); c.rajadas = Math.round(+$('en-raj').value); c.intervalo = +$('en-int').value; c.transporte = 'udp'; if (!(c.pacotes >= 1 && c.rajadas >= 1 && c.intervalo > 0)) return erro('Preencha pacotes, rajadas e intervalo com valores maiores que zero.'); }
      if (t === 'ping') { c.repeticoes = Math.round(+$('en-rep').value); c.intervalo = +$('en-int2').value; if (!(c.repeticoes >= 1 && c.intervalo > 0)) return erro('Preencha quantos pings e o intervalo.'); }
      if (t === 'traceroute') { c.saltos = Math.max(1, Math.min(30, Math.round(+$('en-saltos').value) || 12)); c.intervalo = 0.5; }
      c.ipv6 = $('en-v6').checked;
      if (editando) { modelo.alterarEnvio(editando, c); ctx.aviso('Envio alterado'); }
      else { var n = modelo.adicionarEnvio(c); ctx.aviso('Envio ' + modelo.projeto.envios.length + ' criado: ' + nome(n.de) + ' para ' + nome(n.para)); }
      fechar(); if (simular === true && ctx.simular) ctx.simular();
    }

    /* ---------- Ferramenta Envio (envelope): clique no emissor, depois no receptor ---------- */
    var origem = null;
    function cliqueDisp(id) {
      var d = modelo.dispositivo(id), t = BC.catalogo.dispositivo(d.tipo);
      if (!origem) {
        if (t.comportamento !== 'host') { ctx.aviso(d.nome + ' é equipamento de rede. Escolha um dispositivo final como emissor.'); return false; }
        origem = id; ctx.marcar(id); ctx.aviso('Emissor: ' + d.nome + '. Agora toque no RECEPTOR.'); return true;
      }
      if (origem === id) { cancelar(); ctx.aviso('Envio cancelado'); return true; }
      if (t.comportamento !== 'host') { ctx.aviso(d.nome + ' é equipamento de rede. Escolha um dispositivo final como receptor.'); return false; }
      var de = origem; cancelar(); formulario(null, { de: de, para: id }); ctx.aviso('Preencha o envio no painel ao lado e use ▶ Adicionar e simular. Para outro envio, toque no emissor.'); return true;
    }
    function cancelar() { origem = null; ctx.marcar(null); }

    modelo.aoMudar(function (que) { if (!prog) lista(); else if (que === 'envios' || que === 'tudo') lista(); });
    lista();
    return { formulario: formulario, cliqueDisp: cliqueDisp, cancelar: cancelar, progresso: progresso, bloquear: function (b) { bloqueado = !!b; lista(); }, lista: lista };
  }
  BC.envios = { criar: criar, TIPOS: TIPOS };
})();
