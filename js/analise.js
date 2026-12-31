/* Análise: abrir o pacote por camadas, medições com gráficos, gargalo, previsão × medido (Graduação) e diagnóstico (Técnico). */
(function () {
  'use strict';
  var BC = window.BC, U = BC.util, P = BC.prefs;
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var MSS = 1460, CAB = 40;

  function criar(ctx) {
    var modelo = ctx.modelo, lateral = ctx.lateral, aberto = null, ultimo = null, aviso = ctx.aviso, graficoDe = null;
    var secao = document.createElement('details'); secao.id = 'medicoes';
    secao.innerHTML = '<summary>Medições, gargalo e previsão</summary><div id="med-corpo"><p class="suave">Rode a simulação na vista Tempo para ver os números.</p></div>';
    ctx.corpo.appendChild(secao);
    var corpoMed = secao.querySelector('#med-corpo');
    function modo() { return modelo.projeto.meta && modelo.projeto.meta.modo === 'graduacao' ? 'graduacao' : 'tecnico'; }
    function nome(id) { var d = modelo.dispositivo(id); return d ? d.nome : '?'; }
    function nomePorta(k) { return nome(String(k).split('/')[0]); }
    function ehHost(id) { var d = modelo.dispositivo(id), t = d && BC.catalogo.dispositivo(d.tipo); return t && t.comportamento === 'host'; }

    /* ---------- Caminho e gargalo teórico (menos saltos entre dois dispositivos) ---------- */
    function caminho(de, para) {
      var cabos = modelo.projeto.cabos, ant = {}; ant[de] = null; var fila = [de];
      while (fila.length) {
        var x = fila.shift(); if (x === para) break;
        cabos.forEach(function (c) { var y = c.a[0] === x ? c.b[0] : c.b[0] === x ? c.a[0] : null; if (y && !(y in ant)) { ant[y] = { de: x, cabo: c }; fila.push(y); } });
      }
      if (!(para in ant)) return null;
      var r = [], n = para; while (ant[n]) { r.unshift(ant[n].cabo); n = ant[n].de; } return r;
    }
    function trechos(e) {
      var cam = caminho(e.de, e.para); if (!cam) return null;
      return cam.map(function (c) { var t = modelo.taxaCabo(c); return { cabo: c, taxa: t.taxa, limita: t.limita, prop: c.comprimento / BC.catalogo.VELOCIDADE_SINAL + (+c.atraso || 0) }; });
    }
    function lento(tr) { return tr.reduce(function (m, x) { return x.taxa < m.taxa ? x : m; }, tr[0]); }
    function nomeCabo(c) { return nome(c.a[0]) + ' ⇄ ' + nome(c.b[0]); }
    function atrasoTeorico(tr, bytes) { return tr.reduce(function (s, x) { return s + bytes * 8 / x.taxa + x.prop; }, 0); }
    function teorico(e) {
      var tr = trechos(e); if (!tr || !tr.length) return null; var g = lento(tr), r = { gargalo: g, trechos: tr };
      if (e.tipo === 'arquivo') { var segs = Math.ceil(e.tamanho / MSS); r.tempo = (e.tamanho + segs * CAB) * 8 / g.taxa + tr.reduce(function (s, x) { return s + x.prop + (x === g ? 0 : 1500 * 8 / x.taxa); }, 0); r.formula = 'T ≈ (L + cabeçalhos) × 8 ÷ R do gargalo + propagação'; }
      else if (e.tipo === 'fluxo') { r.vazao = Math.min(e.taxa, g.taxa); r.formula = 'vazão ≈ menor entre o ritmo pedido e a taxa do gargalo'; }
      else if (e.tipo === 'ping') { r.atraso = 2 * atrasoTeorico(tr, 64); r.formula = 'RTT ≈ 2 × Σ (64 × 8 ÷ R + propagação) em cada trecho'; }
      else if (e.tipo === 'pacote') { r.atraso = atrasoTeorico(tr, e.tamanho || 1000); r.formula = 'atraso ≈ Σ (L × 8 ÷ R + propagação) em cada trecho'; }
      return r;
    }

    /* ---------- Gargalo observado (para destacar no desenho) ---------- */
    function observado(med) {
      var melhor = null;
      Object.keys(med.portas).forEach(function (k) { var p = med.portas[k], pt = p.descartes * 1000 + p.filaMax; if (p.descartes > 0 || p.filaMax >= 5) if (!melhor || pt > melhor.pt) melhor = { chave: k, pt: pt, p: p }; });
      if (!melhor) return null;
      var c = modelo.projeto.cabos.filter(function (x) { return x.a[0] + '/' + x.a[1] === melhor.chave || x.b[0] + '/' + x.b[1] === melhor.chave; })[0];
      return c ? { cabo: c, chave: melhor.chave, p: melhor.p } : null;
    }

    /* ---------- Gráficos SVG simples ---------- */
    function grafico(titulo, pontos, ux, uy, fmtY) {
      var W = 320, H = 130, m = 34, xs = pontos.map(function (p) { return p[0]; }), ys = pontos.map(function (p) { return p[1]; });
      var x1 = Math.max.apply(null, xs) || 1, y1 = Math.max.apply(null, ys) || 1;
      var pts = pontos.map(function (p) { return (m + (p[0] / x1) * (W - m - 6)).toFixed(1) + ',' + (H - 20 - (p[1] / y1) * (H - 34)).toFixed(1); }).join(' ');
      return '<figure class="grafico"><figcaption>' + esc(titulo) + '</figcaption><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(titulo + ': de 0 até ' + fmtY(y1) + ' em ' + U.fmtTempo(x1)) + '">' +
        '<line x1="' + m + '" y1="' + (H - 20) + '" x2="' + (W - 6) + '" y2="' + (H - 20) + '" stroke="var(--suave)"/><line x1="' + m + '" y1="14" x2="' + m + '" y2="' + (H - 20) + '" stroke="var(--suave)"/>' +
        '<polyline fill="none" stroke="var(--acento)" stroke-width="2.5" points="' + pts + '"/>' +
        '<text x="' + m + '" y="' + (H - 6) + '" font-size="10" fill="var(--texto)">0</text><text x="' + (W - 6) + '" y="' + (H - 6) + '" text-anchor="end" font-size="10" fill="var(--texto)">' + esc(U.fmtTempo(x1)) + '</text>' +
        '<text x="' + (m - 3) + '" y="22" text-anchor="end" font-size="10" fill="var(--texto)">' + esc(fmtY(y1)) + '</text></svg></figure>';
    }
    function amostrar(serie, n) { if (serie.length <= n) return serie; var out = [], passo = serie.length / n; for (var i = 0; i < n; i++) out.push(serie[Math.floor(i * passo)]); out.push(serie[serie.length - 1]); return out; }

    /* ---------- Painel de medições ---------- */
    function pct(a, b) { return b ? Math.round(100 * (a - b) / b) : 0; }
    function previsao(e, f, g) {
      var campo = e.tipo === 'arquivo' ? ['tempo total', 's'] : e.tipo === 'fluxo' ? ['vazão', 'Mb/s'] : (e.tipo === 'ping' || e.tipo === 'pacote') ? ['atraso', 'ms'] : null;
      if (!campo) return '';
      var prev = e.previsao, medido = null, th = teorico(e);
      if (f) medido = e.tipo === 'arquivo' ? f.tempoTotal : e.tipo === 'fluxo' ? (f.vazao !== null ? f.vazao / 1e6 : null) : e.tipo === 'ping' ? (f.rtts.length ? f.rtts.reduce(function (s, x) { return s + x; }, 0) / f.rtts.length * 1e3 : null) : (f.atrasoMedio !== null ? f.atrasoMedio * 1e3 : null);
      var h = '<div class="previsao"><label for="pv-' + e.id + '">Sua previsão de ' + campo[0] + ' (' + campo[1] + ')</label><input type="number" step="any" id="pv-' + e.id + '" data-prev="' + e.id + '" value="' + (prev !== undefined && prev !== null ? prev : '') + '">';
      if (th) h += '<p class="suave">Fórmula: ' + esc(th.formula) + '. Taxa do gargalo: ' + esc(U.fmtTaxa(th.gargalo.taxa)) + ' (' + esc(nomeCabo(th.gargalo.cabo)) + ').</p>';
      if (medido !== null && medido !== undefined) {
        h += '<p><strong>Medido:</strong> ' + (+medido.toPrecision(4)) + ' ' + campo[1] + '. ';
        if (prev !== undefined && prev !== null && prev !== '' && +prev > 0) h += '<strong>Previsão × medido:</strong> ' + prev + ' ' + campo[1] + ' × ' + (+medido.toPrecision(4)) + ' ' + campo[1] + ' (diferença de ' + pct(+prev, medido) + '%).';
        else h += 'Escreva uma previsão para comparar.';
        if (th) { var tv = th.tempo !== undefined ? th.tempo : th.atraso !== undefined ? th.atraso : th.vazao; if (tv !== undefined) h += ' Valor da fórmula: ' + (+(campo[1] === 'ms' ? tv * 1e3 : campo[1] === 'Mb/s' ? tv / 1e6 : tv).toPrecision(4)) + ' ' + campo[1] + '.'; }
        h += '</p>';
      }
      return h + '</div>';
    }
    function diagnostico(e, i, f, med) {
      var th = teorico(e), L = [];
      if (th) L.push('O trecho mais lento é ' + nomeCabo(th.gargalo.cabo) + ' (' + U.fmtTaxa(th.gargalo.taxa) + ', limitado por ' + th.gargalo.limita + '). Nada passa mais rápido que isso.');
      if (f.perdidos) L.push(f.perdidos + ' pacote(s) se perderam: ' + Object.keys(f.perdas).map(function (k) { return f.perdas[k] + ' por ' + k; }).join(', ') + '.');
      if (f.retransmissoes) L.push('O TCP reenviou ' + f.retransmissoes + ' segmento(s)' + (f.timeouts ? ' e esperou tempo esgotado ' + f.timeouts + ' vez(es)' : '') + ': cada reenvio gasta tempo e capacidade.');
      var o = observado(med); if (o) L.push('Fila cheia em ' + nomePorta(o.chave) + ': chegava mais rápido do que saía (fila chegou a ' + o.p.filaMax + ' pacotes, ' + o.p.descartes + ' descarte(s)). Aumentar a fila ou usar um cabo/placa mais rápido ajuda.');
      if (e.tipo === 'arquivo' && f.vazao && th) L.push('Vazão útil medida: ' + U.fmtTaxa(f.vazao) + ' de no máximo ' + U.fmtTaxa(th.gargalo.taxa) + ' no gargalo.');
      if (!L.length) L.push('Nada de errado: sem perdas e dentro do esperado.');
      return '<ul class="diag"><li>' + L.map(esc).join('</li><li>') + '</li></ul>';
    }
    function tabela(med) {
      var envios = modelo.projeto.envios, u = BC.emBits, h = '<table class="med"><caption class="so-leitor">Medições por envio</caption><thead><tr><th scope="col">Envio</th><th scope="col">Enviados</th><th scope="col">Entregues</th><th scope="col">Perdidos</th><th scope="col">Reenvios</th><th scope="col">Vazão</th><th scope="col">Atraso médio (mín–máx)</th><th scope="col">Tempo total</th></tr></thead><tbody>';
      envios.forEach(function (e, i) {
        var f = med.fluxos[e.id], st = P.estiloFluxo(i); if (!f) return;
        h += '<tr><th scope="row">' + (i + 1) + ' (' + st.forma + ')</th><td>' + f.enviados + '</td><td>' + f.entregues + ' (' + U.fmtTamanho(f.bytesEntregues, u) + ')</td><td>' + f.perdidos + (f.perdidos ? ' ✕' : '') + '</td><td>' + f.retransmissoes + '</td><td>' + (f.vazao ? U.fmtTaxa(f.vazao) : '—') + '</td><td>' +
          (f.atrasoMedio !== null ? U.fmtTempo(f.atrasoMedio) + ' (' + U.fmtTempo(f.atrasoMin) + '–' + U.fmtTempo(f.atrasoMax) + ')' : (f.rtts.length ? 'RTT ' + U.fmtTempo(f.rtts[f.rtts.length - 1]) : '—')) + '</td><td>' + (f.tempoTotal !== null ? U.fmtTempo(f.tempoTotal) : '—') + '</td></tr>';
      });
      return h + '</tbody></table>';
    }
    function desenharPainel() {
      var s = ultimo, envios = modelo.projeto.envios;
      if (!envios.length) { corpoMed.innerHTML = '<p class="suave">Crie um envio e rode a simulação na vista Tempo para ver os números.</p>'; return; }
      var med = s ? s.med : { fluxos: {}, portas: {} }, grad = modo() === 'graduacao', h = '';
      var o = s ? observado(med) : null;
      if (o) h += '<p class="gargalo-txt"><strong>⚠ Gargalo observado:</strong> ' + esc(nomeCabo(o.cabo)) + ' (cabo de ' + esc(U.fmtTaxa(modelo.taxaCabo(o.cabo).taxa)) + '), fila de ' + esc(nomePorta(o.chave)) + ' com até ' + o.p.filaMax + ' pacotes e ' + o.p.descartes + ' descarte(s).</p>';
      if (s) h += tabela(med);
      envios.forEach(function (e, i) {
        var f = med.fluxos[e.id], st = P.estiloFluxo(i);
        h += '<section class="med-envio"><h3>Envio ' + (i + 1) + ' (' + st.forma + ', ' + st.padrao + '): ' + esc(nome(e.de)) + ' → ' + esc(nome(e.para)) + '</h3>';
        if (e.tipo === 'traceroute' && f && f.trace) {
          var ks = Object.keys(f.trace).map(Number).sort(function (x, y) { return x - y; }), ult = ks.length ? ks[ks.length - 1] : 0, chegou = ks.some(function (k) { return f.trace[k].fim; });
          h += '<table class="med"><caption>Caminho descoberto (traceroute)</caption><thead><tr><th scope="col">Salto</th><th scope="col">Equipamento</th><th scope="col">Endereço</th><th scope="col">Tempo de ida e volta</th></tr></thead><tbody>' +
            ks.map(function (k) { var x = f.trace[k]; return '<tr><td>' + k + '</td><td>' + esc(x.dev) + (x.fim ? ' (destino)' : '') + '</td><td>' + esc(x.ip) + '</td><td>' + esc(U.fmtTempo(x.rtt)) + '</td></tr>'; }).join('') + '</tbody></table>' +
            (chegou ? '<p class="suave">O TTL começa em 1 e sobe de 1 em 1. Quem zera o TTL avisa quem é. Quando o destino responde, o caminho terminou.</p>' : '<p class="alerta">O rastro parou depois do salto ' + ult + '. O próximo roteador não sabe para onde mandar (falta rota) ou o caminho de volta não existe. Veja a tabela de rotas dele.</p>');
        }
        if (grad && e.tipo !== 'traceroute') h += previsao(e, f);
        else if (f && s && (s.terminou || f.concluidoEm !== null)) h += '<p><strong>Por que ficou assim?</strong></p>' + diagnostico(e, i, f, med);
        h += '</section>';
      });
      if (s) {
        var ids = envios.filter(function (e) { return med.fluxos[e.id] && med.fluxos[e.id].serieEntrega.length > 1; });
        if (ids.length) {
          if (!graficoDe || !ids.some(function (e) { return e.id === graficoDe; })) graficoDe = ids[0].id;
          var f = med.fluxos[graficoDe], fim = f.serieEntrega[f.serieEntrega.length - 1][0] || 1;
          h += '<label for="med-gr">Gráficos do envio</label><select id="med-gr">' + ids.map(function (e) { return '<option value="' + e.id + '"' + (e.id === graficoDe ? ' selected' : '') + '>Envio ' + (envios.indexOf(e) + 1) + '</option>'; }).join('') + '</select><div class="graficos">';
          h += grafico('Vazão no tempo', amostrar(BC.motor.vazaoNoTempo(f.serieEntrega, Math.max(fim / 40, 1e-9)), 60), 's', 'b/s', function (v) { return U.fmtTaxa(v); });
          if (f.serieCwnd && f.serieCwnd.length > 1) h += grafico('Janela de congestionamento (segmentos)', amostrar(f.serieCwnd, 80), 's', 'seg', function (v) { return Math.round(v) + ' seg'; });
          if (f.serieSsthresh && f.serieSsthresh.length > 1) h += grafico('Limiar de partida lenta (ssthresh, segmentos)', amostrar(f.serieSsthresh, 80), 's', 'seg', function (v) { return Math.round(v) + ' seg'; });
          if (f.serieRwnd && f.serieRwnd.length > 1) h += grafico('Janela anunciada pelo receptor (controle de fluxo, segmentos)', amostrar(f.serieRwnd, 80), 's', 'seg', function (v) { return Math.round(v) + ' seg'; });
          if (f.conexao && f.conexao.length) h += '<h4>Vida da conexão TCP</h4><table class="med"><thead><tr><th scope="col">Tempo</th><th scope="col">Passo</th><th scope="col">Quem manda</th></tr></thead><tbody>' + f.conexao.map(function (x) { var d = modelo.dispositivo(x.de); return '<tr><td>' + U.fmtTempo(x.t) + '</td><td>' + esc(x.fase) + '</td><td>' + esc(d ? d.nome : '?') + '</td></tr>'; }).join('') + '</tbody></table>' + (f.rttConexao ? '<p class="suave">O handshake mediu um RTT de ' + U.fmtTempo(f.rttConexao) + ': é a primeira estimativa do TCP para o tempo de ida e volta.</p>' : '');
          var pr = Object.keys(med.portas).sort(function (a, b) { return med.portas[b].filaMax - med.portas[a].filaMax; })[0];
          if (pr && med.portas[pr].serie.length > 1 && med.portas[pr].filaMax > 1) h += grafico('Fila em ' + nomePorta(pr) + ' (pacotes)', amostrar(med.portas[pr].serie, 80), 's', 'pac', function (v) { return Math.round(v) + ' pac'; });
          h += '</div>';
        }
        h += '<p><button type="button" id="med-csv">Baixar medições (CSV para planilha)</button> <button type="button" id="med-ev">Baixar lista de eventos (CSV)</button></p>';
      }
      var foco = document.activeElement && corpoMed.contains(document.activeElement) ? document.activeElement.id : null, pos = foco && document.activeElement.selectionStart;
      corpoMed.innerHTML = h; ligar();
      if (foco) { var el = corpoMed.querySelector('#' + foco); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (x) { /* ok */ } } }
    }
    function ligar() {
      corpoMed.querySelectorAll('[data-prev]').forEach(function (inp) { inp.addEventListener('change', function () {
        var v = inp.value === '' ? null : +inp.value; var e = modelo.envio(inp.getAttribute('data-prev')); if (e) modelo.alterarEnvio(e.id, { previsao: v }); aviso('Previsão guardada'); }); });
      var g = corpoMed.querySelector('#med-gr'); if (g) g.addEventListener('change', function () { graficoDe = g.value; desenharPainel(); corpoMed.querySelector('#med-gr').focus(); });
      var ev = corpoMed.querySelector('#med-ev'); if (ev) ev.addEventListener('click', function () {
        var sim = BC.motor.criar(modelo.projeto, { limiteRegistro: 200000 }); sim.rodarAteFim((modelo.projeto.simulacao && modelo.projeto.simulacao.fim) || 600);
        var blob = new Blob(['\ufeff' + BC.motor.csvEventos(sim.registro)], { type: 'text/csv' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'eventos.csv'; document.body.appendChild(a); a.click(); a.remove(); aviso('Arquivo eventos.csv gerado' + (sim.registro.length >= 200000 ? ' (cortado em 200 mil eventos)' : ''));
      });
      var c = corpoMed.querySelector('#med-csv'); if (c) c.addEventListener('click', function () {
        var blob = new Blob(['\ufeff' + BC.motor.csv(ultimo.med)], { type: 'text/csv' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'medicoes.csv'; document.body.appendChild(a); a.click(); a.remove(); aviso('Arquivo medicoes.csv baixado'); });
    }
    var ultimoDesenho = 0;
    function atualizar(s) {
      ultimo = s;
      if (!secao.open) return;
      var agora = Date.now(), parado = s && (s.terminou);
      if (agora - ultimoDesenho < 700 && !parado) return;
      if (document.activeElement && document.activeElement.matches && document.activeElement.matches('[data-prev]') && !parado) return;
      ultimoDesenho = agora; desenharPainel();
    }
    secao.addEventListener('toggle', function () { if (secao.open) desenharPainel(); });
    modelo.aoMudar(function (que) { if (secao.open && !ultimo) desenharPainel(); });
    function modoMudou() { if (secao.open) desenharPainel(); }

    /* ---------- Abrir o pacote ---------- */
    function mac(id) { var d = modelo.dispositivo(id); return d && d.config ? d.config.mac : '?'; }
    function abrirPacote(v) {
      aberto = v.id; var envios = modelo.projeto.envios, i = envios.map(function (e) { return e.id; }).indexOf(v.fluxo), st = P.estiloFluxo(Math.max(i, 0));
      var ack = v.tipo === 'ack', tcp = v.proto === 'tcp', bits = v.tamanho * 8, e = envios[i];
      var camadas = [];
      camadas.push(['5. Aplicação', v.tipo === 'ttl-exc' ? 'ICMP "tempo excedido": o roteador avisa que o TTL do salto ' + v.trace + ' chegou a zero.' : v.trace && v.tipo === 'ping' ? 'Sonda do traceroute (salto ' + v.trace + '): ping com TTL ' + v.trace + '.' : v.tipo === 'ping' ? 'Pergunta "você está aí?" (ping).' : v.tipo === 'pong' ? 'Resposta do ping.' : ack ? 'Sem dados do usuário: é só uma confirmação.' : 'Dados do usuário: ' + U.fmtTamanho(v.carga || v.tamanho, BC.emBits) + (e ? ' do envio ' + (i + 1) + ' (' + e.tipo + ')' : '') + '.']);
      camadas.push(['4. Transporte', tcp ? (v.flag ? ({ syn: 'TCP SYN: "quero abrir uma conexão" (1ª via do handshake).', synack: 'TCP SYN-ACK: "aceito, vamos conversar" (2ª via).', ackhs: 'TCP ACK: "combinado" (3ª via). A conexão está aberta.', fin: 'TCP FIN: "terminei de enviar" (início do encerramento).', finack: 'TCP ACK do FIN: "recebi seu fim".', fin2: 'TCP FIN do receptor: "eu também terminei".', ackfim: 'TCP ACK final: a conexão fecha.' }[v.flag] || 'TCP, controle.') : ack ? 'TCP, confirmação (ACK) até o segmento ' + (v.seq - 1) + (v.jan !== undefined && v.jan < 1e6 ? '. Janela anunciada: ' + v.jan + ' segmento(s).' : '.') : 'TCP, segmento nº ' + v.seq + (v.retrans ? ' (reenviado)' : '') + '. Cabeçalho de 40 bytes (TCP + IP).') : (v.tipo === 'ping' || v.tipo === 'pong' ? 'ICMP (eco), sem portas.' : 'UDP, datagrama nº ' + v.seq + '. Sem confirmação.')]);
      var bc = v.l2dst === 'ff:ff:ff:ff:ff:ff';
      if (v.tipo === 'arp') { camadas.length = 0; camadas.push([v.v6 ? '3. Rede (NDP, parte do ICMPv6)' : '3. Rede (ARP)', v.arpOp === 'pedido' ? 'Pergunta: "quem tem o IP ' + v.ipDst + '? Responda para ' + v.ipSrc + '."' : 'Resposta: "o IP ' + v.ipSrc + ' está no MAC ' + v.l2src + '."']); }
      else if (v.tipo === 'pppoe') { camadas.length = 0; camadas.push(['2. Enlace (PPPoE)', { discover: 'PADI: "tem algum provedor aí? Quero abrir uma conexão."', offer: 'PADO: "estou aqui, posso atender."', request: 'PADR: "quero a sessão com você."', ack: 'PADS: "sessão aberta. Seu IP é ' + v.oferta + '."' }[v.dhcpOp]]); }
      else if (v.tipo === 'dhcp') { camadas.length = 0; camadas.push(['5. Aplicação (DHCP)', { discover: 'Pergunta: "tem algum servidor DHCP? Preciso de um endereço."', offer: 'Oferta: "pode usar o IP ' + v.oferta + '."', request: 'Pedido: "quero o IP ' + v.pedido + '."', ack: 'Confirmação: "o IP ' + v.oferta + ' é seu."' }[v.dhcpOp]]); camadas.push(['4. Transporte', 'UDP, porta ' + v.portaSrc + ' → porta ' + v.portaDst + '.']); camadas.push(['3. Rede', 'IP de origem ' + v.ipSrc + ' → IP de destino ' + v.ipDst + '.']); }
      else if (v.encap) camadas.push(['3. Rede (túnel VPN)', 'Pacote EXTERNO: ' + v.ipSrc + ' → ' + v.ipDst + ' (roteador a roteador, pela Internet). Dentro, cifrado, vai o pacote original ' + v.interno.ipSrc + ' → ' + v.interno.ipDst + ', que quem está no meio do caminho não consegue ler. +73 bytes de cabeçalho do túnel.']);
      else camadas.push(['3. Rede', v.ipSrc ? 'IP de origem ' + v.ipSrc + ' → IP de destino ' + v.ipDst + ' (de ' + nome(v.origem) + ' para ' + nome(v.destino) + ')' + (v.portaSrc ? ', portas ' + v.portaSrc + ' → ' + v.portaDst : '') + (v.natTraduzido ? ' — endereço traduzido pelo NAT' : '') + '. TTL ' + (v.ttl !== undefined ? v.ttl : '—') + ' (cai 1 a cada roteador).' : 'De ' + nome(v.origem) + ' para ' + nome(v.destino) + '. TTL ' + (v.ttl !== undefined ? v.ttl : '—') + ' (cai 1 a cada roteador). Sem endereços IP configurados.']);
      camadas.push(['2. Enlace', (v.vlan != null ? 'ETIQUETA 802.1Q: VLAN ' + v.vlan + ' (+4 bytes no quadro, só nos cabos tronco). ' : '') + 'MAC de origem ' + (v.l2src || mac(v.origem)) + ' → MAC de destino ' + (bc ? 'ff:ff:ff:ff:ff:ff (broadcast: todos da rede recebem)' : (v.l2dst || mac(v.destino))) + '. Este quadro tem ' + U.fmtTamanho(v.tamanho, BC.emBits) + '.']);
      camadas.push(['1. Física', 'Neste trecho: ' + nomePorta(v.de) + ' → ' + nomePorta(v.para) + '. ' + (BC.emBits ? bits + ' bits' : v.tamanho + ' bytes (' + bits + ' bits)') + ' levam ' + U.fmtTempo(v.txDur) + ' para sair e ' + U.fmtTempo(v.prop) + ' para atravessar o cabo.']);
      lateral.innerHTML = '<h2>Pacote ' + v.id + '</h2><p><strong>' + (v.tipo === 'pppoe' ? 'PPPoE (' + v.dhcpOp + ')' : v.tipo === 'dhcp' ? 'DHCP (' + v.dhcpOp + ')' : v.tipo === 'arp' ? (v.v6 ? 'NDP' : 'ARP') + ' (' + (v.arpOp === 'pedido' ? 'pergunta' : 'resposta') + ') a pedido do envio ' + (i + 1) : 'Envio ' + (i + 1)) + '</strong> (' + st.forma + ', ' + st.padrao + ')' + (v.retrans ? ' — reenviado' : '') + '. Camadas de cima para baixo, como o pacote é montado:</p><ol class="camadas envelope">' +
        camadas.map(function (c) { return '<li><strong>' + esc(c[0]) + '</strong><br>' + esc(c[1]) + '</li>'; }).join('') + '</ol><p><button type="button" id="pk-fechar">Fechar pacote</button></p>';
      lateral.querySelector('#pk-fechar').addEventListener('click', function () { aberto = null; if (ctx.fechar) ctx.fechar(); });
      if (BC.paineis && BC.paineis.reabrirSeFechadoPeloCabo) BC.paineis.reabrirSeFechadoPeloCabo();
      aviso('Pacote ' + v.id + ' aberto: o painel mostra as camadas.');
    }
    return { atualizar: atualizar, abrirPacote: abrirPacote, pacoteAberto: function () { return aberto; }, fecharPacote: function () { aberto = null; },
      gargaloCabo: function () { var o = ultimo && observado(ultimo.med); return o ? o.cabo.id : null; }, modoMudou: modoMudou, teorico: teorico, zerar: function () { ultimo = null; if (secao.open) desenharPainel(); } };
  }
  BC.analise = { criar: criar };
})();
