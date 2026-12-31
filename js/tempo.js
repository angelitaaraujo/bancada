/* Vista Tempo: animação dos pacotes, controles de tempo, filas, descartes, registro em texto. */
(function () {
  'use strict';
  var BC = window.BC;
  var ORCAMENTO_MS = 9, LIMITE_TREM = 40;
  var VELOCIDADES = [['auto', 'Automático'], [1e-6, '1 µs'], [1e-5, '10 µs'], [1e-4, '100 µs'], [1e-3, '1 ms'], [1e-2, '10 ms'], [1e-1, '100 ms'], [1, '1 s'], [10, '10 s'], [60, '1 min']];
  var INTERESSANTES = { 'tcp-fase': 1, 'janela-zero': 1, 'janela-abriu': 1, 'tcp-falhou': 1, descarte: 1, colisao: 1, retransmissao: 1, 'retransmissao-rapida': 1, timeout: 1, 'arquivo-concluido': 1, 'sack-recupera': 1, 'wifi-perdido': 1, 'wifi-timeout': 1 };
  var NO_REGISTRO = { 'cabo-caiu': 1, 'cabo-voltou': 1, 'disp-caiu': 1, 'disp-voltou': 1, 'dhcp-discover': 1, 'dhcp-offer': 1, 'dhcp-request': 1, 'dhcp-ack': 1, 'dhcp-ok': 1, 'dhcp-falhou': 1, 'nat-nova': 1, 'nat-volta': 1, 'arp-pedido': 1, 'arp-resposta': 1, envio: 1, descarte: 1, colisao: 1, retransmissao: 1, 'retransmissao-rapida': 1, timeout: 1, 'arquivo-inicio': 1, 'arquivo-concluido': 1, pong: 1, aprendeu: 1, 'vpn-fecha': 1, 'vpn-abre': 1, 'ttl-expirou': 1, 'trace-salto': 1, 'trace-fim': 1, 'packet-in': 1, 'flow-mod': 1 };

  function criar(ctx) {
    var modelo = ctx.modelo, desenho = ctx.desenho, U = BC.util, P = BC.prefs, area = ctx.area, corpo = ctx.corpo;
    var ultimaFalha = '', bitsFio = false, ativo = false, proj = null, sim = null, prev = null, tFim = null, alvo = 0, tela = 0, tocando = false, escalaSel = 'auto', irAoFim = false, buscando = false;
    var marcas = [], texto = [], ultimoQuadro = null, ultimaUI = 0, anunciar = false, idxFluxo = {}, nomes = {}, pos = {}, cabosPorPorta = {}, cabosPorId = {};
    var camada = desenho.camada, mk = desenho.mk;

    /* ---------- Controles (HTML no rodapé) ---------- */
    var ui = document.createElement('div'); ui.className = 'tempo-ctl'; ui.hidden = true;
    ui.innerHTML =
      '<div class="tempo-linha" role="group" aria-label="Controles da simulação">' +
      '<button type="button" id="t-recomecar" title="Volta ao tempo zero">⏮ Recomeçar</button>' +
      '<button type="button" id="t-tocar" aria-pressed="false" title="Toca a animação (espaço)">▶ Tocar</button>' +
      '<button type="button" id="t-passo" title="Avança meio segundo de tela">⏭ Passo</button>' +
      '<button type="button" id="t-mais-lento" title="Deixa a animação 10 vezes mais devagar">🐢 Mais devagar</button><button type="button" id="t-mais-rapido" title="Deixa a animação 10 vezes mais rápida">🐇 Mais rápido</button>' +
      '</div>' +
      '<details class="t-mais" id="t-mais"><summary>Mais controles</summary><div class="tempo-linha">' +
      '<button type="button" id="t-explica" title="Avança um acontecimento por vez (escuta do meio, colisão, aprendizado do switch…) e explica em texto">🔬 Próximo passo explicado</button>' +
      '<button type="button" id="t-evento" title="Pula para o próximo descarte, colisão, retransmissão ou fim de arquivo">⏩ Próximo evento interessante</button>' +
      '<button type="button" id="t-fim" title="Calcula e vai até o fim da simulação">⏭⏭ Ir ao fim</button>' +
      '<label for="t-vel">1 s na tela =</label><select id="t-vel" title="Quanto tempo de simulação passa a cada segundo da tela">' +
      VELOCIDADES.map(function (v) { return '<option value="' + v[0] + '">' + v[1] + (v[0] === 'auto' ? '' : ' de simulação') + '</option>'; }).join('') + '</select>' +
      '<button type="button" id="t-falhas" aria-expanded="false" aria-controls="fp-jan" title="Derruba cabos e equipamentos e exporta a captura para o Wireshark">⚡ Falhas e captura</button>' +
      '<button type="button" id="t-pacote" title="Pausa e abre um pacote que está no cabo: mostra as camadas (também dá para clicar no pacote)">🔍 Abrir um pacote</button>' +
      '<label class="chk"><input type="checkbox" id="t-bits"> Bits no fio</label>' +

      '</div></details>' +
      '<div class="tempo-linha"><label for="t-barra" class="so-leitor">Posição no tempo</label><input type="range" id="t-barra" min="0" max="1000" value="0" disabled aria-valuetext="0 s">' +
      '<output id="t-hora" aria-live="off">t = 0 s</output><span id="t-prog" class="suave"></span></div>' +
      '<p class="suave t-legenda">Cada retângulo é um pacote: o comprimento cresce com os bytes e diminui com a taxa do cabo. A ida corre <strong>acima</strong> do cabo e o retorno (ACK, resposta) <strong>abaixo</strong>. Cada envio tem cor, padrão e número próprios.</p>' +
      '<div id="t-expl" class="expl" hidden><h3>Passo a passo</h3><p id="t-expl-atual" role="status" aria-live="polite"></p><details><summary>Passos anteriores</summary><ol id="t-expl-lista" class="registro"></ol></details></div>' +
      '<details id="t-registro"><summary>Registro de eventos (texto)</summary><label><input type="checkbox" id="t-voz"> Anunciar descartes, colisões e fim a leitores de tela</label><ol id="t-lista" class="registro" reversed></ol></details>';
    corpo.insertBefore(ui, corpo.firstChild);
    /* No celular os controles principais ficam à vista e o resto fica recolhido, para sobrar espaço ao desenho */
    try { $('t-mais').open = !(window.matchMedia && window.matchMedia('(max-width: 899px)').matches); } catch (e) {}
    function $(id) { return ui.querySelector('#' + id); }

    /* ---------- Pré-cálculo de nomes e posições ---------- */
    function preparar() {
      nomes = {}; pos = {}; cabosPorPorta = {}; cabosPorId = {}; idxFluxo = {};
      proj.dispositivos.forEach(function (d) { nomes[d.id] = d.nome; pos[d.id] = { x: d.x, y: d.y }; });
      proj.cabos.forEach(function (c) { cabosPorId[c.id] = c; cabosPorPorta[c.a[0] + '/' + c.a[1]] = c; cabosPorPorta[c.b[0] + '/' + c.b[1]] = c; });
      envioDoFluxo = {}; proj.envios.forEach(function (e, i) { idxFluxo[e.id] = i; envioDoFluxo[e.id] = e; });
      definirPadroes();
    }
    function nomePorta(k) { var d = k && k.split('/')[0]; return d && nomes[d] ? nomes[d] : String(k); }

    /* ---------- Formas e padrões (nunca só cor) ---------- */
    function definirPadroes() {
      var defs = desenho.defs, velho = defs.querySelectorAll('.pat-fluxo'); velho.forEach(function (n) { n.remove(); });
      for (var i = 0; i < 8; i++) {
        var st = P.estiloFluxo(i), pt = mk('pattern', { id: 'pf-' + i, 'class': 'pat-fluxo', width: 6, height: 6, patternUnits: 'userSpaceOnUse' }, defs);
        var fundo = st.padrao === 'vazado' ? 'var(--painel)' : st.cor;
        mk('rect', { width: 6, height: 6, fill: fundo }, pt);
        var tr = 'var(--contorno-fluxo)', sw = { stroke: tr, 'stroke-width': 1.2, fill: 'none' };
        if (st.padrao === 'listrado') mk('path', Object.assign({ d: 'M1.5 0V6M4.5 0V6' }, sw), pt);
        else if (st.padrao === 'pontilhado') { mk('circle', { cx: 1.5, cy: 1.5, r: 0.9, fill: tr }, pt); mk('circle', { cx: 4.5, cy: 4.5, r: 0.9, fill: tr }, pt); }
        else if (st.padrao === 'xadrez') { mk('rect', { width: 3, height: 3, fill: tr }, pt); mk('rect', { x: 3, y: 3, width: 3, height: 3, fill: tr }, pt); }
        else if (st.padrao === 'diagonal') mk('path', Object.assign({ d: 'M0 6L6 0M-1 1L1 -1M5 7L7 5' }, sw), pt);
        else if (st.padrao === 'ondulado') mk('path', Object.assign({ d: 'M0 2Q1.5 0 3 2T6 2M0 5Q1.5 3 3 5T6 5' }, sw), pt);
        else if (st.padrao === 'grade') mk('path', Object.assign({ d: 'M0 3H6M3 0V6' }, sw), pt);
        else if (st.padrao === 'vazado') mk('circle', { cx: 3, cy: 3, r: 1, fill: st.cor }, pt);
      }
    }
    function forma(nome, x, y, r, atributos, pai) {
      var a = Object.assign({}, atributos), e;
      function poligono(pts) { return mk('polygon', Object.assign({ points: pts.map(function (q) { return (x + q[0] * r).toFixed(1) + ',' + (y + q[1] * r).toFixed(1); }).join(' ') }, a), pai); }
      if (nome === 'circulo') e = mk('circle', Object.assign({ cx: x, cy: y, r: r }, a), pai);
      else if (nome === 'quadrado') e = mk('rect', Object.assign({ x: x - r, y: y - r, width: 2 * r, height: 2 * r }, a), pai);
      else if (nome === 'triangulo') e = poligono([[0, -1.2], [1.1, 0.9], [-1.1, 0.9]]);
      else if (nome === 'losango') e = poligono([[0, -1.3], [1.1, 0], [0, 1.3], [-1.1, 0]]);
      else if (nome === 'hexagono') e = poligono([[1.1, 0], [0.55, 0.95], [-0.55, 0.95], [-1.1, 0], [-0.55, -0.95], [0.55, -0.95]]);
      else if (nome === 'cruz') e = poligono([[0.4, -1.1], [0.4, -0.4], [1.1, -0.4], [1.1, 0.4], [0.4, 0.4], [0.4, 1.1], [-0.4, 1.1], [-0.4, 0.4], [-1.1, 0.4], [-1.1, -0.4], [-0.4, -0.4], [-0.4, -1.1]]);
      else if (nome === 'estrela') { var pts = []; for (var i = 0; i < 10; i++) { var ang = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 0.5 : 1.25; pts.push([Math.cos(ang) * rr, Math.sin(ang) * rr]); } e = poligono(pts); }
      else e = mk('path', Object.assign({ d: 'M' + (x - r * 0.4) + ' ' + (y - r) + 'A' + r + ' ' + r + ' 0 1 0 ' + (x - r * 0.4) + ' ' + (y + r) + 'A' + r * 0.8 + ' ' + r * 0.8 + ' 0 0 1 ' + (x - r * 0.4) + ' ' + (y - r) + 'Z' }, a), pai);
      return e;
    }

    /* ---------- Desenho de um quadro ---------- */
    function limpar() { while (camada.firstChild) camada.removeChild(camada.firstChild); }
    function lerp(a, b, f) { return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; }
    function estiloDe(fluxoId) { var i = idxFluxo[fluxoId]; return P.estiloFluxo(i === undefined ? 0 : i); }
    function simbolo(v, x, y) {
      var st = estiloDe(v.fluxo), arpv = v.tipo === 'arp' || v.tipo === 'dhcp' || v.tipo === 'pppoe', ack = v.tipo === 'ack' || v.tipo === 'pong' || arpv, r = ack ? (arpv ? 6 : 4.5) : 7.5, g = mk('g', { 'data-voo': v.id, 'pointer-events': 'all', style: 'cursor:pointer' }, camada);
      if (ctx.analise && ctx.analise.pacoteAberto() === v.id) mk('circle', { cx: x, cy: y, r: r + 6, fill: 'none', stroke: 'var(--destaque)', 'stroke-width': 3 }, g);
      mk('circle', { cx: x, cy: y, r: r + 7, fill: 'transparent' }, g);
      var atr = ack ? { fill: 'var(--painel)', stroke: st.cor, 'stroke-width': 2.2 } : { fill: 'url(#pf-' + (idxFluxo[v.fluxo] || 0) % 8 + ')', stroke: 'var(--contorno-fluxo)', 'stroke-width': 1.6 };
      if (v.retrans) atr['stroke-dasharray'] = '3 2';
      forma(st.forma, x, y, r, atr, g);
      if (arpv) { var ta = mk('text', { x: x, y: y - 9, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 700, fill: 'var(--texto)', stroke: 'var(--painel)', 'stroke-width': 2.4, 'paint-order': 'stroke' }, g); ta.textContent = v.tipo === 'dhcp' ? 'DHCP' : v.tipo === 'pppoe' ? 'PPPoE' : v.v6 ? 'NDP' : 'ARP'; }
      if (!ack) { var t = mk('text', { x: x, y: y + 3, 'text-anchor': 'middle', 'font-size': 8, 'font-weight': 700, fill: 'var(--contorno-fluxo)', stroke: 'var(--painel)', 'stroke-width': 2.2, 'paint-order': 'stroke' }, g); t.textContent = st.numero; }
      return g;
    }
    /* Pacote como retângulo: comprimento cresce com o tempo que ele ocupa no enlace (bytes ÷ taxa), em escala
       logarítmica e limitada, para nunca ficar grande nem pequeno demais. Ida corre acima do cabo e retorno abaixo. */
    var LEN_MIN = 10, LEN_MAX = 40;
    function comprimentoPx(v) {
      var tx = v.txDur > 0 ? v.txDur : 1e-6;
      return Math.max(LEN_MIN, Math.min(LEN_MAX, LEN_MIN + 9 * (Math.log(tx / 5e-7) / Math.LN10)));
    }
    var envioDoFluxo = {};
    function ehRetorno(v) { if (v.tipo === 'arp' && v.arpOp) return v.arpOp !== 'pedido'; var e = envioDoFluxo[v.fluxo]; if (e && v.origem) return v.origem !== e.de; return v.tipo === 'ack' || v.tipo === 'pong'; }
    function faixa(v, de, para) {
      var dx = para.x - de.x, dy = para.y - de.y, n = Math.hypot(dx, dy) || 1, ny = dx / n * -1, nx = dy / n;
      /* (nx, ny) é a normal "para cima" (y negativo); em cabo vertical, "para cima" vira "para a esquerda" */
      if (Math.abs(ny) < 0.2) { if (nx > 0) { nx = -nx; ny = -ny; } } else if (ny > 0) { nx = -nx; ny = -ny; }
      var m = ehRetorno(v) ? -8 : 8, o = { x: nx * m, y: ny * m };
      return { A: { x: de.x + o.x, y: de.y + o.y }, B: { x: para.x + o.x, y: para.y + o.y }, ang: Math.atan2(dy, dx) * 180 / Math.PI };
    }
    function retangulo(v, x, y, ang) {
      var st = estiloDe(v.fluxo), ret = ehRetorno(v), len = ret ? Math.max(LEN_MIN, comprimentoPx(v) * 0.8) : comprimentoPx(v), esp = ret ? 8 : 11, idx = idxFluxo[v.fluxo] || 0;
      var g = mk('g', { 'data-voo': v.id, 'pointer-events': 'all', style: 'cursor:pointer' }, camada);
      if (ctx.analise && ctx.analise.pacoteAberto() === v.id) mk('rect', { x: x - len / 2 - 5, y: y - esp / 2 - 5, width: len + 10, height: esp + 10, rx: 4, fill: 'none', stroke: 'var(--destaque)', 'stroke-width': 3, transform: 'rotate(' + ang.toFixed(1) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')' }, g);
      mk('circle', { cx: x, cy: y, r: Math.max(12, esp), fill: 'transparent' }, g);
      var atr = { fill: 'url(#pf-' + idx % 8 + ')', stroke: ret ? st.cor : 'var(--contorno-fluxo)', 'stroke-width': ret ? 2.4 : 1.6 };
      if (v.retrans) atr['stroke-dasharray'] = '3 2'; else if (ret) atr['stroke-dasharray'] = '5 2';
      mk('rect', Object.assign({ x: x - len / 2, y: y - esp / 2, width: len, height: esp, rx: 2.5, transform: 'rotate(' + ang.toFixed(1) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')' }, atr), g);
      var arpv = v.tipo === 'arp' || v.tipo === 'dhcp' || v.tipo === 'pppoe';
      /* Rótulo dentro do retângulo só quando cabe; senão, fora dele (do lado da faixa), para não esconder cor e padrão */
      var dentro = len >= 26, ty = dentro ? y + 3 : (ret ? y + esp / 2 + 10 : y - esp / 2 - 4);
      var t = mk('text', { x: x, y: ty, 'text-anchor': 'middle', 'font-size': 8, 'font-weight': 700, fill: 'var(--contorno-fluxo)', stroke: 'var(--painel)', 'stroke-width': 2.2, 'paint-order': 'stroke' }, g);
      t.textContent = arpv ? (v.tipo === 'dhcp' ? 'DHCP' : v.tipo === 'pppoe' ? 'PPPoE' : v.v6 ? 'NDP' : 'ARP') : (ret ? st.numero + '↩' : st.numero);
      return g;
    }
    function posNaPorta(chave, dist, lado) {
      var c = cabosPorPorta[chave], d = chave.split('/')[0]; if (!c || !pos[d]) return pos[d] || null;
      var outro = c.a[0] === d ? c.b[0] : c.a[0], a = pos[d], b = pos[outro], dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy) || 1;
      return { x: a.x + dx / n * dist + (-dy / n) * lado, y: a.y + dy / n * dist + (dx / n) * lado, ux: dx / n, uy: dy / n };
    }
    function desenhar() {
      limpar();
      var est = sim.estado(), grupos = {};
      est.emVoo.forEach(function (v) { var kg = v.enlace + '|' + v.de + '|' + (ehRetorno(v) ? 'r' : 'i'); (grupos[kg] = grupos[kg] || []).push(v); });
      Object.keys(grupos).forEach(function (k) {
        var lista = grupos[k], v0 = lista[0], c = cabosPorId[v0.enlace]; if (!c && String(v0.enlace).indexOf('wifi-') !== 0) return;
        var de = pos[v0.de.split('/')[0]], para = pos[v0.para.split('/')[0]];
        var fx = faixa(v0, de, para), A = fx.A, B = fx.B;
        if (lista.length > LIMITE_TREM) {
          var fr = lista.map(function (v) { return Math.max(0, Math.min(1, (tela - v.t0) / (v.txDur + v.prop))); }), f0 = Math.min.apply(null, fr), f1 = Math.max.apply(null, fr);
          var p0 = lerp(A, B, f0), p1 = lerp(A, B, f1), st = estiloDe(v0.fluxo);
          mk('line', { x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y, stroke: st.cor, 'stroke-width': 13, 'stroke-linecap': 'round' , style: 'stroke-width:' + (13) + 'px'}, camada);
          mk('line', { x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y, stroke: 'var(--contorno-fluxo)', 'stroke-width': 2, 'stroke-dasharray': '4 3', 'stroke-linecap': 'round' , style: 'stroke-width:' + (2) + 'px'}, camada);
          var m = lerp(p0, p1, 0.5), w = 44; mk('rect', { x: m.x - w / 2, y: m.y - 17, width: w, height: 15, rx: 4, fill: 'var(--painel)', stroke: 'var(--borda)' }, camada);
          var tx = mk('text', { x: m.x, y: m.y - 6, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--texto)' }, camada); tx.textContent = '×' + lista.length;
        } else if (bitsFio) lista.forEach(function (v) {
          var fr = Math.max(0, Math.min(1, (tela - v.t0) / (v.prop || 1e-12))), ca = Math.max(0, Math.min(1, (tela - v.t0 - v.txDur) / (v.prop || 1e-12))), st = estiloDe(v.fluxo), p0 = lerp(A, B, ca), p1 = lerp(A, B, fr);
          var barra = mk('g', { 'data-voo': v.id, 'pointer-events': 'all', style: 'cursor:pointer' }, camada), ackv = v.tipo === 'ack' || v.tipo === 'pong';
          mk('line', { x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y, stroke: 'transparent', 'stroke-width': 18 , style: 'stroke-width:' + (18) + 'px'}, barra);
          mk('line', { x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y, stroke: ackv ? 'var(--painel)' : st.cor, 'stroke-width': ackv ? 5 : 9, 'stroke-linecap': 'round', opacity: 0.9 , style: 'stroke-width:' + (ackv ? 5 : 9) + 'px'}, barra);
          mk('line', { x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y, stroke: ackv ? st.cor : 'var(--contorno-fluxo)', 'stroke-width': ackv ? 5 : 1.6, 'stroke-dasharray': ackv ? '' : '4 3', 'stroke-linecap': 'round', fill: 'none' , style: 'stroke-width:' + (ackv ? 5 : 1.6) + 'px'}, barra);
          var tx = mk('text', { x: p1.x, y: p1.y - 8, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 700, fill: 'var(--texto)', stroke: 'var(--painel)', 'stroke-width': 2.4, 'paint-order': 'stroke' }, barra); tx.textContent = st.numero;
        });
        else lista.forEach(function (v) {
          var fv = faixa(v, de, para), f = Math.max(0, Math.min(1, (tela - v.t0) / (v.txDur + v.prop))), p = lerp(fv.A, fv.B, f); retangulo(v, p.x, p.y, fv.ang);
        });
      });
      Object.keys(est.filas).forEach(function (k) {
        var fila = est.filas[k], o = posNaPorta(k, 42, 20); if (!o) return;
        var max = 10, mostrar = fila.slice(0, max);
        mostrar.forEach(function (q, i) {
          var st = estiloDe(q.fluxo), bx = o.x, by = o.y - i * 9;
          forma(st.forma, bx, by, 3.6, { fill: q.tipo === 'ack' || q.tipo === 'pong' ? 'var(--painel)' : st.cor, stroke: 'var(--contorno-fluxo)', 'stroke-width': 1 }, camada);
        });
        var rot = mk('text', { x: o.x + 9, y: o.y + 3, 'font-size': 10, fill: 'var(--texto)', stroke: 'var(--painel)', 'stroke-width': 3, 'paint-order': 'stroke' }, camada);
        rot.textContent = fila.length + (fila.length > max ? ' na fila' : '');
      });
      var fa = sim.falhasAtivas(), chaveFalhas = fa.cabos.join(',') + '|' + fa.disp.join(',');
      if (chaveFalhas !== ultimaFalha) { ultimaFalha = chaveFalhas; if (ctx.aoFalhas) setTimeout(ctx.aoFalhas, 0); }
      var simEstado = { caidos: {}, desligados: {} }; fa.cabos.forEach(function (id) { simEstado.caidos[id] = true; }); fa.disp.forEach(function (id) { simEstado.desligados[id] = true; });
      if (fa.cabos.length || fa.disp.length) (proj.cabos || []).forEach(function (c) {
        var A = pos[c.a[0]], B = pos[c.b[0]]; if (!A || !B) return;
        var pt = BC.estadoCabo.pontas(proj, c, simEstado); if (pt.a.estado === 'ok' && pt.b.estado === 'ok') return;
        var qa = BC.estadoCabo.posicaoPonta(A, B, 56), qb = BC.estadoCabo.posicaoPonta(B, A, 56);
        /* o disco com a cor do painel cobre o círculo verde que a vista Lógica desenhou por baixo */
        if (pt.a.estado !== 'ok') { mk('circle', { cx: qa.x, cy: qa.y, r: 11, fill: 'var(--painel)' }, camada); BC.estadoCabo.marcador(mk, camada, qa.x, qa.y, pt.a.estado, pt.a.motivo); }
        if (pt.b.estado !== 'ok') { mk('circle', { cx: qb.x, cy: qb.y, r: 11, fill: 'var(--painel)' }, camada); BC.estadoCabo.marcador(mk, camada, qb.x, qb.y, pt.b.estado, pt.b.motivo); }
      });
      fa.cabos.forEach(function (id) { var c = cabosPorId[id]; if (!c) return; var A = pos[c.a[0]], B = pos[c.b[0]], g = mk('g', {}, camada); mk('rect', { x: (A.x + B.x) / 2 - 38, y: (A.y + B.y) / 2 - 11, width: 76, height: 22, rx: 5, fill: 'var(--painel)', stroke: 'var(--destaque)', 'stroke-width': 2.5 }, g); var tx = mk('text', { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 + 5, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: 'var(--texto)' }, g); tx.textContent = '✕ caído'; });
      fa.disp.forEach(function (id) { var P = pos[id]; if (!P) return; var g = mk('g', {}, camada); mk('rect', { x: P.x - 38, y: P.y - 44, width: 76, height: 20, rx: 5, fill: 'var(--painel)', stroke: 'var(--destaque)', 'stroke-width': 2.5 }, g); var tx = mk('text', { x: P.x, y: P.y - 29, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: 'var(--texto)' }, g); tx.textContent = '✕ desligado'; });
      var gid = ctx.analise ? ctx.analise.gargaloCabo() : null, gm = gid ? cabosPorId[gid] : null;
      if (gm) { var ga = pos[gm.a[0]], gb = pos[gm.b[0]], gx = (ga.x + gb.x) / 2, gy = (ga.y + gb.y) / 2 - 30, gg = mk('g', {}, camada); mk('rect', { x: gx - 40, y: gy - 12, width: 80, height: 20, rx: 5, fill: 'var(--painel)', stroke: 'var(--destaque)', 'stroke-width': 2.5 }, gg); var gt = mk('text', { x: gx, y: gy + 3, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: 'var(--texto)' }, gg); gt.textContent = '⚠ gargalo'; }
      var janela = Math.max(escala() * 1.5, 1e-9);
      marcas.forEach(function (m) {
        if (m.t > tela || tela - m.t > janela) return;
        var o = m.tipo === 'descarte' ? posNaPorta(m.onde, 26, 0) : meioCabo(m.onde); if (!o) return;
        var g = mk('g', {}, camada);
        mk('circle', { cx: o.x, cy: o.y, r: 11, fill: 'var(--painel)', stroke: 'var(--destaque)', 'stroke-width': 2.5 }, g);
        var t = mk('text', { x: o.x, y: o.y + 5, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, fill: 'var(--texto)' }, g); t.textContent = m.tipo === 'descarte' ? '✕' : '⚡';
      });
    }
    function meioCabo(chave) { var c = cabosPorPorta[chave]; if (!c) return null; var a = pos[c.a[0]], b = pos[c.b[0]]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

    /* ---------- Eventos do motor (texto e marcas) ---------- */
    function frase(e) {
      var h = U.fmtTempo(e.t) + ' — ';
      switch (e.ev) {
        case 'envio': return h + nomes[e.de] + ' enviou ' + (e.tipo === 'ping' ? 'um ping' : e.tipo === 'pong' ? 'a resposta do ping' : 'um pacote') + ' para ' + nomes[e.para] + ' (envio ' + (idxFluxo[e.fluxo] + 1) + ')';
        case 'descarte': return h + 'pacote do envio ' + (idxFluxo[e.fluxo] + 1) + ' descartado em ' + nomePorta(e.onde) + ': ' + e.motivo;
        case 'colisao': return h + 'colisão entre ' + nomePorta(e.entre[0]) + ' e ' + nomePorta(e.entre[1]);
        case 'retransmissao': return h + 'segmento ' + e.seq + ' do envio ' + (idxFluxo[e.fluxo] + 1) + ' retransmitido';
        case 'retransmissao-rapida': return h + '3 ACKs repetidos: retransmissão rápida do segmento ' + e.seq + ' (envio ' + (idxFluxo[e.fluxo] + 1) + ')';
        case 'timeout': return h + 'tempo esgotado no envio ' + (idxFluxo[e.fluxo] + 1) + ': volta a enviar do segmento ' + e.base;
        case 'arquivo-inicio': return h + 'envio ' + (idxFluxo[e.fluxo] + 1) + ': arquivo de ' + U.fmtTamanho(e.bytes, BC.emBits) + ' começou (' + e.segmentos + ' segmentos)';
        case 'tcp-fase': return h + 'envio ' + (idxFluxo[e.fluxo] + 1) + ': TCP ' + e.fase + ' (' + nomes[e.de] + ' → ' + nomes[e.para] + ')';
        case 'tcp-estabelecida': return h + 'envio ' + (idxFluxo[e.fluxo] + 1) + ': conexão TCP aberta; o handshake levou um RTT de ' + U.fmtTempo(e.rtt) + ' e os dados podem começar';
        case 'tcp-fechada': return h + 'envio ' + (idxFluxo[e.fluxo] + 1) + ': conexão TCP encerrada';
        case 'tcp-falhou': return h + 'envio ' + (idxFluxo[e.fluxo] + 1) + ': o SYN não foi respondido; a conexão não abriu';
        case 'janela-zero': return h + 'envio ' + (idxFluxo[e.fluxo] + 1) + ': o receptor anunciou janela zero (buffer cheio); o emissor para de mandar dados';
        case 'janela-abriu': return h + 'envio ' + (idxFluxo[e.fluxo] + 1) + ': o receptor leu dados e a janela reabriu (' + e.janela + ' segmentos); o emissor volta a enviar';
        case 'sonda-janela': return h + 'envio ' + (idxFluxo[e.fluxo] + 1) + ': o emissor manda uma sonda para saber se a janela já reabriu';
        case 'sack-recupera': return h + 'envio ' + (idxFluxo[e.fluxo] + 1) + ': o SACK mostrou ' + e.buracos + ' buraco(s); o emissor reenvia só esses segmentos';
        case 'janela-cheia': return h + 'envio ' + (idxFluxo[e.fluxo] + 1) + ': segmento ' + e.seq + ' não cabe no buffer do receptor e foi ignorado';
        case 'arquivo-concluido': return h + 'envio ' + (idxFluxo[e.fluxo] + 1) + ': arquivo recebido por completo';
        case 'pong': return h + 'resposta do ping do envio ' + (idxFluxo[e.fluxo] + 1) + ' chegou, RTT ' + U.fmtTempo(e.rtt);
        case 'cabo-caiu': return h + 'o cabo de ' + nomes[e.onde.split('/')[0]] + ' caiu (desconectado)';
        case 'cabo-voltou': return h + 'o cabo de ' + nomes[e.onde.split('/')[0]] + ' voltou';
        case 'disp-caiu': return h + nomes[e.de] + ' desligou';
        case 'disp-voltou': return h + nomes[e.de] + ' ligou de novo (tabelas apagadas)';
        case 'dhcp-discover': if (e.pppoe) return h + nomes[e.de] + ' procura o provedor em broadcast (PPPoE: PADI)'; return h + nomes[e.de] + ' não tem IP e pergunta em broadcast: "tem servidor DHCP?" (discover)';
        case 'dhcp-offer': if (e.pppoe) return h + nomes[e.de] + ' responde ao cliente (PPPoE: PADO)'; return h + nomes[e.de] + ' oferece o IP ' + e.ip + ' (offer)';
        case 'dhcp-request': if (e.pppoe) return h + 'o roteador do cliente pede a sessão (PPPoE: PADR)'; return h + 'o computador aceita e pede o IP ' + e.ip + ' (request)';
        case 'dhcp-ack': if (e.pppoe) return h + nomes[e.de] + ' abre a sessão e entrega o IP ' + e.ip + ' (PPPoE: PADS)'; return h + nomes[e.de] + ' confirma o IP ' + e.ip + ' (ack)';
        case 'dhcp-ok': return h + nomes[e.de] + ' configurou o IP ' + e.ip + ' e o gateway ' + e.gateway;
        case 'dhcp-falhou': return h + nomes[e.de] + ' desistiu: nenhum servidor DHCP respondeu';
        case 'nat-nova': return h + nomes[e.onde] + ' (NAT) cria uma tradução: ' + e.de + ' vira ' + e.para;
        case 'nat-volta': return h + nomes[e.onde] + ' (NAT) traduz a resposta: ' + e.de + ' volta a ser ' + e.para;
        case 'arp-pedido': return h + nomes[e.de] + ' pergunta ' + (e.v6 ? 'a todos (multicast): "quem tem o endereço IPv6 ' : 'em broadcast: "quem tem o IP ') + e.ip + '?" (' + (e.v6 ? 'NDP, solicitação de vizinho' : 'ARP') + ')';
        case 'arp-resposta': return h + nomes[e.de] + ' responde ao ' + (e.v6 ? 'NDP' : 'ARP') + ': o IP ' + e.ip + ' está em ' + e.mac;
        case 'vpn-fecha': return h + nomes[e.onde] + ' (VPN) cifra o pacote e o fecha dentro de outro, endereçado ao roteador ' + e.para;
        case 'vpn-abre': return h + nomes[e.onde] + ' (VPN) recebeu o túnel de ' + e.de + ', abriu e decifrou o pacote original';
        case 'ttl-expirou': return h + nomes[e.onde] + ' zerou o TTL da sonda ' + e.salto + ' e responde "tempo excedido" a quem enviou (traceroute)';
        case 'trace-salto': return h + 'salto ' + e.salto + ' descoberto: ' + e.ip + ' (' + nomes[e.de] + ')';
        case 'trace-fim': return h + 'salto ' + e.salto + ': o destino ' + e.ip + ' respondeu. Caminho completo';
        case 'packet-in': return h + nomes[e.onde] + ' (SDN) não tem regra para este quadro e o envia ao controlador (packet-in)';
        case 'flow-mod': return h + 'o controlador instala em ' + nomes[e.onde] + ' a regra "' + (e.destino ? 'destino = ' + nomes[e.destino] : 'MAC destino = ' + e.mac) + ' → porta ' + (+String(e.porta).slice(1) + 1) + '" (flow-mod)';
        case 'packet-out': return h + 'o controlador manda ' + nomes[e.onde] + ' encaminhar o quadro retido' + (e.porta ? ' pela porta ' + (+String(e.porta).slice(1) + 1) : ' por todas as portas (inundar)') + ' (packet-out)';
        case 'sdn-acerto': return h + nomes[e.onde] + ' encontrou uma regra' + (e.manual ? ' manual' : '') + ' e encaminhou pela porta ' + (+String(e.porta).slice(1) + 1);
        case 'aprendeu': return h + nomes[e.onde] + ' aprendeu que ' + e.mac + (e.vlan ? ' (VLAN ' + e.vlan + ')' : '') + ' está na porta ' + e.porta;
      }
      return h + e.ev;
    }
    function aoLog(e) {
      if (!ativo) return;
      if (e.ev === 'descarte' && e.onde) marcas.push({ t: e.t, tipo: 'descarte', onde: e.onde });
      else if (e.ev === 'colisao') marcas.push({ t: e.t, tipo: 'colisao', onde: e.entre[0] });
      if (marcas.length > 400) marcas.splice(0, 200);
      if (NO_REGISTRO[e.ev]) { texto.push(frase(e)); if (texto.length > 60) texto.shift(); if (anunciar && INTERESSANTES[e.ev]) ctx.aviso(frase(e)); }
      if (buscando && INTERESSANTES[e.ev] && !achado) achado = e;
      if (passoExp && EXPLICA[e.ev]) filaExp.push(e);
    }
    var achado = null, filaExp = [], passoExp = false, histExp = [];
    var EXPLICA = { 'sack-recupera': 1, 'wifi-tx': 1, 'wifi-ack': 1, 'wifi-cts': 1, 'wifi-nav': 1, 'wifi-perdido': 1, 'wifi-timeout': 1, 'tcp-fase': 1, 'janela-zero': 1, 'janela-abriu': 1, 'sonda-janela': 1, 'tcp-estabelecida': 1, 'tcp-fechada': 1, 'packet-in': 1, 'flow-mod': 1, 'packet-out': 1, 'sdn-acerto': 1, 'ttl-expirou': 1, 'trace-salto': 1, 'trace-fim': 1, 'vpn-fecha': 1, 'vpn-abre': 1, 'espera-meio': 1, tx: 1, colisao: 1, recuo: 1, aprendeu: 1, inundou: 1, encaminhou: 1, filtrado: 1, descarte: 1, entregue: 1, 'arp-pedido': 1, 'arp-resposta': 1, envio: 1 };
    function tabelaTexto(id) {
      var t = sim.tabelaSwitch(id) || {}, ks = Object.keys(t);
      return ks.length ? ks.map(function (k) { return k + ' → porta ' + (+String(t[k]).slice(1) + 1); }).join('; ') : 'vazia';
    }
    /* Texto curto e didático de cada acontecimento (modo passo a passo). */
    function explicar(e) {
      var h = U.fmtTempo(e.t) + ' — ';
      switch (e.ev) {
        case 'envio': return h + 'ENVIAR: ' + nomes[e.de] + ' vai enviar um quadro para ' + nomes[e.para] + '. Ele monta o quadro e o coloca na fila da placa.';
        case 'wifi-tx': return h + (e.tipo === 'rts' ? 'RTS: ' + nomePorta(e.onde) + ' pede a vez no ar (mensagem curta)' : e.tipo === 'cts' ? 'CTS: ' + nomePorta(e.onde) + ' libera o emissor e manda todos os outros esperarem' : e.tipo === 'ack' ? 'ACK: ' + nomePorta(e.onde) + ' confirma que recebeu o quadro' : nomePorta(e.onde) + ' transmite um quadro pelo ar');
        case 'wifi-ack': return h + 'ACK recebido por ' + nomePorta(e.onde) + ': o quadro chegou';
        case 'wifi-cts': return h + 'CTS recebido por ' + nomePorta(e.onde) + ': agora pode enviar os dados';
        case 'wifi-nav': return h + 'NAV: ' + nomePorta(e.onde) + ' ouviu RTS/CTS e fica calado até ' + U.fmtTempo(e.ate);
        case 'wifi-perdido': return h + 'quadro perdido em ' + nomePorta(e.onde) + ': ' + e.motivo;
        case 'wifi-timeout': return h + nomePorta(e.onde) + ': ' + e.motivo + ' (tentativa ' + e.tentativa + ')';
        case 'espera-meio': return h + 'ESCUTAR ANTES DE FALAR (CSMA): ' + nomePorta(e.onde) + ' quer enviar, mas ouve que o meio está ocupado. Ele espera o fim da transmissão, em ' + U.fmtTempo(e.ate) + '.';
        case 'tx': return h + (e.dominio ? 'O meio está livre: ' + nomePorta(e.onde) + ' começa a enviar. ' : e.wifi ? nomePorta(e.onde) + ' começa a transmitir o quadro pelo ar. ' : nomePorta(e.onde) + ' começa a pôr o quadro no cabo. ') + 'Colocar todos os bits leva ' + U.fmtTempo(e.dur) + '.';
        case 'colisao': return h + 'COLISÃO: ' + nomePorta(e.entre[0]) + ' e ' + nomePorta(e.entre[1]) + ' falaram ao mesmo tempo e os sinais se misturaram. Quem detecta a colisão manda um sinal de reforço (jam, ' + U.fmtTempo(e.jam) + ') para todos perceberem e para de enviar.';
        case 'recuo': if (e.wifi) return h + 'RECUO (Wi-Fi): tentativa ' + e.tentativa + '. ' + nomePorta(e.onde) + ' sorteia entre 0 e ' + e.cw + ' intervalos de 9 µs (a janela dobra a cada falha: 15, 31, 63…). Sorteou esperar ' + U.fmtTempo(e.espera) + ', contando só enquanto o ar está livre.'; return h + 'RECUO: tentativa ' + e.tentativa + '. ' + nomePorta(e.onde) + ' sorteia quantos intervalos esperar, entre 0 e ' + (Math.pow(2, Math.min(e.tentativa, 10)) - 1) + ' (o limite dobra a cada colisão). Sorteou esperar ' + U.fmtTempo(e.espera) + ' antes de tentar de novo.';
        case 'chegada': return h + 'O quadro chegou em ' + nomePorta(e.onde) + '.';
        case 'aprendeu': return h + 'APRENDER: ' + nomes[e.onde] + ' (switch) olhou o MAC de ORIGEM ' + e.mac + ' e anotou: "está na porta ' + (+String(e.porta).slice(1) + 1) + '"' + (e.vlan ? ', dentro da VLAN ' + e.vlan : '') + '. Tabela agora: ' + tabelaTexto(e.onde) + '.';
        case 'inundou': return h + 'INUNDAR: ' + nomes[e.onde] + ' não conhece o MAC de DESTINO ' + e.mac + '. Para garantir, copia o quadro para ' + (e.vlan ? 'as portas da mesma VLAN (' + e.vlan + '), menos a de entrada; as outras VLANs nem recebem' : 'todas as portas, menos a de entrada') + '. Só o dono do MAC vai aceitar.';
        case 'encaminhou': return h + 'ENCAMINHAR: ' + nomes[e.onde] + ' já sabe onde está ' + e.mac + ' (porta ' + (+String(e.porta).slice(1) + 1) + ') e manda o quadro só por ela' + (e.vlan ? ' (VLAN ' + e.vlan + ')' : '') + '. Os outros nem ficam sabendo.';
        case 'filtrado': return h + 'FILTRAR: o destino está do mesmo lado de onde o quadro veio; ' + nomes[e.onde] + ' não o repete.';
        case 'descarte': return h + 'PERDA: ' + frase(e).replace(/^.*? — /, '') + '.';
        case 'entregue': return h + 'ENTREGUE: o quadro chegou ao destino, ' + U.fmtTempo(e.atraso) + ' depois de ser criado.';
        case 'arp-pedido': case 'arp-resposta': return frase(e);
      }
      return frase(e);
    }
    function mostrarExp(e) {
      var txt = explicar(e); $('t-expl').hidden = false; $('t-expl-atual').textContent = txt;
      histExp.unshift(txt); if (histExp.length > 30) histExp.pop();
      $('t-expl-lista').innerHTML = histExp.slice(1).map(function (x) { return '<li></li>'; }).join('');
      var lis = $('t-expl-lista').children; histExp.slice(1).forEach(function (x, i) { lis[i].textContent = x; });
      ctx.aviso(txt);
    }
    function proximoPasso() {
      tocando = false; irAoFim = false; buscando = false;
      if (alvo < sim.agora) { criarSim(); filaExp = []; histExp = []; }
      if (!filaExp.length) {
        passoExp = true; var n = 0;
        while (!filaExp.length && !sim.terminou && n < 200000) { sim.passo(); n++; }
        passoExp = false;
      }
      if (!filaExp.length) { aviso('Não há mais nada a explicar: a simulação terminou.'); atualizarBotoes(); return; }
      alvo = tela = sim.agora; atualizarBotoes(); mostrarExp(filaExp.shift());
    }

    /* ---------- Simulação ---------- */
    function criarSim() { sim = BC.motor.criar(proj, { limiteRegistro: 1, aoLog: aoLog }); marcas = []; texto = []; filaExp = []; histExp = []; if (ui) ui.querySelector('#t-expl').hidden = true; tela = 0; achado = null; }
    function escala() {
      if (escalaSel !== 'auto') return +escalaSel;
      /* Só pings: pacotes pequenos (~100 bytes); senão usa o pacote cheio de 1500 bytes */
      var pb = proj.envios.length && proj.envios.every(function (e) { return e.tipo === 'ping'; }) ? 100 : 1500;
      var tip = 1e-3; proj.cabos.forEach(function (c) { var r = ctx.modelo.taxaCabo(c); if (r.taxa > 0) tip = Math.min(tip, pb * 8 / r.taxa + c.comprimento / 2e8); });
      var aw = BC.wifi ? BC.wifi.associar(proj) : []; if (aw.length) tip = 1500 * 8 / Math.min.apply(null, aw.map(function (x) { return x.taxa; }));
      return Math.max(1e-9, tip / 1.5);
    }
    function iniciarPrevisao() {
      tFim = null; prev = BC.motor.criar(proj, { limiteRegistro: 1 });
    }
    function velocidade(ms) { var t0 = performance.now(); return function () { return performance.now() - t0 < ms; }; }
    function avancar(ate, ms) {
      var ok = velocidade(ms);
      while (sim.agora < ate && ok()) { var r = sim.avancarAte(ate, 4000); if (r.parou !== 'orcamento') break; }
      tela = sim.agora;
      return sim.agora >= ate;
    }

    function quadro(agoraMs) {
      if (!ativo) return;
      var dt = ultimoQuadro === null ? 0 : Math.min(0.1, (agoraMs - ultimoQuadro) / 1000); ultimoQuadro = agoraMs;
      var reduzir = P.dados.movimento;
      if (prev && tFim === null) { var f = prev.fatia(15000), t0 = performance.now(); while (!f.fim && performance.now() - t0 < 3) f = prev.fatia(15000); if (f.fim) { tFim = prev.ultimoEvento; $('t-barra').disabled = false; $('t-prog').textContent = ''; } else $('t-prog').textContent = 'calculando a duração…'; }
      if (buscando) procurar();
      else if (irAoFim) { var parou = true; if (!sim.terminou) { var ok = velocidade(ORCAMENTO_MS); while (!sim.terminou && ok()) sim.fatia(4000); parou = sim.terminou; } if (parou) { irAoFim = false; $('t-prog').textContent = ''; alvo = tela = sim.ultimoEvento; tocando = false; aviso('Simulação concluída em ' + U.fmtTempo(sim.ultimoEvento)); } else { tela = sim.agora; $('t-prog').textContent = 'calculando… ' + U.fmtTempo(sim.agora); } }
      else {
        if (tocando && !reduzir) {
          var esc = escala(); alvo += dt * esc;
          /* Sem nada no cabo nem em fila: pula o tempo ocioso até logo antes do próximo evento (como o NAM faz com as pausas) */
          var prx = sim.proximoEvento;
          if (prx !== null && prx > alvo + esc * 0.6 && sim.ocioso && !marcas.some(function (m) { return alvo - m.t < esc * 2.5; })) alvo = prx - esc * 0.4;
          if (tFim !== null && alvo > tFim) { alvo = tFim; }
        }
        if (alvo < sim.agora - 1e-15) { criarSim(); }
        avancar(alvo, ORCAMENTO_MS);
        if (tocando && tFim !== null && sim.agora >= tFim) { tocando = false; atualizarBotoes(); aviso('Simulação concluída em ' + U.fmtTempo(tFim)); }
      }
      desenhar();
      if (agoraMs - ultimaUI > 100) { ultimaUI = agoraMs; atualizarUI(); }
      requestAnimationFrame(quadro);
    }
    function aviso(t) { ctx.aviso(t); }
    function atualizarUI() {
      var b = $('t-barra'); if (tFim !== null && !b.matches(':active')) { b.value = tFim > 0 ? Math.round(1000 * Math.min(1, tela / tFim)) : 0; }
      $('t-hora').textContent = 't = ' + U.fmtTempo(tela) + (tFim !== null ? ' de ' + U.fmtTempo(tFim) : '');
      b.setAttribute('aria-valuetext', U.fmtTempo(tela));
      if (ctx.aoTick) ctx.aoTick();
      if (ctx.analise && sim) ctx.analise.atualizar({ med: sim.medicoes(), t: tela, terminou: sim.terminou && sim.agora >= sim.ultimoEvento });
      if (ctx.envios && sim) ctx.envios.progresso({ med: sim.medicoes(), t: tela, terminou: sim.terminou && sim.agora >= sim.ultimoEvento });
      var lista = $('t-lista'), det = $('t-registro'); if (det.open) { lista.innerHTML = ''; texto.slice().reverse().forEach(function (tx) { var li = document.createElement('li'); li.textContent = tx; lista.appendChild(li); }); }
    }
    function atualizarBotoes() {
      var b = $('t-tocar'), reduzir = P.dados.movimento;
      b.setAttribute('aria-pressed', tocando); b.textContent = tocando ? '⏸ Pausar' : '▶ Tocar'; b.disabled = !!reduzir;
      b.title = reduzir ? 'Reduzir movimento está ligado: use Passo ou Próximo evento' : 'Toca a animação (espaço)';
    }

    /* Procura o próximo descarte, colisão, retransmissão ou fim de arquivo, evento a evento. */
    function procurar() {
      var ok = velocidade(ORCAMENTO_MS * 1.5), n = 0;
      while (!achado && !sim.terminou && ok()) { for (var i = 0; i < 500 && !achado && sim.passo(); i++) n++; }
      if (achado) { buscando = false; alvo = tela = sim.agora; tocando = false; atualizarBotoes(); $('t-prog').textContent = ''; aviso(frase(achado)); achado = null; return; }
      if (sim.terminou) { buscando = false; tocando = false; $('t-prog').textContent = ''; aviso('Não há mais eventos interessantes adiante'); alvo = tela = sim.ultimoEvento; return; }
      tela = sim.agora; $('t-prog').textContent = 'procurando… ' + U.fmtTempo(sim.agora);
    }

    /* ---------- Ligações dos botões ---------- */
    $('t-tocar').addEventListener('click', function () { tocando = !tocando; atualizarBotoes(); aviso(tocando ? 'Tocando' : 'Pausado em ' + U.fmtTempo(tela)); });
    $('t-recomecar').addEventListener('click', function () { tocando = false; irAoFim = false; buscando = false; alvo = 0; criarSim(); atualizarBotoes(); aviso('Voltou ao tempo zero'); });
    $('t-passo').addEventListener('click', function () { tocando = false; alvo = Math.max(alvo, tela) + escala() * 0.5; if (tFim !== null) alvo = Math.min(alvo, tFim); atualizarBotoes(); aviso('Passo de ' + U.fmtTempo(escala() * 0.5)); });
    $('t-explica').addEventListener('click', proximoPasso);
    $('t-evento').addEventListener('click', function () { tocando = false; irAoFim = false; if (alvo < sim.agora) criarSim(); achado = null; buscando = true; atualizarBotoes(); });
    $('t-fim').addEventListener('click', function () { tocando = false; buscando = false; if (alvo < sim.agora) criarSim(); irAoFim = true; atualizarBotoes(); });
    $('t-vel').addEventListener('change', function (ev) { escalaSel = ev.target.value; aviso('Velocidade: 1 s na tela = ' + (escalaSel === 'auto' ? 'automático' : U.fmtTempo(+escalaSel))); });
    /* Mais devagar/mais rápido: passa para a velocidade da lista que está 10 vezes abaixo ou acima da atual (também a partir do Automático). */
    function mudarVelocidade(dir) {
      var vals = VELOCIDADES.filter(function (v) { return v[0] !== 'auto'; }).map(function (v) { return v[0]; }), atual = escala(), melhor = vals[0], dist = Infinity;
      vals.forEach(function (v) { var d = Math.abs(Math.log(v / atual)); if (d < dist) { dist = d; melhor = v; } });
      var i = vals.indexOf(melhor) + dir; i = Math.max(0, Math.min(vals.length - 1, i));
      escalaSel = String(vals[i]); $('t-vel').value = escalaSel; aviso('Velocidade: 1 s na tela = ' + U.fmtTempo(vals[i]));
    }
    $('t-mais-lento').addEventListener('click', function () { mudarVelocidade(-1); });
    $('t-mais-rapido').addEventListener('click', function () { mudarVelocidade(1); });
    $('t-barra').addEventListener('input', function (ev) { if (tFim === null) return; tocando = false; irAoFim = false; buscando = false; alvo = tFim * (+ev.target.value) / 1000; atualizarBotoes(); });
    $('t-voz').addEventListener('change', function (ev) { anunciar = ev.target.checked; });
    document.addEventListener('keydown', function (ev) {
      if (!ativo || ev.key !== ' ' || /^(INPUT|TEXTAREA|SELECT|BUTTON|SUMMARY)$/.test(ev.target.tagName) || ev.target.closest && ev.target.closest('[data-id]')) return;
      ev.preventDefault(); $('t-tocar').click();
    });
    $('t-bits').addEventListener('change', function (ev) { bitsFio = ev.target.checked; aviso(bitsFio ? 'Bits no fio: cada pacote aparece como uma barra do tamanho que ocupa no cabo' : 'Modo ponto'); });
    var ciclo = 0;
    function abrir(v) { tocando = false; atualizarBotoes(); ctx.analise.abrirPacote(v); }
    $('t-pacote').addEventListener('click', function () {
      var em = sim.estado().emVoo.filter(function (v) { return v.tipo !== 'ack' || true; }); if (!em.length) { aviso('Não há pacote no cabo agora. Use Passo e tente de novo.'); return; }
      abrir(em[(ciclo++) % em.length]);
    });
    camada.addEventListener('pointerdown', function (ev) {
      var g = ev.target.closest && ev.target.closest('[data-voo]'); if (!g || !ativo) return;
      ev.stopPropagation(); var id = g.getAttribute('data-voo'), v = sim.estado().emVoo.filter(function (x) { return String(x.id) === id; })[0]; if (v) abrir(v);
    }, true);
    P.ouvintes.push(function (k) { if (k === 'paleta' || k === 'tudo') definirPadroes(); if (ativo) atualizarBotoes(); });
    definirPadroes();

    /* ---------- Entrar e sair ---------- */
    function entrar() {
      if (ativo) return;
      proj = JSON.parse(JSON.stringify(modelo.projeto)); preparar(); criarSim(); iniciarPrevisao();
      ativo = true; if (ctx.envios) ctx.envios.progresso(null); tocando = false; irAoFim = false; buscando = false; alvo = 0; ultimoQuadro = null; ui.hidden = false;
      $('t-barra').disabled = true; $('t-barra').value = 0; atualizarBotoes(); atualizarUI();
      ctx.corpo.classList.add('com-tempo'); requestAnimationFrame(quadro);
      aviso(proj.envios.length ? 'Vista Tempo: ' + proj.envios.length + ' envio(s). Aperte Tocar.' : 'Vista Tempo: ainda não há envios. Volte à vista Lógica e use a ferramenta Envio.');
    }
    function sair() {
      if (!ativo) return; ativo = false; tocando = false; limpar(); ui.hidden = true; ctx.corpo.classList.remove('com-tempo'); if (ctx.envios) ctx.envios.progresso(null); if (ctx.analise) { ctx.analise.fecharPacote(); ctx.analise.zerar(); } sim = null; prev = null;
    }
    function reiniciar() { if (!ativo) return; var t = alvo; proj = JSON.parse(JSON.stringify(modelo.projeto)); preparar(); criarSim(); iniciarPrevisao(); alvo = 0; }
    return { estadoSim: function () { if (!ativo || !sim) return null; var fa = sim.falhasAtivas(), r = { caidos: {}, desligados: {} }; fa.cabos.forEach(function (id) { r.caidos[id] = true; }); fa.disp.forEach(function (id) { r.desligados[id] = true; }); return r; }, tabelas: function (id) { return sim ? { t: sim.agora, fluxos: sim.tabelaFluxos(id), mac: sim.tabelaSwitch(id), arp: sim.tabelaARP(id), rotas: sim.tabelaRotas(id), nat: sim.tabelaNAT(id), dhcp: sim.tabelaDHCP(id) } : null; }, entrar: entrar, sair: sair, ativo: function () { return ativo; }, reiniciar: reiniciar, estado: function () { return { tela: tela, tFim: tFim, tocando: tocando, alvo: alvo }; },
      _irPara: function (t) { alvo = t; }, _sim: function () { return sim; } };
  }
  BC.tempo = { criar: criar };
})();
