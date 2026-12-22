/* Janela "BGP passo a passo": sistemas autônomos, UPDATEs, AS-PATH e queda de enlace. */
(function () {
  'use strict';
  var BC = window.BC;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  BC.bgpUI = {
    criar: function (ctx) {
      var modelo = ctx.modelo, btn = ctx.botao, B = BC.bgp;
      var jan = document.createElement('section'); jan.id = 'bgp-jan'; jan.className = 'acess'; jan.hidden = true; jan.setAttribute('role', 'region'); jan.setAttribute('aria-labelledby', 'bgp-t');
      document.body.appendChild(jan);
      var est = { fonte: 'minha', falha: '', passo: 0, alvo: '', origem: '', ent: null, res: null };
      function doProjeto() {
        var p = modelo.projeto, C = BC.catalogo, rs = [], por = {};
        p.dispositivos.forEach(function (d) { var t = C.dispositivo(d.tipo); if (t && t.comportamento === 'roteador' && d.config.bgp && +d.config.bgp.as > 0) { por[d.id] = d; rs.push({ id: d.id, nome: d.nome + ' (AS' + d.config.bgp.as + ')', as: +d.config.bgp.as, redes: (d.config.bgp.redes || []).filter(function (x) { return x && BC.ip.valido(x.rede); }), viz: d.config.bgp.vizinhos || {} }); } });
        var ss = {}; BC.enderecos.segmentos(p).forEach(function (s) { var l = s.filter(function (e) { return por[e.dev]; }); for (var i = 0; i < l.length; i++) for (var j = i + 1; j < l.length; j++) { if (por[l[i].dev].config.bgp.as === por[l[j].dev].config.bgp.as) continue; var a = l[i].dev, b = l[j].dev, id = a < b ? a + '|' + b : b + '|' + a; ss[id] = { id: id, a: a < b ? a : b, b: a < b ? b : a }; } });
        return { titulo: 'Minha rede', roteadores: rs, sessoes: Object.keys(ss).map(function (k) { return ss[k]; }) };
      }
      function calcular() {
        est.ent = est.fonte === 'exemplo' ? B.exemplo() : doProjeto();
        if (est.falha && !est.ent.sessoes.some(function (s) { return s.id === est.falha; })) est.falha = '';
        if (!est.ent.roteadores.length) { est.res = null; return; }
        est.res = B.convergir({ roteadores: est.ent.roteadores, sessoes: est.ent.sessoes, caidas: est.falha ? [est.falha] : [] });
        if (est.passo >= est.res.rodadas.length) est.passo = est.res.rodadas.length - 1; if (est.passo < 0) est.passo = 0;
        var prefs = {}; est.ent.roteadores.forEach(function (r) { (r.redes || []).forEach(function (n) { prefs[n.rede + '/' + n.prefixo] = 1; }); });
        est.prefixos = Object.keys(prefs); if (!est.alvo || !prefs[est.alvo]) est.alvo = est.prefixos[0] || '';
        if (!est.origem || !est.ent.roteadores.some(function (r) { return r.id === est.origem; })) est.origem = est.ent.roteadores[0].id;
      }
      function caminho() { /* sequência de roteadores do caminho escolhido no fim da convergência */
        var rib = est.res.rib, cur = est.origem, seq = [cur], guard = 0;
        while (guard++ < 20) { var x = rib[cur] && rib[cur][est.alvo]; if (!x || x.tipo === 'local') break; var prox = x.tipo === 'ebgp' ? x.de : x.borda; if (!prox || prox === cur) break; if (x.tipo === 'ibgp') { seq.push(prox); cur = prox; continue; } seq.push(prox); cur = prox; }
        var x0 = rib[est.origem] && rib[est.origem][est.alvo]; return x0 ? seq : [];
      }
      function svg(foco) {
        var rs = est.ent.roteadores, W = 460, H = 270, pos = {}, cam = caminho(), emCam = {}; for (var i = 0; i + 1 < cam.length; i++) emCam[cam[i] < cam[i + 1] ? cam[i] + '|' + cam[i + 1] : cam[i + 1] + '|' + cam[i]] = 1;
        var ases = []; rs.forEach(function (r) { if (ases.indexOf(r.as) < 0) ases.push(r.as); });
        rs.forEach(function (r, k) { var ai = ases.indexOf(r.as), a = -Math.PI / 2 + ai * 2 * Math.PI / ases.length, mesmos = rs.filter(function (z) { return z.as === r.as; }), ii = mesmos.indexOf(r); pos[r.id] = { x: W / 2 + 155 * Math.cos(a) + ii * 28, y: H / 2 + 95 * Math.sin(a) + ii * 20 }; });
        var h = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Mapa dos sistemas autônomos: roteadores com seu número de AS e as sessões eBGP entre eles" width="100%" style="max-width:540px">';
        est.ent.sessoes.forEach(function (s) { var a = pos[s.a], b = pos[s.b]; if (!a || !b) return; var cai = est.falha === s.id, cm = emCam[s.id]; h += '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="' + (cm ? 'var(--destaque)' : 'currentColor') + '" stroke-width="' + (cm ? 6 : 3) + '"' + (cai ? ' stroke-dasharray="6 5" opacity=".5"' : '') + '/>' + (cai ? '<text x="' + ((a.x + b.x) / 2) + '" y="' + ((a.y + b.y) / 2) + '" text-anchor="middle" font-size="16" fill="currentColor">✕</text>' : ''); });
        rs.forEach(function (r) { var p = pos[r.id]; h += '<circle cx="' + p.x + '" cy="' + p.y + '" r="22" fill="var(--painel)" stroke="currentColor" stroke-width="2.5"/><text x="' + p.x + '" y="' + (p.y - 2) + '" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">AS' + r.as + '</text><text x="' + p.x + '" y="' + (p.y + 10) + '" text-anchor="middle" font-size="8" fill="currentColor">' + esc(String(r.nome).split(' ')[0].slice(0, 8)) + '</text>'; });
        return h + '</svg>';
      }
      function desenhar(foco) {
        var h = '<h2 id="bgp-t">BGP passo a passo</h2><p class="suave">O BGP é o protocolo que liga os sistemas autônomos (AS) da Internet. Cada roteador de borda anuncia prefixos aos vizinhos; o anúncio carrega o AS-PATH, a lista de AS por onde passou. Por padrão, o menor AS-PATH vence. No painel do roteador, preencha o número do AS e as redes que ele anuncia.</p>' +
          '<div class="rot-ctl"><label for="bgp-f">Rede</label><select id="bgp-f"><option value="minha"' + (est.fonte === 'minha' ? ' selected' : '') + '>Minha rede (roteadores com AS)</option><option value="exemplo"' + (est.fonte === 'exemplo' ? ' selected' : '') + '>Exemplo: 5 sistemas autônomos</option></select>';
        if (!est.res) { jan.innerHTML = h + '</div><p class="alerta">Nenhum roteador do projeto tem AS configurado. Abra um roteador, informe o número do AS na seção BGP, ou escolha o exemplo.</p><div class="linha"><button type="button" id="bgp-fechar">Fechar</button></div>'; ligar(); return; }
        var nm = function (id) { return est.ent.roteadores.filter(function (r) { return r.id === id; })[0].nome; };
        h += '<label for="bgp-x">Derrubar sessão</label><select id="bgp-x"><option value="">Nenhuma</option>' + est.ent.sessoes.map(function (s) { return '<option value="' + esc(s.id) + '"' + (est.falha === s.id ? ' selected' : '') + '>' + esc(nm(s.a)) + ' – ' + esc(nm(s.b)) + '</option>'; }).join('') + '</select>';
        h += '<label for="bgp-o">Caminho de</label><select id="bgp-o">' + est.ent.roteadores.map(function (r) { return '<option value="' + esc(r.id) + '"' + (est.origem === r.id ? ' selected' : '') + '>' + esc(r.nome) + '</option>'; }).join('') + '</select>';
        h += '<label for="bgp-p">até o prefixo</label><select id="bgp-p">' + est.prefixos.map(function (k) { return '<option' + (est.alvo === k ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select></div>';
        var rd = est.res.rodadas, p = rd[est.passo], fim = est.passo === rd.length - 1;
        h += '<div class="linha"><button type="button" id="bgp-ini">⏮ Recomeçar</button><button type="button" id="bgp-ant"' + (est.passo === 0 ? ' disabled' : '') + '>◀ Anterior</button><button type="button" id="bgp-prox"' + (fim ? ' disabled' : '') + '>Próximo ▶</button><button type="button" id="bgp-fim">⏭ Ir ao fim</button><span class="suave">Passo ' + (est.passo + 1) + ' de ' + rd.length + '</span></div>';
        h += '<h3>' + esc(p.titulo) + '</h3><p id="bgp-tx" role="status" aria-live="polite">' + esc(p.texto) + '</p>';
        if (fim) { var cam = caminho(); h += '<p><strong>Caminho escolhido de ' + esc(nm(est.origem)) + ' até ' + esc(est.alvo) + ':</strong> ' + (cam.length ? cam.map(function (c) { return esc(nm(c)); }).join(' → ') : 'não há rota (sem caminho)') + '.</p>'; }
        h += '<div class="rot-corpo">' + svg() + '<div>' + (p.updates.length ? '<table class="med"><caption>Mensagens UPDATE desta rodada</caption><tbody>' + p.updates.map(function (u) { return '<tr><td>' + esc(u) + '</td></tr>'; }).join('') + '</tbody></table>' : '') + '</div></div>';
        h += '<div class="rot-tabs">' + est.ent.roteadores.map(function (r) { var t = p.tabelas[r.id]; return '<table class="med"><caption>Tabela BGP de ' + esc(r.nome) + '</caption><thead><tr><th scope="col">Prefixo</th><th scope="col">AS-PATH</th><th scope="col">Pref. local</th><th scope="col">MED</th><th scope="col">Aprendido de</th><th scope="col">Tipo</th></tr></thead><tbody>' + (t.length ? t.map(function (x) { return '<tr><td>' + esc(x.prefixo) + '</td><td>' + esc(x.aspath) + '</td><td>' + x.lp + '</td><td>' + x.med + '</td><td>' + esc(x.de) + '</td><td>' + x.tipo + '</td></tr>'; }).join('') : '<tr><td colspan="6">vazia</td></tr>') + '</tbody></table>'; }).join('') + '</div>';
        jan.innerHTML = h + '<div class="linha"><button type="button" id="bgp-fechar">Fechar</button></div>'; ligar(); if (foco) { var e = jan.querySelector(foco); if (e && !e.disabled) e.focus(); }
      }
      function ligar() {
        function on(id, f) { var e = jan.querySelector(id); if (e) e.addEventListener('click', f); }
        function ch(id, f) { var e = jan.querySelector(id); if (e) e.addEventListener('change', function () { f(e.value); calcular(); desenhar('#' + e.id); }); }
        ch('#bgp-f', function (v) { est.fonte = v; est.passo = 0; est.falha = ''; }); ch('#bgp-x', function (v) { est.falha = v; est.passo = est.res ? est.res.rodadas.length : 0; }); ch('#bgp-o', function (v) { est.origem = v; }); ch('#bgp-p', function (v) { est.alvo = v; });
        on('#bgp-ini', function () { est.passo = 0; desenhar('#bgp-prox'); }); on('#bgp-ant', function () { est.passo--; desenhar('#bgp-ant'); }); on('#bgp-prox', function () { est.passo++; desenhar('#bgp-prox'); }); on('#bgp-fim', function () { est.passo = est.res.rodadas.length - 1; desenhar('#bgp-ant'); });
        on('#bgp-fechar', function () { abrir(false); });
      }
      function abrir(sim) { jan.hidden = !sim; btn.setAttribute('aria-expanded', sim); if (sim) { calcular(); desenhar('#bgp-prox'); } else btn.focus(); }
      btn.addEventListener('click', function () { abrir(jan.hidden); });
      jan.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); abrir(false); } });
      return { abrir: abrir };
    }
  };
})();
