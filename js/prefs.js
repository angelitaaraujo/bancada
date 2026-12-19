/* Preferências de acessibilidade e aparência do usuário (ficam no navegador, não vão no arquivo .bancada). */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  var CHAVE = 'bancada-prefs';
  var PADRAO = { tema: 'claro', paleta: 'padrao', fonte: 100, facil: false, linhas: false, desenho: 1, calmo: false, movimento: false };
  var FORMAS = ['circulo', 'quadrado', 'triangulo', 'losango', 'estrela', 'hexagono', 'cruz', 'meia-lua'];
  var PADROES = ['liso', 'listrado', 'pontilhado', 'xadrez', 'diagonal', 'ondulado', 'grade', 'vazado'];

  var prefs = Object.assign({}, PADRAO);
  try { var salvo = JSON.parse(raiz.localStorage.getItem(CHAVE) || '{}'); Object.keys(PADRAO).forEach(function (k) { if (salvo[k] !== undefined) prefs[k] = salvo[k]; }); } catch (e) { /* usa o padrão */ }
  try { if (!salvo || salvo.movimento === undefined) prefs.movimento = !!(raiz.matchMedia && raiz.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { /* ok */ }

  function aplicar() {
    var h = raiz.document.documentElement;
    h.setAttribute('data-tema', prefs.tema); h.setAttribute('data-paleta', prefs.paleta);
    h.style.setProperty('--fonte', prefs.fonte / 100); h.style.setProperty('--desenho', prefs.desenho);
    h.style.setProperty('--cabo', 3 * prefs.desenho);
    h.setAttribute('data-letras', prefs.facil ? 'facil' : ''); h.setAttribute('data-linhas', prefs.linhas ? 'grande' : '');
    h.setAttribute('data-calmo', prefs.calmo ? '1' : '0'); h.setAttribute('data-sem-movimento', prefs.movimento ? '1' : '0');
    h.classList.toggle('sem-movimento', !!prefs.movimento);
  }
  function guardar() { try { raiz.localStorage.setItem(CHAVE, JSON.stringify(prefs)); } catch (e) { /* ok */ } }
  function definir(k, v) { prefs[k] = v; aplicar(); guardar(); (BC.prefs.ouvintes || []).forEach(function (f) { f(k, v); }); }

  /* Estilo do i-ésimo fluxo: cor (variável CSS), forma e padrão próprios. Usado por pacotes e lista de envios. */
  function estiloFluxo(i) {
    var n = ((i % 8) + 8) % 8;
    return { cor: 'var(--fluxo-' + (n + 1) + ')', forma: FORMAS[n], padrao: PADROES[n], numero: i + 1 };
  }

  BC.prefs = { dados: prefs, PADRAO: PADRAO, definir: definir, aplicar: aplicar, estiloFluxo: estiloFluxo, FORMAS: FORMAS, PADROES: PADROES, ouvintes: [],
    padrao: function () { Object.keys(PADRAO).forEach(function (k) { prefs[k] = PADRAO[k]; }); aplicar(); guardar(); (BC.prefs.ouvintes || []).forEach(function (f) { f('tudo'); }); } };
  if (raiz.document) aplicar();
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
