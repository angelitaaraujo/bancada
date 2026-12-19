/* Testes sem dependências: node testes/motor.test.js */
'use strict';
var assert = require('assert');
var BC = require('../js/util.js');
require('../js/catalogo.js');
require('../js/icones.js');
var U = BC.util, C = BC.catalogo, ok = 0;
function t(nome, f) { try { f(); ok++; } catch (e) { console.error('FALHOU: ' + nome + '\n  ' + e.message); process.exitCode = 1; } }

t('RNG determinístico', function () { var a = U.criarRNG(7), b = U.criarRNG(7); for (var i = 0; i < 5; i++) assert.strictEqual(a(), b()); assert.notStrictEqual(U.criarRNG(1)(), U.criarRNG(2)()); });
t('RNG em [0,1)', function () { var r = U.criarRNG(3); for (var i = 0; i < 1000; i++) { var x = r(); assert(x >= 0 && x < 1); } });
t('heap ordena por tempo e desempata por inserção', function () {
  var h = U.criarHeap(); [5, 1, 3, 1, 2].forEach(function (t, i) { h.inserir(t, i); });
  var s = []; while (h.tamanho) s.push(h.remover().dado); assert.deepStrictEqual(s, [1, 3, 4, 2, 0]); });
t('sha256 conhecido', function () {
  assert.strictEqual(U.sha256(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.strictEqual(U.sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'); });
t('formatos', function () {
  assert.strictEqual(U.fmtTaxa(1e8), '100 Mb/s'); assert.strictEqual(U.fmtTaxa(1e9), '1 Gb/s');
  assert.strictEqual(U.fmtTamanho(10e6), '10 MB'); assert.strictEqual(U.fmtTamanho(1e6, true), '8 Mb');
  assert.strictEqual(U.fmtTempo(0.0008), '800 µs'); assert.strictEqual(U.fmtTempo(0.8), '800 ms'); });
t('catálogo coerente', function () {
  C.dispositivos.forEach(function (d) { assert(d.id && d.nome && d.categoria && d.comportamento && d.portas > 0 && d.nic > 0 && d.camadas.length); assert(BC.icones.ids.indexOf(d.id) >= 0, 'sem ícone ' + d.id); });
  assert.strictEqual(C.dispositivo('hub').camadas.length, 1); });
t('capacidade do cabo', function () {
  assert.strictEqual(C.capacidadeCabo('cat6', 50).taxa, 1e9);
  var c = C.capacidadeCabo('cat5e', 130); assert.strictEqual(c.taxa, 1e8); assert(Math.abs(c.perdaErro - 0.06) < 1e-9);
  assert.strictEqual(C.capacidadeCabo('fibra-mono', 5000).taxa, 1e10); });
console.log(ok + ' testes passaram');
