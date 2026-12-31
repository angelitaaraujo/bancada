/* Confere contraste das variáveis de tema em css/bancada.css: node testes/contraste.test.js
   Texto 4,5:1; elementos de interface (bordas, foco, destaque) 3:1 (WCAG AA). */
'use strict';
var fs = require('fs'), css = fs.readFileSync(__dirname + '/../css/bancada.css', 'utf8');
function vars(bloco) { var o = {}, re = /--([a-z-]+)\s*:\s*(#[0-9a-fA-F]{6})/g, m; while ((m = re.exec(bloco))) o[m[1]] = m[2]; return o; }
function pegar(sel) { var i = css.indexOf(sel + ' {'); if (i < 0) throw new Error('tema não encontrado: ' + sel); return vars(css.slice(i, css.indexOf('}', i))); }
var base = pegar(':root');
var temas = { claro: base, escuro: Object.assign({}, base, pegar('html[data-tema="escuro"]')), contraste: Object.assign({}, base, pegar('html[data-tema="contraste"]')) };
function lum(h) { var c = [1, 3, 5].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
function razao(a, b) { var x = lum(a), y = lum(b); if (x < y) { var t = x; x = y; y = t; } return (x + 0.05) / (y + 0.05); }
var falhas = 0, total = 0;
Object.keys(temas).forEach(function (n) {
  var t = temas[n];
  [['texto', 'bg', 4.5], ['texto', 'painel', 4.5], ['suave', 'bg', 4.5], ['suave', 'painel', 4.5], ['acento-texto', 'acento', 4.5],
   ['borda', 'painel', 3], ['borda', 'bg', 3], ['foco', 'bg', 3], ['foco', 'painel', 3], ['destaque', 'painel', 3], ['acento', 'painel', 3], ['estado-ok', 'painel', 3], ['estado-espera', 'painel', 3], ['estado-erro', 'painel', 3], ['estado-caido', 'painel', 3], ['estado-ok', 'bg', 3], ['estado-espera', 'bg', 3], ['estado-erro', 'bg', 3], ['estado-caido', 'bg', 3]].forEach(function (c) {
    total++; var r = razao(t[c[0]], t[c[1]]);
    if (r < c[2]) { falhas++; console.error('FALHOU [' + n + '] ' + c[0] + ' sobre ' + c[1] + ': ' + r.toFixed(2) + ' < ' + c[2]); }
  });
});
console.log(total - falhas + ' de ' + total + ' conferências de contraste passaram');
if (falhas) process.exit(1);
