/* Entrega do aluno: histórico encadeado por hash, código de verificação e cifra (AES-GCM + RSA-OAEP). Sem DOM. */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  /* Chave pública PROVISÓRIA (a privada não existe). A professora gera a dela em bancada-professora/chaves.html e cola na linha CHAVE_PUBLICA_DA_PROFESSORA. */
  var CHAVE_PUBLICA_PROVISORIA = {"kty":"RSA","n":"2KavaWxIqeBx2BNZwESyEX67YV3xve3MoVTKD0vbsM3pATDgWcVxN3E3Kaf_iI8xG-AjzNpUfTRpXZuREmSC_l1cBJx-tn8WeJlHEECYme08k0KH40jySSebzZx43llUTEYR_HON-Fzrjj06OdOLp3v2QPypg043UV84i8hMZ5QPGMCkEwbhy2FMlGOK8_AnPlSmBMeTp9mhXbbnDdfnskAP8Pj0Kp80_WJdrdhjAZlF6mb9YuTuDtqco5bRXCXO2bL2BAEOG_-H9F4LTkrpsbKsMtXMvh5eQ6ofiN5Rwz2gdiJG8LrvXiRgo3oWkA6I0VpGU9iGr7uqjlFYPajaBQ","e":"AQAB"};
  var CHAVE_PUBLICA_DA_PROFESSORA = null;
  var CHAVE_PUBLICA = CHAVE_PUBLICA_DA_PROFESSORA || CHAVE_PUBLICA_PROVISORIA, PROVISORIA = !CHAVE_PUBLICA_DA_PROFESSORA;
  var MAX_HISTORICO = 400;

  function canonico(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return '[' + v.map(canonico).join(',') + ']';
    return '{' + Object.keys(v).sort().filter(function (k) { return v[k] !== undefined; }).map(function (k) { return JSON.stringify(k) + ':' + canonico(v[k]); }).join(',') + '}';
  }
  function copia(o) { return JSON.parse(JSON.stringify(o)); }
  /* O projeto sem o que muda a cada entrega (histórico e bloco da entrega). */
  function semEntrega(arq) { var c = copia(arq); delete c.entrega; return c; }
  function estado(proj) { var c = copia(proj); delete c.entrega; delete c.historico; delete c.resultado; return c; }
  function hashEstado(proj) { return BC.util.sha256(canonico(estado(proj))); }

  /* ---------- Histórico encadeado ---------- */
  function elo(anterior, t, acao, p) {
    var hashAnterior = anterior ? anterior.hash : '';
    return { t: t, acao: acao, p: p, hashAnterior: hashAnterior, hash: BC.util.sha256(hashAnterior + '|' + t + '|' + acao + '|' + p) };
  }
  function verificarHistorico(h) {
    if (!Array.isArray(h)) return { ok: false, motivo: 'sem histórico' };
    for (var i = 0; i < h.length; i++) {
      var e = h[i], esp = BC.util.sha256((e.hashAnterior || '') + '|' + e.t + '|' + e.acao + '|' + e.p);
      if (esp !== e.hash) return { ok: false, motivo: 'elo ' + (i + 1) + ' alterado' };
      if (i > 0 && e.hashAnterior !== h[i - 1].hash) return { ok: false, motivo: 'elo ' + (i + 1) + ' fora da ordem' };
    }
    return { ok: true };
  }
  /* Segundos de trabalho: soma dos intervalos entre alterações, ignorando pausas de mais de 10 min. */
  function tempoDeTrabalho(h) {
    var s = 0; for (var i = 1; i < (h || []).length; i++) { var d = (h[i].t - h[i - 1].t) / 1000; if (d > 0 && d < 600) s += d; } return Math.round(s);
  }
  function criarRegistro(modelo, armazem) {
    var hist = [], espera = null;
    function ler() { try { var s = armazem && armazem.getItem('bancada-historico'); if (s) hist = JSON.parse(s); } catch (e) { hist = []; } }
    function gravar() { try { if (armazem) armazem.setItem('bancada-historico', JSON.stringify(hist)); } catch (e) { /* ok */ } }
    function registrar(acao) {
      var e = elo(hist[hist.length - 1] || null, Date.now(), acao, hashEstado(modelo.projeto)); hist.push(e);
      if (hist.length > MAX_HISTORICO) hist.shift(); gravar();
    }
    ler();
    modelo.aoMudar(function (que, proj) {
      if (que === 'carregado') { clearTimeout(espera); hist = Array.isArray(proj.historico) ? copia(proj.historico) : []; gravar(); return; }
      if (que === 'tudo') return;
      clearTimeout(espera); espera = setTimeout(function () { registrar(que); }, 800);
    });
    return { historico: function () { clearTimeout(espera); if (!hist.length || hist[hist.length - 1].p !== hashEstado(modelo.projeto)) registrar('estado final'); return copia(hist); }, registrar: registrar };
  }

  /* ---------- Cifra ---------- */
  function b64(buf) { var b = new Uint8Array(buf), s = ''; for (var i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return raiz.btoa(s); }
  function deb64(t) { var s = raiz.atob(t), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
  function sub() { var c = raiz.crypto; return c && c.subtle ? c : null; }
  async function cifrar(texto, jwkPublica) {
    var c = sub(); if (!c) throw new Error('Este navegador não tem criptografia disponível');
    var chaveAes = await c.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
    var iv = c.getRandomValues(new Uint8Array(12));
    var dados = await c.subtle.encrypt({ name: 'AES-GCM', iv: iv }, chaveAes, new TextEncoder().encode(texto));
    var pub = await c.subtle.importKey('jwk', jwkPublica, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
    var env = await c.subtle.encrypt({ name: 'RSA-OAEP' }, pub, await c.subtle.exportKey('raw', chaveAes));
    return { alg: 'RSA-OAEP-256+AES-256-GCM', chave: b64(env), iv: b64(iv), dados: b64(dados) };
  }
  async function decifrar(cifra, jwkPrivada) {
    var c = sub(); if (!c) throw new Error('Sem criptografia');
    var priv = await c.subtle.importKey('jwk', jwkPrivada, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
    var raw = await c.subtle.decrypt({ name: 'RSA-OAEP' }, priv, deb64(cifra.chave));
    var aes = await c.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['decrypt']);
    var claro = await c.subtle.decrypt({ name: 'AES-GCM', iv: deb64(cifra.iv) }, aes, deb64(cifra.dados));
    return new TextDecoder().decode(claro);
  }

  /* ---------- Arquivo de entrega ---------- */
  /* O arquivo continua sendo um .bancada comum (abre no app). O bloco `entrega` traz o código e a cópia cifrada para o corretor. */
  async function entregar(proj, aluno, historico, resultado, opcoes) {
    opcoes = opcoes || {};
    var arq = copia(proj); delete arq.entrega; arq.aluno = { nome: String(aluno.nome).trim(), matricula: String(aluno.matricula).trim() }; arq.historico = historico || []; arq.resultado = resultado || null;
    var texto = canonico(arq), hash = BC.util.sha256(texto), chave = opcoes.chavePublica || CHAVE_PUBLICA, cifra = null;
    try { cifra = sub() ? await cifrar(texto, chave) : null; } catch (e) { cifra = null; }
    arq.entrega = { formato: 1, codigo: hash.slice(0, 8), hash: hash, criadoEm: new Date().toISOString(), cifra: cifra, provisoria: !opcoes.chavePublica && PROVISORIA };
    return arq;
  }
  function verificar(arq) {
    if (!arq || !arq.entrega) return { entrega: false };
    var hash = BC.util.sha256(canonico(semEntrega(arq))), h = verificarHistorico(arq.historico);
    return { entrega: true, ok: hash === arq.entrega.hash && hash.slice(0, 8) === arq.entrega.codigo, historicoOk: h.ok, motivoHistorico: h.motivo, codigo: arq.entrega.codigo, aluno: arq.aluno, provisoria: !!arq.entrega.provisoria };
  }

  BC.entrega = { canonico: canonico, hashEstado: hashEstado, estado: estado, elo: elo, verificarHistorico: verificarHistorico, tempoDeTrabalho: tempoDeTrabalho, criarRegistro: criarRegistro,
    cifrar: cifrar, decifrar: decifrar, entregar: entregar, verificar: verificar, semEntrega: semEntrega, CHAVE_PUBLICA_PROVISORIA: CHAVE_PUBLICA_PROVISORIA, get provisoria() { return PROVISORIA; },
    definirChavePublica: function (k) { CHAVE_PUBLICA = k; PROVISORIA = false; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
