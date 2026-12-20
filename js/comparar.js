/* Comparar: guarda a rede como "versão A", e depois compara os números dela com os da rede atual (mesma semente e mesmos envios). */
(function () {
  'use strict';
  var BC = window.BC, U = BC.util, CHAVE = 'bancada-comparar';
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function criar(ctx) {
    var modelo = ctx.modelo, aviso = ctx.aviso, A = null, rodando = 0;
    try { var s = localStorage.getItem(CHAVE); if (s) A = JSON.parse(s); } catch (e) { A = null; }
    var sec = document.createElement('details'); sec.id = 'comparar';
    sec.innerHTML = '<summary>Comparar duas versões da rede</summary><div id="cmp-corpo"></div>';
    ctx.corpo.appendChild(sec);
    var corpo = sec.querySelector('#cmp-corpo');

    function guardar() {
      A = { guardadoEm: new Date().toISOString(), projeto: JSON.parse(JSON.stringify(modelo.projeto)) };
      try { localStorage.setItem(CHAVE, JSON.stringify(A)); } catch (e) { /* ok */ }
      aviso('Versão A guardada. Mude a rede e use "Comparar com a versão A".'); desenhar();
    }
    function nomes(p) { var n = {}; p.dispositivos.forEach(function (d) { n[d.id] = d.nome; }); return n; }
    function resumoEnvio(p, e, i) { var n = nomes(p); return 'Envio ' + (i + 1) + ' (' + e.tipo + '): ' + (n[e.de] || '?') + ' → ' + (n[e.para] || '?'); }

    /* Roda uma simulação até o fim em fatias, sem travar a página. */
    function rodar(proj, semente, aoFim, aoProgresso, id) {
      var p = JSON.parse(JSON.stringify(proj)); p.simulacao = Object.assign({}, p.simulacao, { semente: semente });
      var sim = BC.motor.criar(p, { limiteRegistro: 1 });
      (function passo() {
        if (id !== rodando) return;
        var t0 = performance.now(), f = { fim: false };
        while (!f.fim && performance.now() - t0 < 12) f = sim.fatia(5000);
        if (f.fim) aoFim(sim); else { aoProgresso(sim.agora); setTimeout(passo, 0); }
      })();
    }
    function comparar() {
      if (!A) return; var id = ++rodando, semente = A.projeto.simulacao ? A.projeto.simulacao.semente : 1, resA = null, resB = null;
      corpo.querySelector('#cmp-estado').textContent = 'Calculando as duas versões…';
      function pronto() {
        if (!resA || !resB) return; mostrar(resA, resB);
      }
      rodar(A.projeto, semente, function (s) { resA = { med: s.medicoes(), fim: s.ultimoEvento }; pronto(); }, function (t) { corpo.querySelector('#cmp-estado').textContent = 'Calculando… versão A em ' + U.fmtTempo(t); }, id);
      rodar(modelo.projeto, semente, function (s) { resB = { med: s.medicoes(), fim: s.ultimoEvento }; pronto(); }, function (t) { corpo.querySelector('#cmp-estado').textContent = 'Calculando… versão atual em ' + U.fmtTempo(t); }, id);
    }
    function melhor(a, b, menor) { if (a === null || b === null || a === undefined || b === undefined || a === b) return ['', '']; var aMelhor = menor ? a < b : a > b; return [aMelhor ? ' ✓ melhor' : '', aMelhor ? '' : ' ✓ melhor']; }
    function linha(rot, a, b, fmt, menor) {
      var m = melhor(a, b, menor); return '<tr><th scope="row">' + esc(rot) + '</th><td>' + (a === null || a === undefined ? '—' : esc(fmt(a))) + m[0] + '</td><td>' + (b === null || b === undefined ? '—' : esc(fmt(b))) + m[1] + '</td></tr>';
    }
    function mostrar(ra, rb) {
      var pa = A.projeto, pb = modelo.projeto, h = '<p>Mesma semente (' + (pa.simulacao ? pa.simulacao.semente : 1) + '). Envios ligados pelo número de ordem.</p>';
      var n = Math.max(pa.envios.length, pb.envios.length);
      if (pa.envios.length !== pb.envios.length) h += '<p class="alerta">⚠ As versões têm quantidades diferentes de envios (' + pa.envios.length + ' e ' + pb.envios.length + '). Só aparecem os envios que existem nas duas.</p>';
      var tn = function (x) { return U.fmtTempo(x); };
      for (var i = 0; i < Math.min(pa.envios.length, pb.envios.length); i++) {
        var ea = pa.envios[i], eb = pb.envios[i], fa = ra.med.fluxos[ea.id], fb = rb.med.fluxos[eb.id]; if (!fa || !fb) continue;
        var st = BC.prefs.estiloFluxo(i);
        h += '<table class="med"><caption>' + esc(resumoEnvio(pb, eb, i)) + ' (' + st.forma + ', ' + st.padrao + ')</caption><thead><tr><th scope="col">Medida</th><th scope="col">Versão A (guardada)</th><th scope="col">Versão atual</th></tr></thead><tbody>' +
          linha('Tempo total', fa.tempoTotal, fb.tempoTotal, tn, true) + linha('Vazão', fa.vazao, fb.vazao, U.fmtTaxa, false) +
          linha('Entregues', fa.entregues, fb.entregues, String, false) + linha('Perdidos', fa.perdidos, fb.perdidos, String, true) + linha('Reenvios (TCP)', fa.retransmissoes, fb.retransmissoes, String, true) +
          linha('Atraso médio', fa.atrasoMedio, fb.atrasoMedio, tn, true) + '</tbody></table>';
      }
      function pico(r) { return Object.keys(r.med.portas).reduce(function (m, k) { return Math.max(m, r.med.portas[k].filaMax); }, 0); }
      function desc(r) { return Object.keys(r.med.portas).reduce(function (m, k) { return m + r.med.portas[k].descartes; }, 0); }
      h += '<table class="med"><caption>Rede inteira</caption><thead><tr><th scope="col">Medida</th><th scope="col">Versão A</th><th scope="col">Versão atual</th></tr></thead><tbody>' +
        linha('Fim da simulação', ra.fim, rb.fim, tn, true) + linha('Maior fila', pico(ra), pico(rb), String, true) + linha('Descartes nas filas', desc(ra), desc(rb), String, true) + '</tbody></table>';
      corpo.querySelector('#cmp-estado').textContent = 'Pronto.'; corpo.querySelector('#cmp-res').innerHTML = h; aviso('Comparação pronta');
    }
    function desenhar() {
      var h = '<p class="suave">Ideia: guarde a rede como versão A, mude uma coisa (por exemplo trocar o hub por um switch ou aumentar a fila) e compare os números.</p>' +
        '<div class="linha"><button type="button" id="cmp-guardar">Guardar a rede atual como versão A</button>' +
        '<button type="button" id="cmp-rodar"' + (A ? '' : ' disabled') + '>Comparar com a versão A</button>' + (A ? '<button type="button" id="cmp-limpar">Esquecer a versão A</button>' : '') + '</div>';
      h += '<p id="cmp-info">' + (A ? 'Versão A guardada: ' + esc(A.projeto.meta.titulo) + ', ' + A.projeto.dispositivos.length + ' dispositivos, ' + A.projeto.envios.length + ' envio(s).' : 'Ainda não há versão A.') + '</p><p id="cmp-estado" role="status"></p><div id="cmp-res"></div>';
      corpo.innerHTML = h;
      corpo.querySelector('#cmp-guardar').addEventListener('click', guardar);
      var r = corpo.querySelector('#cmp-rodar'); if (r) r.addEventListener('click', comparar);
      var l = corpo.querySelector('#cmp-limpar'); if (l) l.addEventListener('click', function () { A = null; try { localStorage.removeItem(CHAVE); } catch (e) { /* ok */ } desenhar(); aviso('Versão A esquecida'); });
    }
    desenhar();
    return { guardar: guardar, comparar: comparar, aberto: function () { return sec.open; } };
  }
  BC.comparar = { criar: criar };
})();
