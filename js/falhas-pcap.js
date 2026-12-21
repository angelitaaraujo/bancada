/* Janela "Falhas e captura" (vista Tempo): derruba cabos e equipamentos e exporta a captura em .pcap. */
(function () {
  'use strict';
  var BC = window.BC;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  BC.falhasPcap = {
    criar: function (ctx) {
      var modelo = ctx.modelo, btn = ctx.botao;
      var jan = document.createElement('section'); jan.id = 'fp-jan'; jan.className = 'acess'; jan.hidden = true; jan.setAttribute('role', 'region'); jan.setAttribute('aria-labelledby', 'fp-t');
      document.body.appendChild(jan);
      function agora() { var s = ctx.tempo._sim && ctx.tempo._sim(); return s ? s.agora : 0; }
      function itens() {
        var p = modelo.projeto, l = [];
        p.cabos.forEach(function (c) { var a = modelo.dispositivo(c.a[0]), b = modelo.dispositivo(c.b[0]); l.push({ v: 'cabo:' + c.id, nome: 'Cabo ' + a.nome + ' ⇄ ' + b.nome }); });
        p.dispositivos.forEach(function (d) { l.push({ v: 'dispositivo:' + d.id, nome: 'Equipamento ' + d.nome }); });
        return l;
      }
      function nomeItem(f) { var it = itens().filter(function (x) { return x.v === f.alvo + ':' + f.id; })[0]; return it ? it.nome : f.alvo + ' ' + f.id; }
      function fmt(t) { return BC.util.fmtTempo(t); }
      function desenhar(msg) {
        var fs = modelo.projeto.falhas || [], t = agora(), its = itens();
        var h = '<h2 id="fp-t">Falhas e captura</h2><h3>Derrubar e religar</h3><p class="suave">Derrube um cabo ou um equipamento em um instante. O TCP reenvia o que se perdeu quando tudo volta. A animação recomeça com a falha incluída.</p>';
        h += '<label for="fp-item">O que cai</label><select id="fp-item">' + its.map(function (i) { return '<option value="' + esc(i.v) + '">' + esc(i.nome) + '</option>'; }).join('') + '</select>';
        h += '<label for="fp-cai">Cai em (segundos)</label><input type="number" id="fp-cai" min="0" step="any" value="' + +t.toPrecision(6) + '">';
        h += '<label for="fp-volta">Volta em (segundos, vazio = não volta)</label><input type="number" id="fp-volta" min="0" step="any">';
        h += '<div class="linha"><button type="button" id="fp-add">Adicionar falha</button></div>';
        h += '<ul id="fp-lista">' + (fs.length ? fs.map(function (f, i) { return '<li>' + esc(nomeItem(f)) + ': ' + (f.estado === 'cai' ? 'cai' : 'volta') + ' em ' + esc(fmt(f.t)) + ' <button type="button" data-rm="' + i + '" aria-label="Remover esta falha">Remover</button></li>'; }).join('') : '<li class="suave">Nenhuma falha programada.</li>') + '</ul>';
        h += '<h3>Capturar em arquivo .pcap</h3><p class="suave">O arquivo abre no Wireshark. Escolha de onde capturar: a rede toda ou só o que entra e sai de um equipamento.</p>';
        h += '<label for="fp-ponto">Onde capturar</label><select id="fp-ponto"><option value="">A rede toda</option>' + modelo.projeto.dispositivos.map(function (d) { return '<option value="' + esc(d.id) + '">' + esc(d.nome) + '</option>'; }).join('') + '</select>';
        h += '<div class="linha"><button type="button" id="fp-pcap">Baixar .pcap</button><button type="button" id="fp-fechar">Fechar</button></div><p id="fp-msg" role="status">' + esc(msg || '') + '</p>';
        jan.innerHTML = h;
        jan.querySelector('#fp-add').addEventListener('click', function () {
          var v = jan.querySelector('#fp-item').value.split(':'), cai = parseFloat(jan.querySelector('#fp-cai').value), volta = jan.querySelector('#fp-volta').value;
          if (!(cai >= 0)) { desenhar('Escreva o instante em que cai, em segundos.'); return; }
          var lista = fs.slice(); lista.push({ t: cai, alvo: v[0], id: v.slice(1).join(':'), estado: 'cai' });
          if (volta !== '') { var tv = parseFloat(volta); if (!(tv > cai)) { desenhar('O instante em que volta precisa ser depois de quando cai.'); return; } lista.push({ t: tv, alvo: v[0], id: v.slice(1).join(':'), estado: 'volta' }); }
          aplicar(lista, 'Falha adicionada. A animação recomeçou.');
        });
        jan.querySelectorAll('[data-rm]').forEach(function (b) { b.addEventListener('click', function () { var l = fs.slice(), f = l[+b.dataset.rm]; l = l.filter(function (x, j) { return j !== +b.dataset.rm && !(f.estado === 'cai' && x.alvo === f.alvo && x.id === f.id && x.estado === 'volta' && x.t > f.t); }); aplicar(l, 'Falha removida.'); }); });
        jan.querySelector('#fp-pcap').addEventListener('click', baixar);
        jan.querySelector('#fp-fechar').addEventListener('click', function () { abrir(false); });
      }
      function aplicar(lista, msg) {
        var t = agora(); modelo.definirFalhas(lista); ctx.tempo.reiniciar(); if (ctx.tempo._irPara) ctx.tempo._irPara(t); desenhar(msg); jan.querySelector('#fp-msg').focus && jan.querySelector('#fp-msg').setAttribute('tabindex', '-1');
        ctx.aviso(msg);
      }
      function baixar() {
        var proj = JSON.parse(JSON.stringify(modelo.projeto)), sim = BC.motor.criar(proj, { captura: true, limiteRegistro: 1 }), fim = (proj.simulacao && proj.simulacao.fim) || 60, r = sim.avancarAte(fim, 3e6);
        var ponto = jan.querySelector('#fp-ponto').value || null, regs = BC.pcap.filtrar(sim.capturas(), ponto);
        if (!regs.length) { desenhar('Nenhum quadro para capturar neste ponto. Há envios no projeto?'); return; }
        var u8 = BC.pcap.gerar(regs), blob = new Blob([u8], { type: 'application/vnd.tcpdump.pcap' }), a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = ((proj.meta.titulo || 'bancada').replace(/[^\w-]+/g, '-').toLowerCase() || 'bancada') + (ponto ? '-' + ponto : '') + '.pcap'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        var m = regs.length + ' quadros salvos' + (sim.capturas().length >= 60000 ? ' (limite de 60000 atingido: a captura foi cortada)' : '') + (r.parou === 'orcamento' ? ' (simulação cortada por ser muito longa)' : '') + '.';
        desenhar(m); ctx.aviso(m);
      }
      function abrir(sim) { jan.hidden = !sim; btn.setAttribute('aria-expanded', sim); if (sim) { desenhar(); jan.querySelector('#fp-item').focus(); } else btn.focus(); }
      btn.addEventListener('click', function () { abrir(jan.hidden); });
      jan.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); abrir(false); } });
      return { abrir: abrir };
    }
  };
})();
