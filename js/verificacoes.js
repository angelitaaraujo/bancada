/* Verificações de atividade (sem DOM). Usadas pelo aluno ("Conferir meu trabalho") e, com o gabarito, pelo corretor da professora. */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  /* Tipos que precisam da simulação rodada até o fim. */
  var COM_SIMULACAO = { semPerdas: 1, vazaoMin: 1, tempoMax: 1, entregueTudo: 1, semDescartes: 1 };
  function envioN(p, n) { return n === undefined || n === null ? null : p.envios[n - 1] || null; }
  function nome(p, id) { var d = p.dispositivos.filter(function (x) { return x.id === id; })[0]; return d ? d.nome : '?'; }
  function tipoNome(t) { var x = BC.catalogo && BC.catalogo.dispositivo(t); return x ? x.nome : t; }

  /* v: { id, tipo, texto, dica, ...parâmetros }. Devolve { ok, detalhe }. */
  function uma(p, v, med) {
    var q, f;
    switch (v.tipo) {
      case 'existe': q = p.dispositivos.filter(function (d) { return d.tipo === v.dispositivo; }).length; return { ok: q >= (v.min || 1), detalhe: 'há ' + q + ' ' + tipoNome(v.dispositivo) + ' (precisa de ' + (v.min || 1) + ')' };
      case 'todosLigados': { var wf = BC.wifi ? BC.wifi.associar(p) : [], soltos = p.dispositivos.filter(function (d) { return !wf.some(function (x) { return x.sta === d.id || x.ap === d.id; }) && !p.cabos.some(function (c) { return c.a[0] === d.id || c.b[0] === d.id; }); }); return { ok: soltos.length === 0 && p.dispositivos.length > 0, detalhe: soltos.length ? 'sem cabo: ' + soltos.map(function (d) { return d.nome; }).join(', ') : 'todos ligados' }; }
      case 'cabosDentroDoAlcance': { var ruins = p.cabos.filter(function (c) { var cat = BC.catalogo.cabo(c.tipo); return cat && c.comprimento > cat.alcance; }); return { ok: ruins.length === 0, detalhe: ruins.length + ' cabo(s) além do alcance' }; }
      case 'enderecamento': { var bl = BC.enderecamento.bloco((p.aluno || {}).matricula, (p.atividade || {}).id), res = BC.enderecamento.conferir(p.enderecamento, bl, p), ruins = res.filter(function (x) { return !x.ok; }); return { ok: BC.enderecamento.tudoOk(res), detalhe: ruins.length ? ruins.length + ' problema(s): ' + ruins[0].msg : 'plano de endereçamento confere' }; }
      case 'envio': q = p.envios.filter(function (e) { return !v.envioTipo || e.tipo === v.envioTipo; }).length; return { ok: q >= (v.min || 1), detalhe: q + ' envio(s) do tipo pedido' };
      case 'enviaEntre': { var e = p.envios.filter(function (x) { return nome(p, x.de) === v.de && nome(p, x.para) === v.para && (!v.envioTipo || x.tipo === v.envioTipo); }); return { ok: e.length > 0, detalhe: e.length ? 'envio existe' : 'não há envio de ' + v.de + ' para ' + v.para }; }
      case 'semPerdas': case 'semDescartes': case 'entregueTudo': case 'vazaoMin': case 'tempoMax': {
        if (!med) return { ok: false, detalhe: 'precisa simular' };
        var alvos = v.envio ? [envioN(p, v.envio)] : p.envios; alvos = alvos.filter(Boolean);
        if (!alvos.length) return { ok: false, detalhe: 'envio não existe' };
        var okTodos = true, det = [];
        alvos.forEach(function (e, i) {
          f = med.fluxos[e.id]; if (!f) { okTodos = false; det.push('sem medição'); return; }
          var r;
          if (v.tipo === 'semPerdas') r = f.perdidos === 0;
          else if (v.tipo === 'semDescartes') r = Object.keys(med.portas).every(function (k) { return med.portas[k].descartes === 0; });
          else if (v.tipo === 'entregueTudo') r = e.tipo === 'arquivo' ? f.bytesEntregues >= e.tamanho : f.entregues >= f.enviados && f.enviados > 0;
          else if (v.tipo === 'vazaoMin') r = f.vazao !== null && f.vazao >= v.bps;
          else r = f.tempoTotal !== null && f.tempoTotal <= v.segundos;
          if (!r) okTodos = false;
          det.push((v.envio || i + 1) + ': ' + (v.tipo === 'vazaoMin' ? (f.vazao ? Math.round(f.vazao / 1e3) + ' kb/s' : 'sem vazão') : v.tipo === 'tempoMax' ? (f.tempoTotal !== null ? f.tempoTotal.toFixed(3) + ' s' : 'sem tempo') : f.perdidos + ' perdido(s)'));
        });
        return { ok: okTodos, detalhe: det.join('; ') };
      }
      default: return { ok: false, detalhe: 'verificação desconhecida: ' + v.tipo };
    }
  }
  function precisaSimular(lista) { return (lista || []).some(function (v) { return COM_SIMULACAO[v.tipo]; }); }
  function avaliar(p, lista, med) {
    return (lista || []).map(function (v) { var r = uma(p, v, med); return { id: v.id, texto: v.texto, dica: v.dica || '', peso: v.peso || 1, ok: !!r.ok, detalhe: r.detalhe }; });
  }
  function nota(res) { var tot = res.reduce(function (s, r) { return s + r.peso; }, 0), ok = res.reduce(function (s, r) { return s + (r.ok ? r.peso : 0); }, 0); return tot ? ok / tot : 1; }
  BC.verif = { avaliar: avaliar, precisaSimular: precisaSimular, nota: nota, TIPOS: ['enderecamento', 'existe', 'todosLigados', 'cabosDentroDoAlcance', 'envio', 'enviaEntre', 'semPerdas', 'semDescartes', 'entregueTudo', 'vazaoMin', 'tempoMax'] };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
