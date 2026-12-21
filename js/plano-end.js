/* Janela "Endereçamento": o aluno divide o seu bloco em sub-redes e confere. */
(function () {
  'use strict';
  var BC = window.BC;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  BC.planoEnd = {
    criar: function (ctx) {
      var modelo = ctx.modelo, btn = ctx.botao;
      var jan = document.createElement('section'); jan.id = 'end-jan'; jan.className = 'acess'; jan.hidden = true; jan.setAttribute('role', 'region'); jan.setAttribute('aria-labelledby', 'end-t');
      document.body.appendChild(jan);
      var plano = null;
      function bloco() { var p = modelo.projeto; return BC.enderecamento.bloco((p.aluno || {}).matricula, (p.atividade || {}).id); }
      function desenhar(resultado) {
        var b = bloco(), p = modelo.projeto, subs = plano.sub, h = '<h2 id="end-t">Projeto de endereçamento</h2>';
        h += '<p>Seu bloco IPv4: <strong>' + esc(b.v4) + '</strong> · seu bloco IPv6: <strong>' + esc(b.v6) + '</strong></p>';
        h += b.generico ? '<p class="suave">Você ainda não informou a matrícula (janela Entregar), então este é um bloco de exemplo. Com a matrícula, cada aluno recebe um bloco diferente, sempre o mesmo para a mesma atividade.</p>' : '<p class="suave">Este bloco é só seu: vem da sua matrícula e da atividade. Divida-o em sub-redes, uma para cada grupo de equipamentos.</p>';
        h += '<table class="tabela-end"><caption class="ac-so-leitor">Sub-redes planejadas</caption><thead><tr><th scope="col">Nome</th><th scope="col">Equipamentos</th><th scope="col">Rede IPv4 (ex.: 10.1.2.0/26)</th><th scope="col">Rede IPv6 (ex.: 2001:db8:1:1::/64)</th><th scope="col"><span class="ac-so-leitor">Remover</span></th></tr></thead><tbody>';
        subs.forEach(function (s, i) {
          var dica = s.hosts > 0 ? 'Para ' + s.hosts + ' equipamentos o menor prefixo é /' + BC.enderecamento.prefixoMinimo4(s.hosts) + ' (rede e broadcast não contam).' : 'Quantos equipamentos precisam de endereço?';
          h += '<tr><td><input type="text" data-i="' + i + '" data-c="nome" placeholder="Nome" value="' + esc(s.nome || '') + '" aria-label="Nome da sub-rede ' + (i + 1) + '" maxlength="30"></td>' +
            '<td><input type="number" min="1" data-i="' + i + '" data-c="hosts" placeholder="Equipamentos" value="' + (s.hosts || '') + '" aria-label="Equipamentos na sub-rede ' + (i + 1) + '" title="' + esc(dica) + '"></td>' +
            '<td><input type="text" data-i="' + i + '" data-c="v4" placeholder="IPv4: 10.1.2.0/26" value="' + esc(s.v4 || '') + '" aria-label="Rede IPv4 da sub-rede ' + (i + 1) + '" title="' + esc(dica) + '"></td>' +
            '<td><input type="text" data-i="' + i + '" data-c="v6" placeholder="IPv6: 2001:db8:1:1::/64" value="' + esc(s.v6 || '') + '" aria-label="Rede IPv6 da sub-rede ' + (i + 1) + '"></td>' +
            '<td><button type="button" data-rm="' + i + '" aria-label="Remover sub-rede ' + (i + 1) + '">Remover</button></td></tr>';
        });
        h += '</tbody></table><div class="linha"><button type="button" id="end-add">Adicionar sub-rede</button><button type="button" id="end-conf">Conferir endereçamento</button><button type="button" id="end-fechar">Fechar</button></div>';
        h += '<ul id="end-res" aria-live="polite">' + (resultado || []).map(function (x) { return '<li>' + (x.ok ? '✓ ' : '✕ ') + esc(x.msg) + '</li>'; }).join('') + '</ul>';
        jan.innerHTML = h;
        jan.querySelectorAll('input').forEach(function (inp) {
          inp.addEventListener('input', function () { var s = plano.sub[+inp.dataset.i]; s[inp.dataset.c] = inp.dataset.c === 'hosts' ? (+inp.value || 0) : inp.value; });
          inp.addEventListener('change', function () { modelo.definirEnderecamento(plano); });
        });
        jan.querySelectorAll('[data-rm]').forEach(function (b2) { b2.addEventListener('click', function () { plano.sub.splice(+b2.dataset.rm, 1); modelo.definirEnderecamento(plano); desenhar(); jan.querySelector('#end-add').focus(); }); });
        jan.querySelector('#end-add').addEventListener('click', function () { plano.sub.push({ nome: 'Sub-rede ' + (plano.sub.length + 1), hosts: 0, v4: '', v6: '' }); modelo.definirEnderecamento(plano); desenhar(); var u = jan.querySelectorAll('[data-c="nome"]'); u[u.length - 1].focus(); });
        jan.querySelector('#end-conf').addEventListener('click', function () { var r = BC.enderecamento.conferir(plano, bloco(), modelo.projeto); desenhar(r); jan.querySelector('#end-res').setAttribute('tabindex', '-1'); jan.querySelector('#end-res').focus(); });
        jan.querySelector('#end-fechar').addEventListener('click', function () { abrir(false); });
      }
      function abrir(sim) {
        jan.hidden = !sim; btn.setAttribute('aria-expanded', sim);
        if (sim) { plano = JSON.parse(JSON.stringify(modelo.projeto.enderecamento || { sub: [] })); desenhar(); jan.querySelector('#end-add').focus(); } else btn.focus();
      }
      btn.addEventListener('click', function () { abrir(jan.hidden); });
      jan.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); abrir(false); } });
      return { abrir: abrir };
    }
  };
})();
