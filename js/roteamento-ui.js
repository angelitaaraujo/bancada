/* Janela "Roteamento passo a passo": Dijkstra, vetor de distância e OSPF sobre a rede do aluno ou grafos de exemplo. */
(function () {
  'use strict';
  var BC = window.BC;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  BC.roteamentoUI = {
    criar: function (ctx) {
      var modelo = ctx.modelo, btn = ctx.botao, R = BC.roteamento;
      var jan = document.createElement('section'); jan.id = 'rot-jan'; jan.className = 'acess'; jan.hidden = true; jan.setAttribute('role', 'region'); jan.setAttribute('aria-labelledby', 'rot-t');
      document.body.appendChild(jan);
      var est = { grafo: 'minha', algo: 'dijkstra', origem: null, horizonte: 'nenhum', falha: '', passo: 0, g: null, res: null };
      function grafo() { return est.grafo === 'livro' ? R.exemplo() : est.grafo === 'linha' ? R.linha() : R.deProjeto(modelo.projeto); }
      function calcular() {
        var g = est.g = grafo(), caidas = est.falha && g.arestas.some(function (e) { return e.id === est.falha; }) ? [est.falha] : [];
        if (!est.falha || !caidas.length) est.falha = '';
        if (!g.nos.length) { est.res = { passos: [] }; return; }
        if (!est.origem || !g.nos.some(function (n) { return n.id === est.origem; })) est.origem = g.nos[0].id;
        if (est.algo === 'dijkstra') est.res = R.dijkstra(g, est.origem, caidas);
        else if (est.algo === 'vetor') { var r = R.vetor(g, { falha: est.falha || null, horizonte: est.horizonte === 'horizonte', envenenamento: est.horizonte === 'veneno' }); est.res = { passos: r.rodadas, extra: r }; }
        else est.res = R.ospf(g, caidas);
        if (est.passo >= est.res.passos.length) est.passo = est.res.passos.length - 1; if (est.passo < 0) est.passo = 0;
      }
      function svg(g, passo) {
        var W = 420, H = 260, cx = W / 2, cy = H / 2, rx = 150, ry = 95, pos = {}, N = passo && passo.N || [], esc_ = passo && passo.escolhido;
        g.nos.forEach(function (n, i) { var a = -Math.PI / 2 + i * 2 * Math.PI / g.nos.length; pos[n.id] = { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) }; });
        var h = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafo da rede: roteadores como círculos e enlaces com seus custos" width="100%" style="max-width:520px">';
        g.arestas.forEach(function (e) {
          var a = pos[e.a], b = pos[e.b], cai = est.falha === e.id;
          h += '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="currentColor" stroke-width="' + (cai ? 2 : 3) + '"' + (cai ? ' stroke-dasharray="6 5" opacity=".5"' : '') + '/>' +
            '<rect x="' + ((a.x + b.x) / 2 - 14) + '" y="' + ((a.y + b.y) / 2 - 9) + '" width="28" height="18" rx="4" fill="var(--painel)" stroke="currentColor"/><text x="' + ((a.x + b.x) / 2) + '" y="' + ((a.y + b.y) / 2 + 4) + '" text-anchor="middle" font-size="11" fill="currentColor">' + (cai ? '✕' : e.custo) + '</text>';
        });
        g.nos.forEach(function (n) {
          var p = pos[n.id], dentro = N.indexOf(n.id) >= 0, sel = esc_ === n.id, ori = est.algo === 'dijkstra' && n.id === est.origem;
          h += '<g><circle cx="' + p.x + '" cy="' + p.y + '" r="19" fill="' + (dentro ? 'var(--acento)' : 'var(--painel)') + '" stroke="' + (sel ? 'var(--destaque)' : 'currentColor') + '" stroke-width="' + (sel ? 5 : 2.5) + '"' + (ori ? ' stroke-dasharray="3 2"' : '') + '/><text x="' + p.x + '" y="' + (p.y + 4) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + (dentro ? '#fff' : 'currentColor') + '">' + esc(String(n.nome).slice(0, 4)) + '</text></g>';
        });
        return h + '</svg>';
      }
      function tabelaDijkstra(p) {
        var g = est.g; return '<table class="med"><caption>Custo D(v) e anterior p(v) neste passo</caption><thead><tr><th scope="col">Nó</th><th scope="col">Em N\'?</th><th scope="col">D(v)</th><th scope="col">p(v)</th></tr></thead><tbody>' +
          g.nos.map(function (n) { return '<tr><td>' + esc(n.nome) + '</td><td>' + (p.N.indexOf(n.id) >= 0 ? '✓' : '—') + '</td><td>' + esc(p.D[n.id]) + '</td><td>' + (p.P[n.id] ? esc(est.g.nos.filter(function (x) { return x.id === p.P[n.id]; })[0].nome) : '—') + '</td></tr>'; }).join('') + '</tbody></table>';
      }
      function tabelaFinal(tab, origem) {
        var g = est.g; return '<table class="med"><caption>Tabela de rotas de ' + esc(g.nos.filter(function (n) { return n.id === origem; })[0].nome) + '</caption><thead><tr><th scope="col">Destino</th><th scope="col">Custo</th><th scope="col">Primeiro salto</th></tr></thead><tbody>' +
          g.nos.filter(function (n) { return n.id !== origem; }).map(function (n) { var t = tab[n.id]; return '<tr><td>' + esc(n.nome) + '</td><td>' + (t.custo === Infinity ? '∞' : t.custo) + '</td><td>' + (t.via ? esc(g.nos.filter(function (x) { return x.id === t.via; })[0].nome) : '—') + '</td></tr>'; }).join('') + '</tbody></table>';
      }
      function corpoPasso(p) {
        var g = est.g, h = '';
        if (est.algo === 'dijkstra') { h += tabelaDijkstra(p); if (p.titulo === 'Fim') h += tabelaFinal(est.res.tabela, est.origem); }
        else if (est.algo === 'vetor') {
          h += '<div class="rot-tabs">' + g.nos.map(function (n) { var t = p.tabelas[n.id]; return '<table class="med"><caption>' + esc(n.nome) + '</caption><thead><tr><th scope="col">Dest.</th><th scope="col">Custo</th><th scope="col">Via</th></tr></thead><tbody>' +
            g.nos.filter(function (m) { return m.id !== n.id; }).map(function (m) { var x = t[m.id]; return '<tr><td>' + esc(m.nome) + '</td><td>' + esc(x.custo) + '</td><td>' + (x.via ? esc(g.nos.filter(function (y) { return y.id === x.via; })[0].nome) : '—') + '</td></tr>'; }).join('') + '</tbody></table>'; }).join('') + '</div>';
        } else {
          if (p.bd) h += '<table class="med"><caption>Banco de dados de estado de enlace (LSAs conhecidos)</caption><thead><tr><th scope="col">Roteador</th><th scope="col">LSAs que conhece</th></tr></thead><tbody>' + g.nos.map(function (n) { return '<tr><td>' + esc(n.nome) + '</td><td>' + esc(p.bd[n.id].join(', ')) + '</td></tr>'; }).join('') + '</tbody></table>';
          if (p.tabela) h += g.nos.map(function (n) { return tabelaFinal(p.tabela[n.id], n.id); }).join('');
        }
        return h;
      }
      function desenhar(foco) {
        var g = est.g, passos = est.res.passos, p = passos[est.passo];
        var h = '<h2 id="rot-t">Roteamento passo a passo</h2><p class="suave">Veja como os roteadores descobrem os melhores caminhos. O custo de cada enlace vem da velocidade (10 Gb/s ÷ velocidade); no exemplo do livro os custos são números pequenos.</p><div class="rot-ctl">' +
          '<label for="rot-g">Rede</label><select id="rot-g">' + [['minha', 'Minha rede (roteadores do projeto)'], ['livro', 'Exemplo do livro (u a z)'], ['linha', 'Três roteadores em linha (A–B–C)']].map(function (o) { return '<option value="' + o[0] + '"' + (est.grafo === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
          '<label for="rot-a">Algoritmo</label><select id="rot-a">' + [['dijkstra', 'Dijkstra (estado de enlace)'], ['vetor', 'Vetor de distância (Bellman-Ford)'], ['ospf', 'OSPF simplificado']].map(function (o) { return '<option value="' + o[0] + '"' + (est.algo === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
        if (est.algo === 'dijkstra') h += '<label for="rot-o">Origem</label><select id="rot-o">' + g.nos.map(function (n) { return '<option value="' + n.id + '"' + (est.origem === n.id ? ' selected' : '') + '>' + esc(n.nome) + '</option>'; }).join('') + '</select>';
        if (est.algo === 'vetor') h += '<label for="rot-h">Proteção</label><select id="rot-h">' + [['nenhum', 'Sem proteção'], ['horizonte', 'Horizonte dividido'], ['veneno', 'Envenenamento reverso']].map(function (o) { return '<option value="' + o[0] + '"' + (est.horizonte === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
        if (est.algo !== 'dijkstra' || true) h += '<label for="rot-f">Derrubar um enlace</label><select id="rot-f"><option value="">Nenhum</option>' + g.arestas.map(function (e) { var a = g.nos.filter(function (n) { return n.id === e.a; })[0].nome, b = g.nos.filter(function (n) { return n.id === e.b; })[0].nome; return '<option value="' + e.id + '"' + (est.falha === e.id ? ' selected' : '') + '>' + esc(a) + '–' + esc(b) + ' (custo ' + e.custo + ')</option>'; }).join('') + '</select>';
        h += '</div>';
        if (!g.nos.length || !p) { jan.innerHTML = h + '<p class="alerta">Não há roteadores nesta rede. Coloque roteadores e ligue-os (ou escolha um exemplo) para estudar o roteamento.</p><div class="linha"><button type="button" id="rot-fechar">Fechar</button></div>'; ligar(); return; }
        h += '<div class="linha"><button type="button" id="rot-ini">⏮ Recomeçar</button><button type="button" id="rot-ant"' + (est.passo === 0 ? ' disabled' : '') + '>◀ Anterior</button><button type="button" id="rot-prox"' + (est.passo >= passos.length - 1 ? ' disabled' : '') + '>Próximo ▶</button><button type="button" id="rot-fim">⏭ Ir ao fim</button><span class="suave">Passo ' + (est.passo + 1) + ' de ' + passos.length + '</span></div>';
        h += '<h3 id="rot-pt">' + esc(p.titulo) + '</h3><p id="rot-tx" role="status" aria-live="polite">' + esc(p.texto) + '</p><div class="rot-corpo">' + svg(g, p) + corpoPasso(p) + '</div>';
        h += '<div class="linha"><button type="button" id="rot-fechar">Fechar</button></div>';
        jan.innerHTML = h; ligar(); if (foco) { var e = jan.querySelector(foco); if (e && !e.disabled) e.focus(); }
      }
      function ligar() {
        function on(id, f) { var e = jan.querySelector(id); if (e) e.addEventListener('click', f); }
        function ch(id, f) { var e = jan.querySelector(id); if (e) e.addEventListener('change', function () { f(e.value); calcular(); desenhar('#' + e.id); }); }
        ch('#rot-g', function (v) { est.grafo = v; est.passo = 0; est.origem = null; est.falha = ''; }); ch('#rot-a', function (v) { est.algo = v; est.passo = 0; }); ch('#rot-o', function (v) { est.origem = v; est.passo = 0; });
        ch('#rot-h', function (v) { est.horizonte = v; est.passo = 0; }); ch('#rot-f', function (v) { est.falha = v; est.passo = 0; });
        on('#rot-ini', function () { est.passo = 0; desenhar('#rot-prox'); }); on('#rot-ant', function () { est.passo--; desenhar('#rot-ant'); });
        on('#rot-prox', function () { est.passo++; desenhar('#rot-prox'); }); on('#rot-fim', function () { est.passo = est.res.passos.length - 1; desenhar('#rot-ant'); });
        on('#rot-fechar', function () { abrir(false); });
      }
      function abrir(sim) {
        jan.hidden = !sim; btn.setAttribute('aria-expanded', sim);
        if (sim) { calcular(); desenhar('#rot-prox'); if (!jan.querySelector('#rot-prox')) { var s = jan.querySelector('select'); if (s) s.focus(); } } else btn.focus();
      }
      btn.addEventListener('click', function () { abrir(jan.hidden); });
      jan.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); abrir(false); } });
      return { abrir: abrir };
    }
  };
})();
