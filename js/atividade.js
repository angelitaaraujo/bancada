/* Atividade (instruções, paleta restrita, conferência do aluno) e janela de Entrega. */
(function () {
  'use strict';
  var BC = window.BC, U = BC.util;
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* Simulação até o fim em fatias (não trava a página). aoFim(sim|null): null se passou do limite de CPU. */
  function simular(proj, limiteMs, aoFim, aoProgresso) {
    var p = JSON.parse(JSON.stringify(proj)), sim = BC.motor.criar(p, { limiteRegistro: 1 }), inicio = performance.now();
    (function passo() {
      var t0 = performance.now(), f = { fim: false };
      while (!f.fim && performance.now() - t0 < 12) f = sim.fatia(5000);
      if (f.fim) return aoFim(sim);
      if (performance.now() - inicio > limiteMs) return aoFim(null);
      if (aoProgresso) aoProgresso(sim.agora); setTimeout(passo, 0);
    })();
  }
  function resumo(sim) {
    var med = sim.medicoes(), r = { fim: sim.ultimoEvento, fluxos: {} };
    Object.keys(med.fluxos).forEach(function (k) { var f = med.fluxos[k]; r.fluxos[k] = { enviados: f.enviados, entregues: f.entregues, perdidos: f.perdidos, retransmissoes: f.retransmissoes, tempoTotal: f.tempoTotal, vazao: f.vazao }; });
    return r;
  }

  function criar(ctx) {
    var modelo = ctx.modelo, aviso = ctx.aviso, registro = ctx.registro;
    var sec = document.createElement('section'); sec.id = 'atividade'; sec.setAttribute('aria-label', 'Atividade'); sec.hidden = true;
    ctx.corpo.insertBefore(sec, ctx.corpo.firstChild);
    var res = null, calculando = false;

    function atividade() { return modelo.projeto.atividade; }
    function tipoPermitido(t) { var a = atividade(); return !a || !a.paleta || !a.paleta.length || a.paleta.indexOf(t) >= 0; }

    function desenhar() {
      var a = atividade(); sec.hidden = !a; if (!a) { if (ctx.aoPaleta) ctx.aoPaleta(); return; }
      var h = '<h2>' + esc(a.titulo || 'Atividade') + '</h2>';
      if (a.instrucoes && a.instrucoes.length) h += '<ol class="passos">' + a.instrucoes.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>';
      var trav = modelo.projeto.dispositivos.filter(function (d) { return d.trava === 'travado'; }).length;
      if (trav || modelo.projeto.cabos.some(function (c) { return c.trava === 'travado'; })) h += '<p class="suave">🔒 Itens com cadeado foram travados pela atividade e não podem ser mudados.</p>';
      if (a.paleta && a.paleta.length) h += '<p class="suave">Nesta atividade a paleta só mostra os equipamentos permitidos.</p>';
      h += '<div class="linha"><button type="button" id="at-conferir">Conferir meu trabalho</button></div><div id="at-res" role="status" aria-live="polite"></div>';
      sec.innerHTML = h; sec.querySelector('#at-conferir').addEventListener('click', conferir); mostrar();
      if (ctx.aoPaleta) ctx.aoPaleta();
    }
    function mostrar() {
      var alvo = sec.querySelector('#at-res'); if (!alvo) return;
      if (calculando) { alvo.textContent = 'Conferindo… (rodando a simulação)'; return; }
      if (!res) { alvo.innerHTML = ''; return; }
      var ok = res.filter(function (r) { return r.ok; }).length;
      alvo.innerHTML = '<p><strong>' + ok + ' de ' + res.length + ' itens conferidos.</strong></p><ul class="conf">' + res.map(function (r) { return '<li>' + (r.ok ? '<span class="ok">✓</span> ' : '<span class="falta">✕</span> ') + esc(r.texto) + (!r.ok && r.dica ? '<br><em>Dica:</em> ' + esc(r.dica) : '') + '</li>'; }).join('') + '</ul>';
    }
    function conferir() {
      var a = atividade(); if (!a) return; var lista = a.verificacoesAluno || [];
      if (!lista.length) { res = []; aviso('Esta atividade não tem itens de conferência'); mostrar(); return; }
      function fim(med) { calculando = false; res = BC.verif.avaliar(modelo.projeto, lista, med); mostrar(); var ok = res.filter(function (r) { return r.ok; }).length; aviso(ok + ' de ' + res.length + ' itens conferidos'); }
      if (!BC.verif.precisaSimular(lista)) { fim(null); return; }
      calculando = true; mostrar();
      simular(modelo.projeto, 15000, function (sim) { fim(sim ? sim.medicoes() : null); if (!sim) aviso('A simulação é grande demais para conferir aqui. Use a vista Tempo e "Ir ao fim".'); });
    }
    modelo.aoMudar(function (que) { if (que === 'carregado') { res = null; desenhar(); } else if (que !== 'posicao') { res = null; var r = sec.querySelector('#at-res'); if (r) r.innerHTML = ''; } });

    /* ---------- Janela de Entrega ---------- */
    var jan = document.createElement('section'); jan.id = 'entrega'; jan.className = 'acess'; jan.hidden = true; jan.setAttribute('role', 'region'); jan.setAttribute('aria-labelledby', 'en-tt');
    jan.innerHTML = '<h2 id="en-tt">Entregar o trabalho</h2><p class="suave">Escreva seu nome e sua matrícula. O arquivo gerado é o que você envia no Moodle. Ele guarda a sua rede, o seu histórico de trabalho e um código de verificação.</p>' +
      '<label for="ent-nome">Nome completo</label><input type="text" id="ent-nome" autocomplete="name" maxlength="80"><label for="ent-mat">Matrícula</label><input type="text" id="ent-mat" inputmode="numeric" maxlength="20">' +
      '<p class="alerta" id="ent-prov" hidden>⚠ Esta cópia da Bancada ainda usa a chave provisória: a professora não consegue abrir a cifra. Use só para testar.</p><p id="ent-msg" role="status"></p>' +
      '<div class="linha"><button type="button" id="ent-gerar">Gerar arquivo de entrega</button><button type="button" id="ent-fechar">Fechar</button></div>';
    document.body.appendChild(jan);
    function abrirEntrega(abrir) {
      jan.hidden = !abrir; ctx.botaoEntrega.setAttribute('aria-expanded', abrir);
      if (abrir) { var al = modelo.projeto.aluno || {}; jan.querySelector('#ent-nome').value = al.nome || jan.querySelector('#ent-nome').value; jan.querySelector('#ent-mat').value = al.matricula || jan.querySelector('#ent-mat').value; jan.querySelector('#ent-prov').hidden = !BC.entrega.provisoria; jan.querySelector('#ent-msg').textContent = ''; jan.querySelector('#ent-nome').focus(); }
      else ctx.botaoEntrega.focus();
    }
    ctx.botaoEntrega.addEventListener('click', function () { abrirEntrega(jan.hidden); });
    jan.querySelector('#ent-fechar').addEventListener('click', function () { abrirEntrega(false); });
    jan.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); abrirEntrega(false); } });
    jan.querySelector('#ent-gerar').addEventListener('click', function () {
      var nome = jan.querySelector('#ent-nome').value.trim(), mat = jan.querySelector('#ent-mat').value.trim(), msg = jan.querySelector('#ent-msg');
      if (!nome || !mat) { msg.textContent = 'Preencha o nome e a matrícula.'; aviso(msg.textContent); return; }
      msg.textContent = 'Gerando… (rodando a simulação)';
      simular(modelo.projeto, 3000, async function (sim) {
        try {
          var arq = await BC.entrega.entregar(modelo.projeto, { nome: nome, matricula: mat }, registro.historico(), sim ? resumo(sim) : { parcial: true });
          var blob = new Blob([JSON.stringify(arq, null, 1)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'entrega-' + mat.replace(/[^0-9A-Za-z_-]/g, '') + '.bancada';
          document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
          modelo.projeto.aluno = arq.aluno;
          msg.textContent = 'Pronto! Arquivo ' + a.download + ' baixado. Código de verificação: ' + arq.entrega.codigo + (arq.entrega.cifra ? '' : ' (sem cifra neste navegador)') + '. Envie o arquivo no Moodle.'; aviso(msg.textContent);
        } catch (e) { msg.textContent = 'Não consegui gerar a entrega: ' + e.message; aviso(msg.textContent); }
      });
    });
    function aoAbrirArquivo(obj, nomeArq) {
      var v = BC.entrega.verificar(obj); if (!v.entrega) return null;
      return 'Entrega de ' + (v.aluno ? v.aluno.nome : '?') + ': código ' + v.codigo + (v.ok ? ' válido ✓' : ' INVÁLIDO ✕ (o arquivo foi alterado)') + (v.historicoOk ? '' : '; histórico inconsistente ✕');
    }
    desenhar();
    return { tipoPermitido: tipoPermitido, conferir: conferir, aoAbrirArquivo: aoAbrirArquivo, atualizar: desenhar };
  }
  BC.atividade = { criar: criar, simular: simular, resumo: resumo };
})();
