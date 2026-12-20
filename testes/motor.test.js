/* Testes sem dependências: node testes/motor.test.js */
'use strict';
var assert = require('assert');
var BC = require('../js/util.js');
require('../js/catalogo.js');
require('../js/icones.js');
require('../js/modelo.js');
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

function novoM() { return BC.modelo.criar(); }
t('modelo: adicionar, nomes e portas', function () {
  var m = novoM(), a = m.adicionar('pc', 10.4, 20), b = m.adicionar('pc', 50, 50), s = m.adicionar('switch', 0, 0);
  assert.strictEqual(a.nome, 'PC1'); assert.strictEqual(b.nome, 'PC2'); assert.strictEqual(a.x, 10);
  assert.strictEqual(s.portas.length, 8); assert.notStrictEqual(a.config.mac, b.config.mac); });
t('modelo: ligar usa portas livres e limite de portas', function () {
  var m = novoM(), a = m.adicionar('pc', 0, 0), s = m.adicionar('switch', 0, 0), b = m.adicionar('pc', 0, 0);
  var c1 = m.ligar(a.id, s.id), c2 = m.ligar(b.id, s.id);
  assert.strictEqual(c1.b[1], 'p0'); assert.strictEqual(c2.b[1], 'p1');
  assert.throws(function () { m.ligar(a.id, b.id); }, /Sem porta livre/);
  assert.throws(function () { m.ligar(a.id, a.id); }, /nele mesmo/); });
t('modelo: remover dispositivo remove cabos', function () {
  var m = novoM(), a = m.adicionar('pc', 0, 0), s = m.adicionar('switch', 0, 0); m.ligar(a.id, s.id);
  m.remover(a.id); assert.strictEqual(m.projeto.cabos.length, 0); assert.strictEqual(m.projeto.dispositivos.length, 1); });
t('modelo: desfazer e refazer', function () {
  var m = novoM(), a = m.adicionar('pc', 0, 0); m.mover(a.id, 5, 5);
  assert.strictEqual(m.projeto.dispositivos[0].x, 5);
  m.desfazer(); assert.strictEqual(m.projeto.dispositivos[0].x, 0);
  m.desfazer(); assert.strictEqual(m.projeto.dispositivos.length, 0);
  m.refazer(); assert.strictEqual(m.projeto.dispositivos.length, 1);
  assert(m.podeRefazer()); m.adicionar('hub', 0, 0); assert(!m.podeRefazer()); });
t('modelo: salvar e reabrir dá o mesmo projeto', function () {
  var m = novoM(), a = m.adicionar('pc', 1, 2), s = m.adicionar('switch', 3, 4); m.ligar(a.id, s.id, 'cat5e', 30);
  var txt = m.serializar(), m2 = BC.modelo.criar(JSON.parse(txt));
  assert.deepStrictEqual(m2.projeto, m.projeto); });
t('modelo: arquivo inválido ou de versão futura', function () {
  assert.throws(function () { BC.modelo.migrar({}); }, /sem versão/);
  assert.throws(function () { BC.modelo.migrar({ versao: 99 }); }, /mais nova/); });
t('modelo: taxa do cabo e limitante', function () {
  var m = novoM(), a = m.adicionar('pc', 0, 0), i = m.adicionar('impressora', 0, 0), c = m.ligar(a.id, i.id, 'cat6', 20);
  var r = m.taxaCabo(c); assert.strictEqual(r.taxa, 1e8); assert(/Impressora1/.test(r.limita));
  var c2 = m.ligar(m.adicionar('pc', 0, 0).id, m.adicionar('pc', 0, 0).id, 'cat5e', 130); assert.strictEqual(m.taxaCabo(c2).taxa, 1e8); assert.strictEqual(m.taxaCabo(c2).limita, 'cabo'); });
t('cabo automático escolhe pela placa e pela distância', function () {
  assert.strictEqual(C.caboAutomatico(1e9, 1e9, 30), 'cat5e'); assert.strictEqual(C.caboAutomatico(1e10, 1e9, 30), 'cat5e');
  assert.strictEqual(C.caboAutomatico(1e10, 1e10, 30), 'cat6a'); assert.strictEqual(C.caboAutomatico(1e9, 1e9, 200), 'fibra-multi');
  assert.strictEqual(C.caboAutomatico(1e9, 1e9, 2000), 'fibra-mono'); });
t('modelo: ligar automático', function () {
  var m = novoM(), a = m.adicionar('pc', 0, 0), s = m.adicionar('switch', 0, 0), c = m.ligar(a.id, s.id, 'auto', 25.4);
  assert.strictEqual(c.tipo, 'cat5e'); assert.strictEqual(c.comprimento, 25); });
t('modelo: trocar hub por switch mantém cabos e nome automático', function () {
  var m = novoM(), h = m.adicionar('hub', 0, 0), cs = [];
  for (var i = 0; i < 5; i++) cs.push(m.ligar(m.adicionar('pc', 0, 0).id, h.id));
  var r = m.trocar(h.id, 'switch'); assert.strictEqual(r.removidos, 0); assert.strictEqual(m.projeto.cabos.length, 5);
  assert.strictEqual(m.dispositivo(h.id).tipo, 'switch'); assert.strictEqual(m.dispositivo(h.id).nome, 'Switch1'); assert.strictEqual(m.dispositivo(h.id).portas[0].nic, 1e9);
  m.desfazer(); assert.strictEqual(m.dispositivo(h.id).tipo, 'hub'); });
t('modelo: trocar por tipo com menos portas remove cabos que não cabem', function () {
  var m = novoM(), s = m.adicionar('switch', 0, 0);
  for (var i = 0; i < 3; i++) m.ligar(m.adicionar('pc', 0, 0).id, s.id);
  var r = m.trocar(s.id, 'pc'); assert.strictEqual(r.removidos, 2); assert.strictEqual(m.projeto.cabos.length, 1); });
t('modelo: editar cabo e porta', function () {
  var m = novoM(), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0), c = m.ligar(a.id, b.id, 'cat5e', 10);
  m.alterarCabo(c.id, { tipo: 'cat6a', comprimento: 250.6 }); assert.strictEqual(m.cabo(c.id).tipo, 'cat6a'); assert.strictEqual(m.cabo(c.id).comprimento, 251);
  m.configurarPorta(a.id, 'p0', { nic: 1e7, fila: 5 }); assert.strictEqual(m.taxaCabo(c).taxa, 1e7); });
console.log(ok + ' testes passaram');
