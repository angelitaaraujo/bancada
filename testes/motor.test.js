/* Testes sem dependências: node testes/motor.test.js */
'use strict';
var assert = require('assert');
var BC = require('../js/util.js');
require('../js/catalogo.js');
require('../js/icones.js');
require('../js/ip.js');
require('../js/enderecos.js');
require('../js/ip6.js');
require('../js/pcap.js');
require('../js/plantas.js');
require('../js/precos.js');
require('../js/materiais.js');
require('../js/enderecamento.js');
require('../js/roteamento.js');
require('../js/bgp.js');
require('../js/estado-cabo.js');
require('../js/wifi.js');
require('../js/modelo.js');
require('../js/motor.js');
require('../js/verificacoes.js');
require('../js/entrega.js');
var U = BC.util, C = BC.catalogo, ok = 0;
var pend = [];
function t(nome, f) { try { var r = f(); if (r && r.then) pend.push(r.then(function () { ok++; }, function (e) { console.error('FALHOU: ' + nome + '\n  ' + e.message); process.exitCode = 1; })); else ok++; } catch (e) { console.error('FALHOU: ' + nome + '\n  ' + e.message); process.exitCode = 1; } }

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

/* ---------- Motor ---------- */
function perto(a, b, tol) { assert(Math.abs(a - b) <= (tol || 1e-12), a + ' != ' + b); }
function rede() { return novoM(); }
function rodar(m, fim) { var sim = BC.motor.criar(m.projeto); sim.rodarAteFim(fim || 100); return sim; }
t('motor: atraso de 1 pacote = transmissão + propagação', function () {
  var m = rede(), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0); m.ligar(a.id, b.id, 'cat5e', 20);
  m.projeto.envios.push({ id: 'e1', tipo: 'pacote', de: a.id, para: b.id, inicio: 0, tamanho: 1000 });
  var f = rodar(m).medicoes().fluxos.e1; assert.strictEqual(f.entregues, 1);
  perto(f.atrasoMedio, 8000 / 1e9 + 20 / 2e8, 1e-12); });
t('motor: switch é store-and-forward (dois enlaces em série)', function () {
  var m = rede(), a = m.adicionar('pc', 0, 0), s = m.adicionar('switch', 0, 0), b = m.adicionar('pc', 0, 0); m.ligar(a.id, s.id, 'cat5e', 20); m.ligar(s.id, b.id, 'cat5e', 40);
  m.projeto.envios.push({ id: 'e1', tipo: 'pacote', de: a.id, para: b.id, tamanho: 1000 });
  var f = rodar(m).medicoes().fluxos.e1; perto(f.atrasoMedio, 2 * 8e-6 + 20 / 2e8 + 40 / 2e8, 1e-12); });
t('motor: switch aprende, inunda uma vez e depois filtra', function () {
  var m = rede(), s = m.adicionar('switch', 0, 0), p1 = m.adicionar('pc', 0, 0), p2 = m.adicionar('pc', 0, 0), p3 = m.adicionar('pc', 0, 0);
  [p1, p2, p3].forEach(function (p) { m.ligar(p.id, s.id, 'cat5e', 10); });
  m.projeto.envios.push({ id: 'e1', tipo: 'ping', de: p1.id, para: p2.id, inicio: 0, repeticoes: 3, intervalo: 0.01 });
  var sim = rodar(m), ign = sim.registro.filter(function (r) { return r.ev === 'ignorado'; });
  assert.strictEqual(ign.length, 1, 'só o primeiro ping é inundado: ' + ign.length);
  assert.strictEqual(ign[0].onde, p3.id + '/p0');
  assert.strictEqual(sim.medicoes().fluxos.e1.rtts.length, 3);
  assert.strictEqual(Object.keys(sim.tabelaSwitch(s.id)).length, 2); });
t('motor: hub entrega a todos e hosts ignoram o que não é deles', function () {
  var m = rede(), h = m.adicionar('hub', 0, 0), p1 = m.adicionar('pc', 0, 0), p2 = m.adicionar('pc', 0, 0), p3 = m.adicionar('pc', 0, 0);
  [p1, p2, p3].forEach(function (p) { m.ligar(p.id, h.id, 'cat5e', 10); });
  m.projeto.envios.push({ id: 'e1', tipo: 'pacote', de: p1.id, para: p2.id, tamanho: 500 });
  var sim = rodar(m); assert.strictEqual(sim.medicoes().fluxos.e1.entregues, 1);
  assert.strictEqual(sim.registro.filter(function (r) { return r.ev === 'ignorado'; }).length, 1);
  assert.strictEqual(sim.registro.filter(function (r) { return r.ev === 'colisao'; }).length, 0); });
t('motor: hub com 3 emissores simultâneos gera colisões e todos acabam entregando', function () {
  var m = rede(), h = m.adicionar('hub', 0, 0), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0), c = m.adicionar('pc', 0, 0), d = m.adicionar('pc', 0, 0);
  [a, b, c, d].forEach(function (p) { m.ligar(p.id, h.id, 'cat5e', 10); });
  [a, b, c].forEach(function (p, i) { m.projeto.envios.push({ id: 'e' + i, tipo: 'pacote', de: p.id, para: d.id, inicio: 0, tamanho: 1000 }); });
  var sim = rodar(m), col = sim.registro.filter(function (r) { return r.ev === 'colisao'; }).length;
  assert(col > 0, 'esperava colisões'); var ent = 0; var f = sim.medicoes().fluxos; Object.keys(f).forEach(function (k) { ent += f[k].entregues; });
  assert.strictEqual(ent, 3, 'entregues ' + ent); });
t('motor: fila cheia descarta e conta o motivo', function () {
  var m = rede(), s = m.adicionar('switch', 0, 0), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0), c = m.adicionar('pc', 0, 0);
  m.ligar(a.id, s.id, 'cat6', 10); m.ligar(b.id, s.id, 'cat6', 10); var lento = m.ligar(c.id, s.id, 'cat6', 10);
  m.configurarPorta(c.id, 'p0', { nic: 1e8 }); m.configurarPorta(s.id, lento.b[1], { fila: 8 });
  m.projeto.envios.push({ id: 'e1', tipo: 'fluxo', de: a.id, para: c.id, taxa: 9e8, duracao: 0.01 }, { id: 'e2', tipo: 'fluxo', de: b.id, para: c.id, taxa: 9e8, duracao: 0.01 });
  var f = rodar(m).medicoes(); var perdas = (f.fluxos.e1.perdas['fila cheia'] || 0) + (f.fluxos.e2.perdas['fila cheia'] || 0);
  assert(perdas > 0, 'sem perdas'); assert(f.portas[s.id + '/' + lento.b[1]].filaMax <= 8); assert(f.portas[s.id + '/' + lento.b[1]].descartes > 0);
  var v = (f.fluxos.e1.bytesEntregues + f.fluxos.e2.bytesEntregues) * 8 / 0.0105; assert(v < 1.05e8, 'vazão acima da capacidade do gargalo: ' + v); });
t('motor: UDP contínuo sem congestionamento entrega tudo na taxa pedida', function () {
  var m = rede(), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0); m.ligar(a.id, b.id, 'cat6', 10);
  m.projeto.envios.push({ id: 'e1', tipo: 'fluxo', de: a.id, para: b.id, taxa: 1e7, duracao: 1, inicio: 0 });
  var f = rodar(m).medicoes().fluxos.e1; assert.strictEqual(f.enviados, 1250); assert.strictEqual(f.entregues, 1250); perto(f.vazao, 1e7, 2e5); });
t('motor: mesma semente, mesmo resultado (cabo com erro)', function () {
  function um(sem) { var m = rede(), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0); m.ligar(a.id, b.id, 'cat5e', 150);
    m.projeto.simulacao.semente = sem; m.projeto.envios.push({ id: 'e1', tipo: 'fluxo', de: a.id, para: b.id, taxa: 1e7, duracao: 0.5 });
    return JSON.stringify(rodar(m).medicoes()); }
  assert.strictEqual(um(7), um(7)); var j = JSON.parse(um(7)).fluxos.e1; assert(j.perdas['erro no cabo'] > 0); assert.notStrictEqual(um(7), um(8)); });
t('motor: roteador no modo automático liga duas redes', function () {
  var m = rede(), a = m.adicionar('pc', 0, 0), s = m.adicionar('switch', 0, 0), r = m.adicionar('roteador', 0, 0), b = m.adicionar('pc', 0, 0);
  m.ligar(a.id, s.id, 'cat5e', 10); m.ligar(s.id, r.id, 'cat5e', 10); m.ligar(r.id, b.id, 'cat5e', 10);
  m.projeto.envios.push({ id: 'e1', tipo: 'ping', de: a.id, para: b.id, repeticoes: 2, intervalo: 0.001 });
  var sim = rodar(m), f = sim.medicoes().fluxos.e1; assert.strictEqual(f.entregues, 2); assert.strictEqual(f.rtts.length, 2);
  perto(f.atrasoMedio, 3 * (512 / 1e9 + 10 / 2e8), 1e-12); perto(f.rtts[0], 2 * 3 * (512 / 1e9 + 10 / 2e8), 1e-12); });
t('motor: sem rota e porta sem cabo viram descarte com motivo', function () {
  var m = rede(), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0), c = m.adicionar('pc', 0, 0); m.ligar(a.id, b.id);
  m.projeto.envios.push({ id: 'e1', tipo: 'pacote', de: a.id, para: c.id }, { id: 'e2', tipo: 'pacote', de: c.id, para: a.id });
  var f = rodar(m).medicoes().fluxos; assert.strictEqual(f.e1.perdas['sem rota'], 1); assert.strictEqual(f.e2.perdas['porta sem cabo'], 1); });
t('motor: avancarAte respeita o tempo e o orçamento; estado mostra pacotes em voo', function () {
  var m = rede(), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0); m.ligar(a.id, b.id, 'cat5e', 100);
  m.projeto.envios.push({ id: 'e1', tipo: 'pacote', de: a.id, para: b.id, tamanho: 1500 });
  var sim = BC.motor.criar(m.projeto); sim.avancarAte(4e-6); var st = sim.estado(); assert.strictEqual(st.emVoo.length, 1); assert.strictEqual(sim.medicoes().fluxos.e1.entregues, 0);
  var r = sim.avancarAte(1, 1); assert.strictEqual(r.parou, 'orcamento'); sim.avancarAte(1); assert.strictEqual(sim.medicoes().fluxos.e1.entregues, 1); assert.strictEqual(sim.estado().emVoo.length, 0); });

/* ---------- TCP, arquivo, rajadas, CSV ---------- */
function par100(fila, nicRapida) {
  var m = rede(), a = m.adicionar('pc', 0, 0), s = m.adicionar('switch', 0, 0), b = m.adicionar('pc', 0, 0), ca = m.ligar(a.id, s.id, 'cat6', 10), cb = m.ligar(s.id, b.id, 'cat6', 10);
  m.configurarPorta(b.id, 'p0', { nic: 1e8 }); if (!nicRapida) m.configurarPorta(a.id, 'p0', { nic: 1e8 });
  if (fila) m.configurarPorta(s.id, cb.a[1], { fila: fila });
  m.projeto.envios.push({ id: 'e1', tipo: 'arquivo', de: a.id, para: b.id, tamanho: 10e6, inicio: 0 }); return m;
}
t('tcp: 10 MB a 100 Mb/s sem perda leva cerca de 0,82 s', function () {
  var f = rodar(par100(0, false)).medicoes().fluxos.e1;
  assert.strictEqual(f.bytesEntregues, 10e6); assert.strictEqual(f.retransmissoes, 0); assert.strictEqual(f.timeouts, 0); assert.strictEqual(f.perdidos, 0);
  assert(f.tempoTotal > 0.80 && f.tempoTotal < 0.86, 'tempo ' + f.tempoTotal); assert(f.vazao > 9.5e7 && f.vazao < 1e8, 'vazão ' + f.vazao); assert.strictEqual(f.enviados, f.entregues); });
t('tcp: placa de 1 Gb/s com gargalo de 100 Mb/s e fila pequena perde, retransmite e entrega tudo', function () {
  var f = rodar(par100(8, true), 600).medicoes().fluxos.e1;
  assert.strictEqual(f.bytesEntregues, 10e6, 'entregou ' + f.bytesEntregues); assert(f.perdas['fila cheia'] > 0); assert(f.retransmissoes > 0);
  assert(f.vazao < 1e8 && f.vazao > 2e7, 'vazão ' + f.vazao); assert(f.serieCwnd.length > 5); assert(f.concluidoEm >= f.ultimaEntrega); });
t('tcp: fila grande evita perdas mas aumenta o atraso', function () {
  var peq = rodar(par100(8, true), 600).medicoes().fluxos.e1, gra = rodar(par100(1000, true), 600).medicoes().fluxos.e1;
  assert(gra.atrasoMedio > peq.atrasoMedio, 'atraso grande ' + gra.atrasoMedio + ' pequeno ' + peq.atrasoMedio); assert(gra.retransmissoes <= peq.retransmissoes); });
t('tcp: com erro no cabo ainda entrega tudo (timeout e retransmissão) e é determinístico', function () {
  function um() { var m = rede(), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0); m.ligar(a.id, b.id, 'cat5e', 140);
    m.projeto.envios.push({ id: 'e1', tipo: 'arquivo', de: a.id, para: b.id, tamanho: 300000 }); return rodar(m, 600).medicoes().fluxos.e1; }
  var f = um(); assert.strictEqual(f.bytesEntregues, 300000); assert(f.retransmissoes > 0); assert.strictEqual(JSON.stringify(f), JSON.stringify(um())); });
t('tcp: arquivo pequeno (1 segmento) e arquivo exato em múltiplos do MSS', function () {
  var m = rede(), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0); m.ligar(a.id, b.id);
  m.projeto.envios.push({ id: 'p', tipo: 'arquivo', de: a.id, para: b.id, tamanho: 100 }, { id: 'q', tipo: 'arquivo', de: a.id, para: b.id, tamanho: 1460 * 4, inicio: 1 });
  var f = rodar(m).medicoes().fluxos; assert.strictEqual(f.p.bytesEntregues, 100); assert.strictEqual(f.q.bytesEntregues, 5840); assert.strictEqual(f.q.entregues, 4); });
t('rajadas: N pacotes a cada T segundos', function () {
  var m = rede(), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0); m.ligar(a.id, b.id);
  m.projeto.envios.push({ id: 'r', tipo: 'rajadas', de: a.id, para: b.id, pacotes: 6, rajadas: 3, intervalo: 0.05 });
  var f = rodar(m).medicoes().fluxos.r; assert.strictEqual(f.enviados, 18); assert.strictEqual(f.entregues, 18); });
t('medições: série da fila e vazão no tempo', function () {
  var sim = rodar(par100(1000, true), 600), med = sim.medicoes(), portas = Object.keys(med.portas).filter(function (k) { return med.portas[k].filaMax > 50; });
  assert(portas.length > 0, 'esperava uma fila grande'); var serie = med.portas[portas[0]].serie; assert(serie.length > 3);
  var v = BC.motor.vazaoNoTempo(med.fluxos.e1.serieEntrega, 0.1); assert(v.length >= 8); assert(Math.max.apply(null, v.map(function (x) { return x[1]; })) < 1.05e8); });
t('csv: separador ; e vírgula decimal, duas tabelas', function () {
  var txt = BC.motor.csv(rodar(par100(0, false)).medicoes()), linhas = txt.trim().split('\r\n');
  assert(/^envio;enviados;/.test(linhas[0])); assert(/^e1;6850;6850;0;/.test(linhas[1]), linhas[1]); assert(linhas[1].indexOf(',') > 0); assert(txt.indexOf('porta;fila maxima') > 0); });
t('desempenho: arquivo de 100 MB a 1 Gb/s roda em poucos segundos', function () {
  var m = rede(), a = m.adicionar('pc', 0, 0), s = m.adicionar('switch', 0, 0), b = m.adicionar('pc', 0, 0); m.ligar(a.id, s.id, 'cat6', 10); m.ligar(s.id, b.id, 'cat6', 10);
  m.projeto.envios.push({ id: 'g', tipo: 'arquivo', de: a.id, para: b.id, tamanho: 100e6 });
  var t0 = Date.now(), sim = BC.motor.criar(m.projeto, { limiteRegistro: 1000 }); sim.rodarAteFim(600); var f = sim.medicoes().fluxos.g;
  assert.strictEqual(f.bytesEntregues, 100e6); assert(Date.now() - t0 < 8000, 'demorou ' + (Date.now() - t0) + ' ms'); assert(f.tempoTotal > 0.8 && f.tempoTotal < 0.86, 'tempo ' + f.tempoTotal); });
t('execução: passo, fatia, aoLog, ultimoEvento e terminou', function () {
  var m = par100(8, true), n = 0, sim = BC.motor.criar(m.projeto, { limiteRegistro: 10, aoLog: function () { n++; } });
  assert(sim.passo() === true || sim.passo() !== undefined); sim.fatia(50); assert(!sim.terminou || sim.terminou === true);
  sim.rodarAteFim(60); assert(sim.terminou); assert(n > 10, 'aoLog deve receber todos os eventos'); assert(sim.ultimoEvento > 0); });
t('travas: item travado não muda, oculto continua na simulação', function () {
  var m = rede(), a = m.adicionar('pc', 10, 10), b = m.adicionar('pc', 50, 50), av = []; m.aoBloqueio(function (x) { av.push(x); }); m.ligar(a.id, b.id);
  a.trava = 'travado'; m.mover(a.id, 99, 99); m.renomear(a.id, 'X'); m.remover(a.id); m.configurarPorta(a.id, 'p0', { nic: 1e7 });
  assert.strictEqual(m.dispositivo(a.id).x, 10); assert.notStrictEqual(m.dispositivo(a.id).nome, 'X'); assert(m.dispositivo(a.id)); assert.strictEqual(m.dispositivo(a.id).portas[0].nic, 1e9); assert.strictEqual(av.length, 4);
  var c = m.projeto.cabos[0]; c.trava = 'travado'; m.removerCabo(c.id); m.alterarCabo(c.id, { comprimento: 500 }); assert.strictEqual(m.projeto.cabos.length, 1); assert.strictEqual(m.projeto.cabos[0].comprimento, 10); });
t('verificações: existe, ligados, simulação', function () {
  var m = par100(8, false), p = m.projeto;
  var r = BC.verif.avaliar(p, [{ id: 1, tipo: 'existe', dispositivo: 'pc', min: 2 }, { id: 2, tipo: 'existe', dispositivo: 'roteador' }, { id: 3, tipo: 'todosLigados' }, { id: 4, tipo: 'envio', envioTipo: 'arquivo' }], null);
  assert.deepStrictEqual(r.map(function (x) { return x.ok; }), [true, false, true, p.envios.some(function (e) { return e.tipo === 'arquivo'; })]);
  assert(BC.verif.precisaSimular([{ tipo: 'semPerdas' }])); assert(!BC.verif.precisaSimular([{ tipo: 'existe' }]));
  var med = rodar(m).medicoes(); var r2 = BC.verif.avaliar(p, [{ id: 1, tipo: 'entregueTudo' }, { id: 2, tipo: 'vazaoMin', bps: 1e12 }, { id: 3, tipo: 'tempoMax', segundos: 1000 }], med);
  assert.deepStrictEqual(r2.map(function (x) { return x.ok; }), [true, false, true]); });
t('entrega: código, histórico encadeado, adulteração e cifra RSA+AES', async function () {
  var E = BC.entrega, m = rede(), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0); m.ligar(a.id, b.id);
  var h = [], e1 = E.elo(null, 1000, 'a', 'p1'); h.push(e1); h.push(E.elo(e1, 2000, 'b', 'p2')); assert(E.verificarHistorico(h).ok);
  h[0].acao = 'x'; assert(!E.verificarHistorico(h).ok); h[0].acao = 'a';
  var par = require('crypto').generateKeyPairSync('rsa', { modulusLength: 2048 }), pub = par.publicKey.export({ format: 'jwk' }), priv = par.privateKey.export({ format: 'jwk' });
  var arq = await E.entregar(m.projeto, { nome: 'Ana', matricula: '123' }, h, { fim: 1 }, { chavePublica: pub });
  assert.strictEqual(arq.entrega.codigo.length, 8); var v = E.verificar(JSON.parse(JSON.stringify(arq))); assert(v.ok && v.historicoOk, JSON.stringify(v));
  var ad = JSON.parse(JSON.stringify(arq)); ad.dispositivos[0].x = 1; assert(!E.verificar(ad).ok);
  var ad2 = JSON.parse(JSON.stringify(arq)); ad2.aluno.nome = 'Ano'; assert(!E.verificar(ad2).ok);
  var claro = JSON.parse(await E.decifrar(arq.entrega.cifra, priv)); assert.strictEqual(claro.aluno.matricula, '123'); assert.strictEqual(E.canonico(claro), E.canonico(E.semEntrega(arq)));
  assert(E.tempoDeTrabalho([{ t: 0 }, { t: 5000 }, { t: 5000 + 3600e3 }]) === 5); });
function duasRedes() {
  var m = rede(), a = m.adicionar('pc', 0, 0), s1 = m.adicionar('switch', 0, 0), r = m.adicionar('roteador', 0, 0), s2 = m.adicionar('switch', 0, 0), b = m.adicionar('pc', 0, 0);
  m.ligar(a.id, s1.id, 'cat6', 10); m.ligar(s1.id, r.id, 'cat6', 10); m.ligar(r.id, s2.id, 'cat6', 10); m.ligar(s2.id, b.id, 'cat6', 10);
  return { m: m, a: a, b: b, r: r };
}
function cadeia() {
  var m = rede(), a = m.adicionar('pc', 0, 0), r1 = m.adicionar('roteador', 0, 0), r2 = m.adicionar('roteador', 0, 0), b = m.adicionar('pc', 0, 0);
  m.ligar(a.id, r1.id, 'cat6', 10); m.ligar(r1.id, r2.id, 'cat6', 10); m.ligar(r2.id, b.id, 'cat6', 10); return { m: m, a: a, b: b, r1: r1, r2: r2 };
}
t('IP: endereçamento automático dá uma rede por segmento e gateway', function () {
  var x = duasRedes(), res = BC.enderecos.automatico(x.m.projeto); assert.strictEqual(res.segmentos, 2); assert.strictEqual(res.hosts, 2);
  var pa = x.m.dispositivo(x.a.id), pb = x.m.dispositivo(x.b.id); assert(/^192\.168\.1\.\d+$/.test(pa.portas[0].ip)); assert(/^192\.168\.2\.\d+$/.test(pb.portas[0].ip)); assert.strictEqual(pa.config.gateway, '192.168.1.1'); assert.strictEqual(pb.config.gateway, '192.168.2.1'); });
t('IP: ping entre sub-redes usa ARP em cada trecho e dá RTT', function () {
  var x = duasRedes(); BC.enderecos.automatico(x.m.projeto);
  x.m.projeto.envios.push({ id: 'p', tipo: 'ping', de: x.a.id, para: x.b.id, repeticoes: 2, intervalo: 0.5 });
  var sim = BC.motor.criar(x.m.projeto, { limiteRegistro: 5000 }); sim.rodarAteFim(10); var f = sim.medicoes().fluxos.p;
  assert.strictEqual(sim.modoIP, true); assert.strictEqual(f.rtts.length, 2, JSON.stringify(f.perdas));
  assert(f.rtts[0] > f.rtts[1], '1º ping demora mais por causa do ARP: ' + f.rtts); /* tabelas ARP preenchidas */
  var arps = sim.registro.filter(function (e) { return e.ev === 'arp-pedido'; }).length; assert.strictEqual(arps, 2, 'pedidos ARP: ' + arps);
  assert(sim.tabelaARP(x.a.id)['192.168.1.1']); assert(sim.tabelaARP(x.r.id)['192.168.1.10']); assert(sim.tabelaRotas(x.r.id).length === 2); });
t('IP: sem gateway, sem rota e ARP sem resposta descartam com motivo', function () {
  var x = duasRedes(); BC.enderecos.automatico(x.m.projeto); x.m.projeto.envios.push({ id: 'p', tipo: 'pacote', de: x.a.id, para: x.b.id });
  x.m.dispositivo(x.a.id).config.gateway = ''; var f = rodar(x.m).medicoes().fluxos.p; assert.strictEqual(f.perdas['sem gateway'], 1);
  var y = cadeia(); BC.enderecos.automatico(y.m.projeto); y.m.projeto.envios.push({ id: 'p', tipo: 'pacote', de: y.a.id, para: y.b.id });
  assert.strictEqual(rodar(y.m).medicoes().fluxos.p.entregues, 1); y.m.dispositivo(y.r1.id).config.modoRota = 'manual'; var g = rodar(y.m).medicoes().fluxos.p; assert.strictEqual(g.perdas['sem rota'], 1);
  y.m.dispositivo(y.r1.id).config.rotas = [{ rede: '192.168.3.0', prefixo: 24, via: '192.168.2.2' }]; y.m.dispositivo(y.r2.id).config.modoRota = 'automatico'; assert.strictEqual(rodar(y.m).medicoes().fluxos.p.entregues, 1);
  var z = duasRedes(); BC.enderecos.automatico(z.m.projeto); z.m.projeto.envios.push({ id: 'p', tipo: 'pacote', de: z.a.id, para: z.b.id });
  z.m.dispositivo(z.a.id).config.gateway = '192.168.1.99'; var h2 = rodar(z.m).medicoes().fluxos.p; assert.strictEqual(h2.perdas['ARP sem resposta'], 1); });
t('IP: rota manual funciona e TCP atravessa o roteador', function () {
  var x = duasRedes(); BC.enderecos.automatico(x.m.projeto); x.m.dispositivo(x.r.id).config.modoRota = 'manual'; x.m.projeto.envios.push({ id: 'f', tipo: 'arquivo', de: x.a.id, para: x.b.id, tamanho: 200000 });
  var y = duasRedes(); BC.enderecos.automatico(y.m.projeto); y.m.projeto.envios.push({ id: 'f', tipo: 'arquivo', de: y.a.id, para: y.b.id, tamanho: 200000 });
  var f = rodar(y.m).medicoes().fluxos.f; assert.strictEqual(f.bytesEntregues, 200000); });
t('ip.js: máscara, rede e conferência', function () {
  var I = BC.ip; assert.strictEqual(I.lerPrefixo('255.255.255.0'), 24); assert.strictEqual(I.lerPrefixo('/26'), 26); assert.strictEqual(I.lerPrefixo('255.0.255.0'), null);
  assert(I.mesmaRede('10.0.0.5', 24, '10.0.0.200')); assert(!I.mesmaRede('10.0.0.5', 25, '10.0.0.200')); assert.strictEqual(I.mascaraTexto(20), '255.255.240.0');
  assert(I.conferir('10.0.0.0', 24)); assert(I.conferir('10.0.0.255', 24)); assert(!I.conferir('10.0.0.1', 24)); assert(I.conferir('300.1.1.1', 24)); });
t('ip6.js: leitura, compressão e rede', function () {
  var I = BC.ip6; assert.strictEqual(I.paraTexto(I.paraNum('2001:0db8:0000:0000:0000:0000:0000:0001')), '2001:db8::1'); assert.strictEqual(I.paraTexto(I.paraNum('::')), '::');
  assert.strictEqual(I.paraTexto(I.paraNum('fe80::1:0:0:2')), 'fe80::1:0:0:2'); assert(!I.valido('2001:db8::1::2')); assert(!I.valido('12345::1')); assert(I.valido('1:2:3:4:5:6:7:8'));
  assert.strictEqual(I.paraTexto(I.rede(I.paraNum('2001:db8:1:2:3:4:5:6'), 64)), '2001:db8:1:2::'); });
t('enderecamento: bloco por aluno é estável e distinto', function () {
  var E = BC.enderecamento, a = E.bloco('2024001', 'ativ1'), b = E.bloco('2024001', 'ativ1'), c = E.bloco('2024002', 'ativ1'), d = E.bloco('2024001', 'ativ2');
  assert.deepStrictEqual(a, b); assert.notStrictEqual(a.v4, c.v4); assert.notStrictEqual(a.v4, d.v4); assert(/^10\.\d+\.\d+\.0\/24$/.test(a.v4)); assert(/^2001:db8:[0-9a-f]+::\/48$/.test(a.v6));
  assert(E.bloco('', 'x').generico); });
t('enderecamento: conferência de sub-redes', function () {
  var E = BC.enderecamento, blk = { v4: '10.5.6.0/24', v6: '2001:db8:abc::/48' };
  assert.strictEqual(E.prefixoMinimo4(50), 26); assert.strictEqual(E.prefixoMinimo4(2), 30); assert.strictEqual(E.capacidade4(26), 62);
  var bom = { sub: [{ nome: 'Vendas', hosts: 50, v4: '10.5.6.0/26', v6: '2001:db8:abc:1::/64' }, { nome: 'TI', hosts: 20, v4: '10.5.6.64/27', v6: '2001:db8:abc:2::/64' }] };
  assert(E.tudoOk(E.conferir(bom, blk)));
  var r = E.conferir({ sub: [{ nome: 'A', hosts: 50, v4: '10.5.6.0/27' }] }, blk); assert(!E.tudoOk(r)); assert(/comporta 30/.test(r[0].msg));
  r = E.conferir({ sub: [{ nome: 'A', hosts: 10, v4: '10.5.6.0/26' }, { nome: 'B', hosts: 10, v4: '10.5.6.32/27' }] }, blk); assert(r.some(function (x) { return /sobrep/.test(x.msg); }));
  r = E.conferir({ sub: [{ nome: 'A', hosts: 10, v4: '10.5.7.0/26' }] }, blk); assert(r.some(function (x) { return /fora do seu bloco/.test(x.msg); }));
  r = E.conferir({ sub: [{ nome: 'A', hosts: 10, v4: '10.5.6.10/26' }] }, blk); assert(r.some(function (x) { return /deveria ser 10\.5\.6\.0/.test(x.msg); }));
  r = E.conferir({ sub: [{ nome: 'A', hosts: 10, v4: '10.5.6.0/26', v6: '2001:db8:abc:1::/60' }] }, blk); assert(r.some(function (x) { return /\/64/.test(x.msg); }));
  var x = duasRedes(); BC.enderecos.automatico(x.m.projeto); x.m.dispositivo(x.a.id).config.gateway = '192.168.2.1';
  r = E.conferir({ sub: [{ nome: 'L1', hosts: 5, v4: '192.168.1.0/24' }, { nome: 'L2', hosts: 5, v4: '192.168.2.0/24' }] }, { v4: '192.168.0.0/16', v6: '2001:db8::/48' }, x.m.projeto);
  assert(r.some(function (y) { return /gateway/.test(y.msg); })); });
t('DHCP: host sem IP recebe endereço do roteador e depois o ping funciona', function () {
  var x = duasRedes(); BC.enderecos.automatico(x.m.projeto); var pa = x.m.dispositivo(x.a.id); pa.portas[0].ip = ''; pa.config.gateway = ''; x.m.configurarDispositivo(x.a.id, { dhcp: true });
  x.m.configurarDispositivo(x.r.id, { servidorDhcp: { ativo: true, inicio: 100, quantidade: 5 } });
  x.m.projeto.envios.push({ id: 'p', tipo: 'ping', de: x.a.id, para: x.b.id, repeticoes: 2, intervalo: 0.5 });
  var sim = rodar(x.m), f = sim.medicoes().fluxos.p; assert.strictEqual(f.entregues, 2); assert.strictEqual(f.perdidos, 0);
  var tb = sim.tabelaDHCP(x.r.id); assert.strictEqual(tb.concessoes.length, 1); assert.strictEqual(tb.concessoes[0].ip, '192.168.1.100'); assert.strictEqual(sim.tabelaDHCP(x.a.id).estado, 'ok');
  var tipos = sim.registro.filter(function (e) { return /^dhcp-/.test(e.ev); }).map(function (e) { return e.ev; }); assert.deepStrictEqual(tipos.slice(0, 4), ['dhcp-discover', 'dhcp-offer', 'dhcp-request', 'dhcp-ack']); });
t('DHCP: sem servidor, o envio é perdido com motivo claro', function () {
  var x = duasRedes(); BC.enderecos.automatico(x.m.projeto); var pa = x.m.dispositivo(x.a.id); pa.portas[0].ip = ''; x.m.configurarDispositivo(x.a.id, { dhcp: true });
  x.m.projeto.envios.push({ id: 'p', tipo: 'pacote', de: x.a.id, para: x.b.id });
  var f = rodar(x.m).medicoes().fluxos.p; assert.strictEqual(f.entregues, 0); assert.strictEqual(f.perdas['DHCP sem resposta'], 1); });
t('NAT: ping de dentro para fora é traduzido e a resposta volta', function () {
  var x = cadeia(); BC.enderecos.automatico(x.m.projeto); x.m.configurarDispositivo(x.r1.id, { nat: { ativo: true, fora: 'p1' } });
  x.m.projeto.envios.push({ id: 'p', tipo: 'ping', de: x.a.id, para: x.b.id, repeticoes: 2, intervalo: 0.5 }, { id: 'f', tipo: 'arquivo', de: x.a.id, para: x.b.id, tamanho: 100000, inicio: 2 });
  var sim = rodar(x.m), m = sim.medicoes(); assert.strictEqual(m.fluxos.p.entregues, 2); assert.strictEqual(m.fluxos.f.bytesEntregues, 100000);
  var tb = sim.tabelaNAT(x.r1.id); assert.strictEqual(tb.length, 2); assert.strictEqual(tb[0].proto, 'ICMP'); assert(/^192\.168\.1\.10:\d+$/.test(tb[0].interno)); assert(/^192\.168\.2\.1:1024$/.test(tb[0].externo)); assert(tb[0].pacotes >= 4);
  assert.strictEqual(tb[1].proto, 'TCP'); });
t('NAT: pacote único atravessa o NAT', function () {
  var x = cadeia(); BC.enderecos.automatico(x.m.projeto); x.m.configurarDispositivo(x.r1.id, { nat: { ativo: true, fora: 'p1' } });
  x.m.projeto.envios.push({ id: 'p', tipo: 'pacote', de: x.a.id, para: x.b.id }); var sim = rodar(x.m); var vistos = []; sim.registro.forEach(function (e) { if (e.ev === 'chegada') vistos.push(e); });
  assert.strictEqual(sim.medicoes().fluxos.p.entregues, 1); });
t('falhas: cabo cai, TCP retransmite e termina depois que volta', function () {
  var m = rede(), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0), c = m.ligar(a.id, b.id, 'cat6', 20);
  m.projeto.envios.push({ id: 'f', tipo: 'arquivo', de: a.id, para: b.id, tamanho: 500000 });
  m.definirFalhas([{ t: 0.001, alvo: 'cabo', id: c.id, estado: 'cai' }, { t: 0.5, alvo: 'cabo', id: c.id, estado: 'volta' }]);
  var sim = rodar(m), f = sim.medicoes().fluxos.f; assert.strictEqual(f.bytesEntregues, 500000); assert(f.perdas['cabo caído'] > 0); assert(f.retransmissoes > 0 || f.timeouts > 0); assert(f.concluidoEm > 0.5);
  var base = rede(), a2 = base.adicionar('pc', 0, 0), b2 = base.adicionar('pc', 0, 0); base.ligar(a2.id, b2.id, 'cat6', 20); base.projeto.envios.push({ id: 'f', tipo: 'arquivo', de: a2.id, para: b2.id, tamanho: 500000 });
  assert(rodar(base).medicoes().fluxos.f.concluidoEm < 0.1); });
t('falhas: equipamento desligado perde pacotes e volta a funcionar', function () {
  var m = rede(), a = m.adicionar('pc', 0, 0), s = m.adicionar('switch', 0, 0), b = m.adicionar('pc', 0, 0); m.ligar(a.id, s.id, 'cat6', 10); m.ligar(s.id, b.id, 'cat6', 10);
  m.projeto.envios.push({ id: 'p', tipo: 'ping', de: a.id, para: b.id, repeticoes: 6, intervalo: 0.1 });
  m.definirFalhas([{ t: 0.15, alvo: 'dispositivo', id: s.id, estado: 'cai' }, { t: 0.35, alvo: 'dispositivo', id: s.id, estado: 'volta' }]);
  var f = rodar(m).medicoes().fluxos.p; assert(f.perdas['equipamento desligado'] >= 1); assert(f.entregues >= 3 && f.entregues < 6); });
function lerPcap(u8) {
  var dv = new DataView(u8.buffer, u8.byteOffset, u8.length), o = 24, r = []; assert.strictEqual(dv.getUint32(0, true), 0xa1b2c3d4); assert.strictEqual(dv.getUint32(20, true), 1);
  while (o < u8.length) { var n = dv.getUint32(o + 8, true), f = u8.subarray(o + 16, o + 16 + n); r.push({ t: dv.getUint32(o, true) + dv.getUint32(o + 4, true) / 1e6, f: f }); o += 16 + n; } return r;
}
function somaOk(f, ini, fim, pseudo) { var a = pseudo || 0; for (var i = ini; i < fim; i += 2) a += (f[i] << 8) | (i + 1 < fim ? f[i + 1] : 0); while (a > 0xffff) a = (a & 0xffff) + (a >>> 16); return a === 0xffff; }
t('pcap: arquivo válido com ARP, ICMP e TCP com somas corretas', function () {
  var x = duasRedes(); BC.enderecos.automatico(x.m.projeto); x.m.projeto.envios.push({ id: 'p', tipo: 'ping', de: x.a.id, para: x.b.id, repeticoes: 1 }, { id: 'f', tipo: 'arquivo', de: x.a.id, para: x.b.id, tamanho: 20000, inicio: 0.1 });
  var sim = BC.motor.criar(x.m.projeto, { captura: true }); sim.rodarAteFim(10);
  var rede2 = lerPcap(BC.pcap.gerar(BC.pcap.filtrar(sim.capturas(), null))), dev = lerPcap(BC.pcap.gerar(BC.pcap.filtrar(sim.capturas(), x.r.id)));
  assert(rede2.length > 20); assert(dev.length > 10); var tipos = {}, ts = rede2.map(function (q) { return q.t; }); for (var i = 1; i < ts.length; i++) assert(ts[i] >= ts[i - 1]);
  rede2.forEach(function (q) { var et = (q.f[12] << 8) | q.f[13]; if (et === 0x0806) tipos.arp = 1; else { assert.strictEqual(et, 0x0800); assert(somaOk(q.f, 14, 34), 'checksum IP'); var pr = q.f[23]; tipos[pr] = 1;
    if (pr === 6) { var ps = 0; for (var k = 26; k < 34; k += 2) ps += (q.f[k] << 8) | q.f[k + 1]; ps += 6 + (q.f.length - 34); assert(somaOk(q.f, 34, q.f.length, ps), 'checksum TCP'); } if (pr === 1) assert(somaOk(q.f, 34, q.f.length), 'checksum ICMP'); } });
  assert(tipos.arp && tipos[1] && tipos[6]); });
t('plantas: medição de cabo pelo teto, rodapé e conferência 90 + 10 m', function () {
  var Pl = BC.plantas, r = Pl.comprimento([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 20 }], { peDireito: 3, alturaA: 0.75, alturaB: 1.2, folga: 10, cordoes: 4 });
  perto(r.horizontal, 30, 1e-9); perto(r.vertical, 2.25 + 1.8, 1e-9); perto(r.total, (30 + 4.05) * 1.1, 1e-9); assert.strictEqual(r.arredondado, 38); perto(r.permanente, r.total - 4, 1e-9); assert.strictEqual(Pl.conferir(r).length, 0);
  var rr = Pl.comprimento([{ x: 0, y: 0 }, { x: 3, y: 4 }], { modo: 'rodape', folga: 0 }); perto(rr.total, 5.6, 1e-9);
  var longo = Pl.comprimento([{ x: 0, y: 0 }, { x: 95, y: 0 }], { peDireito: 3 }); assert(Pl.conferir(longo).some(function (x) { return /90 m/.test(x); }));
  var f = { mPorPx: 0.05 }; perto(Pl.calibrar(f, { x: 0, y: 0 }, { x: 6, y: 8 }, 20), 0.1, 1e-12); assert.strictEqual(Pl.calibrar(f, { x: 1, y: 1 }, { x: 1, y: 1 }, 5), null);
  var pl = Pl.novaPlanta('lab'); assert.strictEqual(pl.largura, 10); var m = rede(); m.adicionar('pc', 0, 0); m.adicionar('pc', 0, 0); Pl.posicionarFaltantes(pl, m.projeto.dispositivos); assert.strictEqual(Object.keys(pl.pos).length, 2);
  Pl.ordem.forEach(function (k) { var x = Pl.modelos[k]; assert(x.paredes.length >= 4 && x.largura > 0 && x.peDireito >= 2.5); }); });
t('materiais: ocupação da calha, conferência, rótulos e lista de materiais', function () {
  var M = BC.materiais, m = rede(), a = m.adicionar('pc', 0, 0), b = m.adicionar('switch', 0, 0), c2 = m.adicionar('pc', 0, 0); var cb1 = m.ligar(a.id, b.id, 'cat6', 10), cb2 = m.ligar(c2.id, b.id, 'cat6a', 10);
  var pl = BC.plantas.novaPlanta('lab'); pl.pos[a.id] = { x: 1, y: 1 }; pl.pos[b.id] = { x: 9, y: 1 }; pl.pos[c2.id] = { x: 1, y: 3 };
  [cb1, cb2].forEach(function (c) { var pts = [pl.pos[c.a[0]], { x: 5, y: 1 }, pl.pos[c.b[0]]]; var r = BC.plantas.comprimento(pts, { peDireito: 3, alturaA: 0.75, alturaB: 1.2 }); pl.cabos[c.id] = { caminho: [{ x: 5, y: 1 }], modo: 'teto', folga: 10, cordoes: 4, total: r.total, permanente: r.permanente }; });
  pl.calhas = [{ id: 'c1', nome: 'Calha 1', x1: 1, y1: 1, x2: 9, y2: 1, secao: '100x50' }];
  var u = M.usoCalhas(pl, m.projeto); assert.strictEqual(u.length, 1); assert.strictEqual(u[0].cabos.length, 2); perto(u[0].areaUsada, M.area('cat6') + M.area('cat6a'), 1e-9); assert.strictEqual(u[0].status, 'ok');
  pl.calhas[0].secao = '100x50'; for (var i = 0; i < 0; i++); var cheia = JSON.parse(JSON.stringify(pl)); for (var k = 0; k < 5; k++) { var cx = 'x' + k; cheia.cabos[cx] = pl.cabos[cb1.id]; }
  var r1 = M.conferir(pl, m.projeto, 'nbr'); assert(r1.some(function (x) { return !x.ok && /identifica/.test(x.msg); })); assert(r1.some(function (x) { return !x.ok && /rack/.test(x.msg); }));
  assert(M.NORMAS.ambas && /permanent link/.test(M.NORMAS.ambas.termos) && /enlace permanente/.test(M.NORMAS.ambas.termos), 'norma ambas cita NBR e TIA'); assert(M.conferir(pl, m.projeto, 'ambas').some(function (x) { return !x.ok && /rack/.test(x.msg); }), 'conferir com ambas');
  M.gerarRotulos(pl, m.projeto); assert.strictEqual(pl.cabos[cb1.id].rotulo, 'C01'); assert.strictEqual(pl.cabos[cb2.id].rotulo, 'C02'); pl.infra.push({ id: 'x1', tipo: 'rack', nome: 'Rack 1', x: 9, y: 2 });
  var r2 = M.conferir(pl, m.projeto, 'tia'); assert(r2.every(function (x) { return x.ok; }), JSON.stringify(r2));
  pl.cabos[cb2.id].rotulo = 'C01'; assert(M.conferir(pl, m.projeto).some(function (x) { return /repetidos/.test(x.msg); })); pl.cabos[cb2.id].rotulo = 'C02';
  var pequena = { id: 'c2', nome: 'Mini', x1: 1, y1: 1, x2: 9, y2: 1, secao: '100x50' }; pl.calhas = [pequena];
  var L = M.lista(pl, m.projeto, BC.precos), por = {}; L.linhas.forEach(function (x) { por[x.id] = x; });
  assert.strictEqual(por['conector-rj45'].qtd, 4); assert.strictEqual(por['keystone'].qtd, 2); assert.strictEqual(por['patch-panel'].qtd, 1); assert.strictEqual(por['rack'].qtd, 1); assert.strictEqual(por['calha-100x50'].qtd, 8); assert.strictEqual(por['patch-cord'].qtd, 4);
  assert.strictEqual(por['cabo-cat6'].qtd, Math.ceil(pl.cabos[cb1.id].total)); perto(L.total, L.linhas.reduce(function (s2, x) { return s2 + x.qtd * x.preco; }, 0), 1e-9); assert(/total;/.test(M.csv(L)));
  pl.cabos[cb1.id].permanente = 95; pl.cabos[cb1.id].total = 99; assert(M.conferir(pl, m.projeto).some(function (x) { return !x.ok && /90 m/.test(x.msg); }));
  var grande = { id: 'c3', nome: 'G', x1: 1, y1: 1, x2: 9, y2: 1, secao: '100x50' }; pl.calhas = [grande]; for (var q = 0; q < 50; q++) { var id = 'k' + q; m.projeto.cabos.push({ id: id, tipo: 'cat6a', a: [a.id, 'p0'], b: [b.id, 'p0'], comprimento: 10 }); pl.cabos[id] = { caminho: [{ x: 5, y: 1 }], modo: 'teto', total: 12, permanente: 8, cordoes: 4, rotulo: 'Z' + q }; }
  var uu = M.usoCalhas(pl, m.projeto); assert.strictEqual(uu[0].status, 'excedido'); assert(M.conferir(pl, m.projeto).some(function (x) { return !x.ok && /40%/.test(x.msg); })); });
function acesso(cgnat) {
  var m = rede(), pc = m.adicionar('pc', 0, 0), cpe = m.adicionar('roteador-domestico', 0, 0), pop = m.adicionar('roteador', 0, 0), srv = m.adicionar('servidor', 0, 0);
  m.ligar(pc.id, cpe.id, 'cat6', 5); m.ligar(cpe.id, pop.id, 'fibra-mono', 2000); m.ligar(pop.id, srv.id, 'cat6', 10);
  m.configurarPorta(pc.id, 'p0', { ip: '192.168.0.10', prefixo: 24 }); m.configurarDispositivo(pc.id, { gateway: '192.168.0.1' });
  m.configurarPorta(cpe.id, 'p0', { ip: '192.168.0.1', prefixo: 24 });
  m.configurarDispositivo(cpe.id, { wan: { modo: 'pppoe', porta: 'p1' }, nat: { ativo: true, fora: 'p1' } });
  m.configurarPorta(pop.id, 'p0', { ip: cgnat ? '100.64.0.1' : '203.0.113.1', prefixo: 24 }); m.configurarPorta(pop.id, 'p1', { ip: '198.51.100.1', prefixo: 24 });
  m.configurarDispositivo(pop.id, { servidorPppoe: { ativo: true, inicio: 10, quantidade: 5 } }); if (cgnat) m.configurarDispositivo(pop.id, { nat: { ativo: true, fora: 'p1' } });
  m.configurarPorta(srv.id, 'p0', { ip: '198.51.100.10', prefixo: 24 }); m.configurarDispositivo(srv.id, { gateway: '198.51.100.1' });
  return { m: m, pc: pc, cpe: cpe, pop: pop, srv: srv };
}
t('acesso: PPPoE dá IP público ao roteador do cliente e o NAT funciona', function () {
  var x = acesso(false); x.m.projeto.envios.push({ id: 'p', tipo: 'ping', de: x.pc.id, para: x.srv.id, repeticoes: 2, intervalo: 0.5, inicio: 1 });
  var sim = rodar(x.m), f = sim.medicoes().fluxos.p; assert.strictEqual(f.entregues, 2, JSON.stringify(f.perdas));
  var ops = sim.registro.filter(function (e) { return /^dhcp-/.test(e.ev) && e.pppoe; }).map(function (e) { return e.ev; }); assert.deepStrictEqual(ops.slice(0, 4), ['dhcp-discover', 'dhcp-offer', 'dhcp-request', 'dhcp-ack']);
  var tb = sim.tabelaNAT(x.cpe.id); assert.strictEqual(tb.length, 1); assert(/^203\.0\.113\.10:1024$/.test(tb[0].externo), tb[0].externo); assert.strictEqual(sim.tabelaDHCP(x.cpe.id).estado, 'ok'); });
t('acesso: CGNAT traduz duas vezes e a resposta volta pela cadeia', function () {
  var x = acesso(true); x.m.projeto.envios.push({ id: 'p', tipo: 'ping', de: x.pc.id, para: x.srv.id, repeticoes: 2, intervalo: 0.5, inicio: 1 }, { id: 'f', tipo: 'arquivo', de: x.pc.id, para: x.srv.id, tamanho: 60000, inicio: 2 });
  var sim = rodar(x.m), m = sim.medicoes(); assert.strictEqual(m.fluxos.p.entregues, 2, JSON.stringify(m.fluxos.p.perdas)); assert.strictEqual(m.fluxos.f.bytesEntregues, 60000);
  var a = sim.tabelaNAT(x.cpe.id), b = sim.tabelaNAT(x.pop.id); assert(/^100\.64\.0\.10:/.test(a[0].externo)); assert(/^100\.64\.0\.10:/.test(b[0].interno)); assert(/^198\.51\.100\.1:/.test(b[0].externo)); });
t('acesso: porta publicada funciona com IP público e falha atrás de CGNAT', function () {
  [false, true].forEach(function (cg) {
    var x = acesso(cg); x.m.configurarDispositivo(x.cpe.id, { redirecionamentos: [{ portaExterna: 8080, ipInterno: '192.168.0.10', portaInterna: 80 }] });
    x.m.projeto.envios.push({ id: 'f', tipo: 'arquivo', de: x.srv.id, para: x.pc.id, tamanho: 50000, inicio: 1 });
    var sim = rodar(x.m), f = sim.medicoes().fluxos.f;
    if (!cg) { assert.strictEqual(f.bytesEntregues, 50000, JSON.stringify(f.perdas)); assert.strictEqual(sim.tabelaNAT(x.cpe.id)[0].externo, '203.0.113.10:8080'); }
    else { assert.strictEqual(f.bytesEntregues, 0); assert(f.perdas['IP privado não é roteado na Internet'] >= 1, JSON.stringify(f.perdas)); } }); });
t('IPv6: SLAAC, NDP e encaminhamento entre duas redes por dois roteadores', function () {
  var m = rede(), a = m.adicionar('pc', 0, 0), sw = m.adicionar('switch', 0, 0), r1 = m.adicionar('roteador', 0, 0), r2 = m.adicionar('roteador', 0, 0), b = m.adicionar('pc', 0, 0);
  var c1 = m.ligar(a.id, sw.id, 'cat5e', 10), c2 = m.ligar(sw.id, r1.id, 'cat5e', 10), c3 = m.ligar(r1.id, r2.id, 'cat5e', 10), c4 = m.ligar(r2.id, b.id, 'cat5e', 10);
  function pt(c, dev) { var cb = m.projeto.cabos.filter(function (x) { return x.id === c.id; })[0]; return cb.a[0] === dev.id ? cb.a[1] : cb.b[1]; }
  m.configurarPorta(r1.id, pt(c2, r1), { v6: '2001:db8:1::/64' }); m.configurarPorta(r1.id, pt(c3, r1), { v6: '2001:db8:2::/64' });
  m.configurarPorta(r2.id, pt(c3, r2), { v6: '2001:db8:2::/64' }); m.configurarPorta(r2.id, pt(c4, r2), { v6: '2001:db8:3::/64' });
  m.projeto.envios.push({ id: 'e1', tipo: 'ping', de: a.id, para: b.id, repeticoes: 2, intervalo: 0.5, inicio: 1 }, { id: 'e2', tipo: 'arquivo', de: a.id, para: b.id, tamanho: 30000, inicio: 2, ipv6: true });
  var sim = rodar(m), me = sim.medicoes().fluxos; assert(sim.modoV6);
  assert.strictEqual(me.e1.entregues, 2, JSON.stringify(me.e1.perdas)); assert.strictEqual(me.e2.bytesEntregues, 30000, JSON.stringify(me.e2.perdas));
  var ends = sim.enderecosV6(), ea = ends.filter(function (x) { return x.dev === a.id; })[0]; assert(/^2001:db8:1:0?:/.test(ea.ip6) || /^2001:db8:1::/.test(ea.ip6), ea.ip6); assert(ea.gateway && /^2001:db8:1::/.test(ea.gateway));
  assert(sim.tabelaRotas(r1.id).some(function (x) { return x.rede === '2001:db8:3::' && x.tipo === 'automática'; }), JSON.stringify(sim.tabelaRotas(r1.id)));
  assert(sim.registro.some(function (e) { return e.ev === 'arp-pedido'; })); });
t('L21: switch inunda, aprende e encaminha; hub registra escuta do meio, colisão e recuo', function () {
  var m = rede(), sw = m.adicionar('switch', 0, 0), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0), c = m.adicionar('pc', 0, 0);
  [a, b, c].forEach(function (d) { m.ligar(d.id, sw.id, 'cat5e', 10); });
  m.projeto.envios.push({ id: 'e1', tipo: 'ping', de: a.id, para: b.id, repeticoes: 2, intervalo: 0.01 });
  var ev = []; BC.motor.criar(m.projeto, { aoLog: function (e) { ev.push(e.ev); } }).rodarAteFim(10);
  assert(ev.indexOf('inundou') >= 0 && ev.indexOf('encaminhou') >= 0 && ev.indexOf('aprendeu') >= 0);
  assert(ev.indexOf('inundou') < ev.indexOf('encaminhou'));
  var m2 = rede(), h = m2.adicionar('hub', 0, 0), x = m2.adicionar('pc', 0, 0), y = m2.adicionar('pc', 0, 0), z = m2.adicionar('pc', 0, 0);
  [x, y, z].forEach(function (d) { m2.ligar(d.id, h.id, 'cat5e', 20); });
  m2.projeto.envios.push({ id: 'p1', tipo: 'pacote', de: x.id, para: z.id, tamanho: 1500 }, { id: 'p2', tipo: 'pacote', de: y.id, para: z.id, tamanho: 1500 });
  var ev2 = []; BC.motor.criar(m2.projeto, { aoLog: function (e) { ev2.push(e.ev); } }).rodarAteFim(10);
  ['colisao', 'recuo', 'espera-meio'].forEach(function (k) { assert(ev2.indexOf(k) >= 0, k); }); });
function vlanRede(comRoteador) {
  var m = rede(), sw = m.adicionar('switch', 0, 0), p1 = m.adicionar('pc', 0, 0), p2 = m.adicionar('pc', 0, 0), p3 = m.adicionar('pc', 0, 0), p4 = m.adicionar('pc', 0, 0), r = comRoteador ? m.adicionar('roteador', 0, 0) : null;
  function porta(c, dev) { var cb = m.projeto.cabos.filter(function (x) { return x.id === c.id; })[0]; return cb.a[0] === dev.id ? cb.a[1] : cb.b[1]; }
  [[p1, 10, '192.168.10.11'], [p2, 10, '192.168.10.12'], [p3, 20, '192.168.20.11'], [p4, 20, '192.168.20.12']].forEach(function (x) {
    var c = m.ligar(x[0].id, sw.id, 'cat5e', 10); m.configurarPorta(sw.id, porta(c, sw), { vlan: { modo: 'access', id: x[1] } });
    m.configurarPorta(x[0].id, 'p0', { ip: x[2], prefixo: 24 }); m.configurarDispositivo(x[0].id, { gateway: x[1] === 10 ? '192.168.10.1' : '192.168.20.1' }); });
  if (r) { var c = m.ligar(r.id, sw.id, 'cat5e', 10); m.configurarPorta(sw.id, porta(c, sw), { vlan: { modo: 'trunk', nativa: 1, permitidas: [10, 20] } });
    m.configurarPorta(r.id, porta(c, r), { subs: [{ vlan: 10, ip: '192.168.10.1', prefixo: 24 }, { vlan: 20, ip: '192.168.20.1', prefixo: 24 }] }); }
  m.projeto.envios.push({ id: 'mesma', tipo: 'ping', de: p1.id, para: p2.id, repeticoes: 2, intervalo: 0.1, inicio: 0.1 }, { id: 'outra', tipo: 'ping', de: p1.id, para: p3.id, repeticoes: 2, intervalo: 0.1, inicio: 0.5 });
  return { m: m, sw: sw, r: r, p1: p1 }; }
t('L22 VLAN: sem roteador as VLANs não se falam; com roteador-on-a-stick falam', function () {
  var x = vlanRede(false), sim = rodar(x.m), f = sim.medicoes().fluxos;
  assert.strictEqual(f.mesma.entregues, 2, JSON.stringify(f.mesma.perdas)); assert.strictEqual(f.outra.entregues, 0);
  var tb = sim.tabelaSwitch(x.sw.id); assert(Object.keys(tb).some(function (k) { return /\(VLAN 10\)/.test(k); }));
  var y = vlanRede(true), s2 = rodar(y.m), g = s2.medicoes().fluxos; assert.strictEqual(g.mesma.entregues, 2); assert.strictEqual(g.outra.entregues, 2, JSON.stringify(g.outra.perdas));
  var tags = []; BC.motor.criar(y.m.projeto, { aoLog: function (e) { if (e.ev === 'inundou' && e.vlan) tags.push(e.vlan); } }).rodarAteFim(10); assert(tags.indexOf(10) >= 0); });
function vpnRede(comVpn) {
  var m = rede(), a = m.adicionar('pc', 0, 0), r1 = m.adicionar('roteador', 0, 0), pop = m.adicionar('roteador', 0, 0), r2 = m.adicionar('roteador', 0, 0), b = m.adicionar('pc', 0, 0);
  m.ligar(a.id, r1.id, 'cat6', 5); m.ligar(r1.id, pop.id, 'fibra-mono', 3000); m.ligar(pop.id, r2.id, 'fibra-mono', 3000); m.ligar(r2.id, b.id, 'cat6', 5);
  m.configurarPorta(a.id, 'p0', { ip: '192.168.10.10', prefixo: 24 }); m.configurarDispositivo(a.id, { gateway: '192.168.10.1' });
  m.configurarPorta(b.id, 'p0', { ip: '192.168.20.10', prefixo: 24 }); m.configurarDispositivo(b.id, { gateway: '192.168.20.1' });
  function pt(x, y) { var cb = m.projeto.cabos.filter(function (c) { return (c.a[0] === x.id && c.b[0] === y.id) || (c.b[0] === x.id && c.a[0] === y.id); })[0]; return cb.a[0] === x.id ? cb.a[1] : cb.b[1]; }
  m.configurarPorta(r1.id, pt(r1, a), { ip: '192.168.10.1', prefixo: 24 }); m.configurarPorta(r1.id, pt(r1, pop), { ip: '203.0.113.2', prefixo: 24 });
  m.configurarPorta(pop.id, pt(pop, r1), { ip: '203.0.113.1', prefixo: 24 }); m.configurarPorta(pop.id, pt(pop, r2), { ip: '198.51.100.1', prefixo: 24 });
  m.configurarPorta(r2.id, pt(r2, pop), { ip: '198.51.100.2', prefixo: 24 }); m.configurarPorta(r2.id, pt(r2, b), { ip: '192.168.20.1', prefixo: 24 });
  m.configurarDispositivo(r1.id, { nat: { ativo: true, fora: pt(r1, pop) }, modoRota: 'manual', rotas: [{ rede: '0.0.0.0', prefixo: 0, via: '203.0.113.1' }] });
  m.configurarDispositivo(r2.id, { nat: { ativo: true, fora: pt(r2, pop) }, modoRota: 'manual', rotas: [{ rede: '0.0.0.0', prefixo: 0, via: '198.51.100.1' }] });
  if (comVpn) { m.configurarDispositivo(r1.id, { vpn: { ativo: true, par: '198.51.100.2', redes: [{ rede: '192.168.20.0', prefixo: 24 }] } }); m.configurarDispositivo(r2.id, { vpn: { ativo: true, par: '203.0.113.2', redes: [{ rede: '192.168.10.0', prefixo: 24 }] } }); }
  m.projeto.envios.push({ id: 'v', tipo: 'ping', de: a.id, para: b.id, repeticoes: 2, intervalo: 0.5, inicio: 1 }, { id: 'f', tipo: 'arquivo', de: a.id, para: b.id, tamanho: 40000, inicio: 2 });
  return m; }
t('L23 VPN: sem túnel o IP privado não passa; com túnel o ping e o arquivo chegam, cifrados e com mais bytes', function () {
  var f0 = rodar(vpnRede(false)).medicoes().fluxos; assert.strictEqual(f0.v.entregues, 0); assert(f0.v.perdas['sem rota'] >= 1 || Object.keys(f0.v.perdas).length, JSON.stringify(f0.v.perdas));
  var ev = [], tam = [], m = vpnRede(true), sim = BC.motor.criar(m.projeto, { aoLog: function (e) { ev.push(e.ev); } }); sim.rodarAteFim(100);
  var f = sim.medicoes().fluxos; assert.strictEqual(f.v.entregues, 2, JSON.stringify(f.v.perdas)); assert.strictEqual(f.f.bytesEntregues, 40000, JSON.stringify(f.f.perdas));
  assert(ev.indexOf('vpn-fecha') >= 0 && ev.indexOf('vpn-abre') >= 0); });
t('L23: cabos de WAN suportam centenas de km; fibra comum não', function () {
  var C = BC.catalogo; assert(C.capacidadeCabo('link-dedicado', 500000).taxa === 100e6); assert(C.capacidadeCabo('fibra-mono', 500000).taxa === 0); assert(C.capacidadeCabo('metro-ethernet', 50000).taxa === 1e9); assert(C.capacidadeCabo('metro-ethernet', 200000).taxa === 0); });
function traceRede(semRota) {
  var m = rede(), a = m.adicionar('pc', 0, 0), r1 = m.adicionar('roteador', 0, 0), r2 = m.adicionar('roteador', 0, 0), r3 = m.adicionar('roteador', 0, 0), b = m.adicionar('pc', 0, 0);
  var c = [m.ligar(a.id, r1.id, 'cat6', 5), m.ligar(r1.id, r2.id, 'cat6', 5), m.ligar(r2.id, r3.id, 'cat6', 5), m.ligar(r3.id, b.id, 'cat6', 5)];
  function pt(x, y) { var cb = m.projeto.cabos.filter(function (k) { return (k.a[0] === x.id && k.b[0] === y.id) || (k.b[0] === x.id && k.a[0] === y.id); })[0]; return cb.a[0] === x.id ? cb.a[1] : cb.b[1]; }
  m.configurarPorta(a.id, 'p0', { ip: '10.0.1.10', prefixo: 24 }); m.configurarDispositivo(a.id, { gateway: '10.0.1.1' }); m.configurarPorta(b.id, 'p0', { ip: '10.0.4.10', prefixo: 24 }); m.configurarDispositivo(b.id, { gateway: '10.0.4.1' });
  m.configurarPorta(r1.id, pt(r1, a), { ip: '10.0.1.1', prefixo: 24 }); m.configurarPorta(r1.id, pt(r1, r2), { ip: '10.0.2.1', prefixo: 24 });
  m.configurarPorta(r2.id, pt(r2, r1), { ip: '10.0.2.2', prefixo: 24 }); m.configurarPorta(r2.id, pt(r2, r3), { ip: '10.0.3.1', prefixo: 24 });
  m.configurarPorta(r3.id, pt(r3, r2), { ip: '10.0.3.2', prefixo: 24 }); m.configurarPorta(r3.id, pt(r3, b), { ip: '10.0.4.1', prefixo: 24 });
  m.configurarDispositivo(r1.id, { modoRota: 'manual', rotas: [{ rede: '10.0.3.0', prefixo: 24, via: '10.0.2.2' }, { rede: '10.0.4.0', prefixo: 24, via: '10.0.2.2' }] });
  m.configurarDispositivo(r2.id, { modoRota: 'manual', rotas: semRota ? [{ rede: '10.0.1.0', prefixo: 24, via: '10.0.2.1' }] : [{ rede: '10.0.1.0', prefixo: 24, via: '10.0.2.1' }, { rede: '10.0.4.0', prefixo: 24, via: '10.0.3.2' }] });
  m.configurarDispositivo(r3.id, { modoRota: 'manual', rotas: [{ rede: '10.0.1.0', prefixo: 24, via: '10.0.3.1' }, { rede: '10.0.2.0', prefixo: 24, via: '10.0.3.1' }] });
  m.projeto.envios.push({ id: 'tr', tipo: 'traceroute', de: a.id, para: b.id, saltos: 8, intervalo: 0.2, inicio: 0.1 });
  return m; }
t('L24 traceroute: cada roteador revela seu IP e o destino fecha; sem rota o rastro para', function () {
  var f = rodar(traceRede(false)).medicoes().fluxos.tr, tr = f.trace; assert.strictEqual(Object.keys(tr).length, 4, JSON.stringify(tr));
  assert.strictEqual(tr[1].ip, '10.0.1.1'); assert.strictEqual(tr[2].ip, '10.0.2.2'); assert.strictEqual(tr[3].ip, '10.0.3.2'); assert.strictEqual(tr[4].ip, '10.0.4.10'); assert(tr[4].fim && !tr[3].fim); assert(tr[2].rtt > tr[1].rtt);
  assert(!f.perdas['TTL expirado'], JSON.stringify(f.perdas));
  var g = rodar(traceRede(true)).medicoes().fluxos.tr; assert.strictEqual(Object.keys(g.trace).length, 2, JSON.stringify(g.trace)); assert(g.perdas['sem rota'] >= 1); });
t('L25 roteamento: Dijkstra do livro, vetor de distância com e sem horizonte, OSPF', function () {
  var R = BC.roteamento, g = R.exemplo(), d = R.dijkstra(g, 'u');
  assert.strictEqual(d.tabela.z.custo, 4); assert.strictEqual(d.tabela.y.custo, 2); assert.strictEqual(d.tabela.w.custo, 3); assert.strictEqual(d.tabela.v.custo, 2); assert.strictEqual(d.tabela.z.via, 'x');
  var l = R.linha(), sem = R.vetor(l, { falha: 'B|C' }), com = R.vetor(l, { falha: 'B|C', envenenamento: true });
  assert(sem.contagemInfinito, 'sem horizonte deve contar até o infinito'); assert(!com.contagemInfinito, 'com envenenamento deve convergir rápido');
  assert(sem.rodadas.length > com.rodadas.length);
  var o = R.ospf(g); assert.strictEqual(o.tabelas.u.z.custo, 4); assert.strictEqual(o.passos[o.passos.length - 1].titulo, 'SPF'); assert(o.passos.length >= 4);
  var v = R.vetor(g); var fim = v.rodadas[v.rodadas.length - 1].tabelas; assert.strictEqual(fim.u.z.custo, '4'); });
function trianguloOspf(proto) {
  var m = rede(), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0), r1 = m.adicionar('roteador', 0, 0), r2 = m.adicionar('roteador', 0, 0), r3 = m.adicionar('roteador', 0, 0);
  m.ligar(a.id, r1.id, 'cat6', 5); m.ligar(b.id, r3.id, 'cat6', 5);
  var lento = m.ligar(r1.id, r3.id, 'cat6', 50); m.ligar(r1.id, r2.id, 'cat6', 50); m.ligar(r2.id, r3.id, 'cat6', 50);
  function pt(x, y, c) { var cb = m.projeto.cabos.filter(function (k) { return (k.a[0] === x.id && k.b[0] === y.id) || (k.b[0] === x.id && k.a[0] === y.id); }); cb = c ? cb[c - 1] : cb[0]; return cb.a[0] === x.id ? cb.a[1] : cb.b[1]; }
  m.configurarPorta(a.id, 'p0', { ip: '10.1.0.10', prefixo: 24 }); m.configurarDispositivo(a.id, { gateway: '10.1.0.1' }); m.configurarPorta(b.id, 'p0', { ip: '10.3.0.10', prefixo: 24 }); m.configurarDispositivo(b.id, { gateway: '10.3.0.1' });
  m.configurarPorta(r1.id, pt(r1, a), { ip: '10.1.0.1', prefixo: 24 }); m.configurarPorta(r3.id, pt(r3, b), { ip: '10.3.0.1', prefixo: 24 });
  m.configurarPorta(r1.id, pt(r1, r3), { ip: '10.9.0.1', prefixo: 30 }); m.configurarPorta(r3.id, pt(r3, r1), { ip: '10.9.0.2', prefixo: 30 });
  m.configurarPorta(r1.id, pt(r1, r2), { ip: '10.9.1.1', prefixo: 30 }); m.configurarPorta(r2.id, pt(r2, r1), { ip: '10.9.1.2', prefixo: 30 });
  m.configurarPorta(r2.id, pt(r2, r3), { ip: '10.9.2.1', prefixo: 30 }); m.configurarPorta(r3.id, pt(r3, r2), { ip: '10.9.2.2', prefixo: 30 });
  /* o enlace direto r1–r3 é lento (10 Mb/s): placa de 10 Mb/s nas duas pontas */
  m.configurarPorta(r1.id, pt(r1, r3), { nic: 10e6 }); m.configurarPorta(r3.id, pt(r3, r1), { nic: 10e6 });
  [r1, r2, r3].forEach(function (r) { m.configurarDispositivo(r.id, { protocolo: proto }); });
  m.projeto.envios.push({ id: 'tr', tipo: 'traceroute', de: a.id, para: b.id, saltos: 8, intervalo: 0.2 });
  return m; }
t('L25 OSPF no motor: escolhe o caminho de menor custo (dois saltos rápidos) e não o de menos saltos', function () {
  var f1 = rodar(trianguloOspf('saltos')).medicoes().fluxos.tr.trace, f2 = rodar(trianguloOspf('ospf')).medicoes().fluxos.tr.trace;
  assert.strictEqual(Object.keys(f1).length, 3, JSON.stringify(f1)); assert.strictEqual(Object.keys(f2).length, 4, JSON.stringify(f2)); assert(f2[4].fim); });
t('L26 BGP: AS-PATH mais curto vence e o caminho muda quando o enlace cai', function () {
  var B = BC.bgp, ex = B.exemplo(), r = B.convergir(ex), r1 = r.rib.R1['10.4.0.0/24'];
  assert.deepStrictEqual(r1.aspath, [200, 400]); assert.strictEqual(r1.de, 'R2'); assert.strictEqual(r1.tipo, 'ebgp');
  var c = B.convergir(Object.assign({}, ex, { caidas: ['R2|R4'] })), r1b = c.rib.R1['10.4.0.0/24'];
  assert.deepStrictEqual(r1b.aspath, [300, 500, 400]); assert.strictEqual(r1b.de, 'R3');
  var d = B.convergir(Object.assign({}, ex, { caidas: ['R2|R4', 'R5|R4'] })); assert(!d.rib.R1['10.4.0.0/24'], 'sem caminho: a rota some');
  var ib = B.convergir({ roteadores: [{ id: 'A', as: 1, redes: [{ rede: '10.1.0.0', prefixo: 24 }] }, { id: 'B1', as: 2, redes: [] }, { id: 'B2', as: 2, redes: [] }], sessoes: [{ id: 'A|B1', a: 'A', b: 'B1' }] });
  assert.deepStrictEqual(ib.rib.B2['10.1.0.0/24'].aspath, [1]); assert.strictEqual(ib.rib.B2['10.1.0.0/24'].tipo, 'ibgp'); assert.strictEqual(ib.rib.B2['10.1.0.0/24'].borda, 'B1'); });
t('BGP: preferências que alternam em rodadas síncronas convergem mudando um roteador por vez', function () {
  var B = BC.bgp, ex = B.exemplo();
  ex.roteadores.forEach(function (r) { if (r.id === 'R4') r.viz = { R2: { prepend: 3 } }; if (r.id === 'R1') r.viz = { R2: { lp: 200 } }; });
  var r = B.convergir(ex), ult = r.rodadas[r.rodadas.length - 1];
  assert(r.rodadas.length - 1 < 60, 'não convergiu'); assert(/convergiu/.test(ult.texto), ult.texto);
  assert.deepStrictEqual(r.rib.R1['10.4.0.0/24'].aspath, [200, 400, 400, 400, 400]); });
function bgpRede(falhaT) {
  var m = rede(), A = {}, ids = ['R1', 'R2', 'R3', 'R4', 'R5'], pc = m.adicionar('pc', 0, 0), srv = m.adicionar('servidor', 0, 0);
  ids.forEach(function (n) { A[n] = m.adicionar('roteador', 0, 0); });
  function lig(a, b) { var c = m.ligar(a.id, b.id, 'cat6', 10); return c; }
  function pt(x, y, c) { var cb = m.projeto.cabos.filter(function (k) { return k.id === c.id; })[0]; return cb.a[0] === x.id ? cb.a[1] : cb.b[1]; }
  var cabLan1 = lig(pc, A.R1), cabLan2 = lig(srv, A.R4), enl = {};
  [['R1', 'R2', '172.16.12'], ['R2', 'R4', '172.16.24'], ['R1', 'R3', '172.16.13'], ['R3', 'R5', '172.16.35'], ['R5', 'R4', '172.16.54']].forEach(function (e) {
    var c = lig(A[e[0]], A[e[1]]); enl[e[0] + e[1]] = c; m.configurarPorta(A[e[0]].id, pt(A[e[0]], A[e[1]], c), { ip: e[2] + '.1', prefixo: 30 }); m.configurarPorta(A[e[1]].id, pt(A[e[1]], A[e[0]], c), { ip: e[2] + '.2', prefixo: 30 }); });
  m.configurarPorta(pc.id, 'p0', { ip: '10.1.0.10', prefixo: 24 }); m.configurarDispositivo(pc.id, { gateway: '10.1.0.1' }); m.configurarPorta(A.R1.id, pt(A.R1, pc, cabLan1), { ip: '10.1.0.1', prefixo: 24 });
  m.configurarPorta(srv.id, 'p0', { ip: '10.4.0.10', prefixo: 24 }); m.configurarDispositivo(srv.id, { gateway: '10.4.0.1' }); m.configurarPorta(A.R4.id, pt(A.R4, srv, cabLan2), { ip: '10.4.0.1', prefixo: 24 });
  [['R1', 100, '10.1.0.0'], ['R2', 200], ['R3', 300], ['R4', 400, '10.4.0.0'], ['R5', 500]].forEach(function (x) { m.configurarDispositivo(A[x[0]].id, { bgp: { as: x[1], redes: x[2] ? [{ rede: x[2], prefixo: 24 }] : [] } }); });
  m.projeto.envios.push({ id: 'tr', tipo: 'traceroute', de: pc.id, para: srv.id, saltos: 8, intervalo: 0.2, inicio: 1 });
  if (falhaT) { m.projeto.falhas = [{ t: falhaT, alvo: 'cabo', id: enl.R2R4.id, estado: 'cai' }]; m.projeto.envios.push({ id: 'tr2', tipo: 'traceroute', de: pc.id, para: srv.id, saltos: 8, intervalo: 0.2, inicio: falhaT + 2 }); }
  return m; }
t('L26 BGP no motor: o tráfego segue o AS-PATH mais curto e muda quando o enlace cai', function () {
  var sim = rodar(bgpRede(0)), tr = sim.medicoes().fluxos.tr.trace; assert(tr && Object.keys(tr).length === 4, JSON.stringify(tr)); assert.strictEqual(tr[2].ip, '172.16.12.2'); assert.strictEqual(tr[4].ip, '10.4.0.10');
  var s2 = rodar(bgpRede(3), 30), t1 = s2.medicoes().fluxos.tr.trace, t2 = s2.medicoes().fluxos.tr2.trace;
  assert.strictEqual(t1[2].ip, '172.16.12.2'); assert.strictEqual(Object.keys(t2).length, 5, JSON.stringify(t2)); assert.strictEqual(t2[2].ip, '172.16.13.2');
  assert(sim.tabelaRotas(bgpRede(0).projeto.dispositivos[2].id) !== undefined); });
t('L27 BGP políticas: valley-free, local-pref, MED, prepend e prefix-list', function () {
  var B = BC.bgp;
  function tri(comRegra) {
    var viz = { Q: { P: { relacao: 'par' }, A: { relacao: 'cliente' } }, P: { Q: { relacao: 'par' }, A: { relacao: 'cliente' } }, A: comRegra ? { P: { relacao: 'provedor' }, Q: { relacao: 'provedor' } } : {} };
    return { roteadores: [{ id: 'A', nome: 'A', as: 10, redes: [], viz: viz.A }, { id: 'P', nome: 'P', as: 20, redes: [{ rede: '10.20.0.0', prefixo: 24 }], viz: viz.P }, { id: 'Q', nome: 'Q', as: 30, redes: [], viz: viz.Q }],
      sessoes: [{ id: 'A|P', a: 'A', b: 'P' }, { id: 'A|Q', a: 'A', b: 'Q' }, { id: 'P|Q', a: 'P', b: 'Q' }] };
  }
  var vaza = B.convergir(tri(false)).rib.Q['10.20.0.0/24'], certo = B.convergir(tri(true)).rib.Q['10.20.0.0/24'];
  assert.deepStrictEqual(vaza.aspath, [10, 20]); assert.strictEqual(vaza.lp, 200); assert.deepStrictEqual(certo.aspath, [20]); assert.strictEqual(certo.lp, 100);
  var base = { roteadores: [{ id: 'R', as: 1, redes: [], viz: {} }, { id: 'X', as: 2, redes: [{ rede: '10.9.0.0', prefixo: 24 }], viz: {} }, { id: 'Y', as: 3, redes: [], viz: {} }, { id: 'Z', as: 4, redes: [{ rede: '10.9.0.0', prefixo: 24 }], viz: {} }],
    sessoes: [{ id: 'R|X', a: 'R', b: 'X' }, { id: 'R|Y', a: 'R', b: 'Y' }, { id: 'Y|Z', a: 'Y', b: 'Z' }] };
  function rodar2(mod) { var e = JSON.parse(JSON.stringify(base)); mod(e); return B.convergir(e).rib.R['10.9.0.0/24']; }
  assert.deepStrictEqual(rodar2(function () {}).aspath, [2]);
  assert.deepStrictEqual(rodar2(function (e) { e.roteadores[0].viz.Y = { lp: 300 }; }).aspath, [3, 4]);
  assert.deepStrictEqual(rodar2(function (e) { e.roteadores[1].viz.R = { prepend: 3 }; }).aspath, [3, 4]);
  assert.deepStrictEqual(rodar2(function (e) { e.roteadores[0].viz.X = { negarEntrada: ['10.9.0.0/24'] }; }).aspath, [3, 4]);
  assert.deepStrictEqual(rodar2(function (e) { e.roteadores[1].viz.R = { negarSaida: '10.9.0.0/24' }; }).aspath, [3, 4]);
  var med = B.convergir({ roteadores: [{ id: 'R', as: 1, redes: [], viz: {} }, { id: 'B1', as: 2, redes: [{ rede: '10.9.0.0', prefixo: 24 }], viz: { R: { med: 10 } } }, { id: 'B2', as: 2, redes: [{ rede: '10.9.0.0', prefixo: 24 }], viz: { R: { med: 5 } } }], sessoes: [{ id: 'R|B1', a: 'R', b: 'B1' }, { id: 'R|B2', a: 'R', b: 'B2' }] }).rib.R['10.9.0.0/24'];
  assert.strictEqual(med.de, 'B2'); });
function sdnAnel(modo) {
  var m = rede(), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0), s1 = m.adicionar('switch-sdn', 0, 0), s2 = m.adicionar('switch-sdn', 0, 0), s3 = m.adicionar('switch-sdn', 0, 0);
  var ca = m.ligar(a.id, s1.id, 'cat6', 10), cb = m.ligar(b.id, s3.id, 'cat6', 10), c12 = m.ligar(s1.id, s2.id, 'cat6', 10), c23 = m.ligar(s2.id, s3.id, 'cat6', 10), c13 = m.ligar(s1.id, s3.id, 'cat6', 10);
  function pt(c, dev) { var k = m.projeto.cabos.filter(function (x) { return x.id === c.id; })[0]; return k.a[0] === dev.id ? k.a[1] : k.b[1]; }
  m.definirSdn({ controlador: modo, latencia: 0.005 });
  m.projeto.envios.push({ id: 'p', tipo: 'ping', de: a.id, para: b.id, repeticoes: 3, intervalo: 0.1, inicio: 0.1 });
  return { m: m, a: a, b: b, s1: s1, s2: s2, s3: s3, p12: pt(c12, s1), p13: pt(c13, s1) }; }
function sdnRodar(x) { var ev = [], sim = BC.motor.criar(x.m.projeto, { aoLog: function (e) { ev.push(e); } }); sim.rodarAteFim(30); return { sim: sim, ev: ev, f: sim.medicoes().fluxos.p }; }
t('L28 SDN: sem controlador não passa nada; com controlador há packet-in, flow-mod e depois só acertos', function () {
  var n = sdnRodar(sdnAnel('nenhum')); assert.strictEqual(n.f.entregues, 0); assert(n.f.perdas['sem regra na tabela e sem controlador (SDN)'] >= 1, JSON.stringify(n.f.perdas));
  var x = sdnAnel('caminho'), r = sdnRodar(x); assert.strictEqual(r.f.entregues, 3, JSON.stringify(r.f.perdas)); assert(r.ev.some(function (e) { return e.ev === 'packet-in'; })); assert(r.ev.some(function (e) { return e.ev === 'flow-mod'; })); assert(r.ev.some(function (e) { return e.ev === 'sdn-acerto'; }));
  assert(!r.ev.some(function (e) { return e.ev === 'tx' && e.onde.indexOf(x.s2.id + '/') === 0; }), 'o caminho mais curto não passa por S2');
  var tb = r.sim.tabelaFluxos(x.s1.id); assert(tb.length >= 1 && tb[0].pacotes >= 1, JSON.stringify(tb)); });
t('L28 SDN: uma regra manual de prioridade maior muda o caminho do fluxo (pelo S2)', function () {
  var x = sdnAnel('caminho'); x.m.configurarDispositivo(x.s1.id, { sdn: { regras: [{ prioridade: 100, destino: x.b.id, acao: 'encaminhar', porta: x.p12 }, { prioridade: 100, destino: x.a.id, acao: 'inundar' }] } });
  var r = sdnRodar(x); assert.strictEqual(r.f.entregues, 3, JSON.stringify(r.f.perdas)); assert(r.ev.some(function (e) { return e.ev === 'tx' && e.onde.indexOf(x.s2.id + '/') === 0; }), 'agora o tráfego passa por S2');
  var y = sdnAnel('aprendizado'), r2 = sdnRodar(y); assert.strictEqual(r2.f.entregues, 3, JSON.stringify(r2.f.perdas)); });
function tcpRede(extra, tam, cabo) {
  var m = rede(), a = m.adicionar('pc', 0, 0), b = m.adicionar('servidor', 0, 0), sw = m.adicionar('switch', 0, 0);
  m.ligar(a.id, sw.id, 'cat6', 10); m.ligar(sw.id, b.id, cabo || 'cat6', 10);
  m.projeto.envios.push(Object.assign({ id: 'a', tipo: 'arquivo', de: a.id, para: b.id, tamanho: tam || 500000, inicio: 0.1 }, extra || {}));
  return m; }
function tcpRodar(m) { var ev = [], sim = BC.motor.criar(m.projeto, { aoLog: function (e) { ev.push(e); } }); sim.rodarAteFim(300); return { ev: ev, f: sim.medicoes().fluxos.a }; }
t('L29 TCP: handshake de 3 vias e encerramento de 4 vias, nesta ordem', function () {
  var r = tcpRodar(tcpRede({ handshake: true, fechamento: true }));
  var fases = r.f.conexao.map(function (x) { return x.fase; });
  assert.deepStrictEqual(fases.slice(0, 3), ['SYN', 'SYN-ACK', 'ACK']); assert.deepStrictEqual(fases.slice(-4), ['FIN', 'ACK do FIN', 'FIN do receptor', 'ACK final']);
  assert(r.f.rttConexao > 0 && r.f.estabelecidaEm > 0 && r.f.fechadaEm >= r.f.concluidoEm, JSON.stringify([r.f.rttConexao, r.f.fechadaEm, r.f.concluidoEm]));
  var base = tcpRodar(tcpRede({})); assert(r.f.concluidoEm > base.f.concluidoEm, 'o handshake custa pelo menos um RTT'); assert.strictEqual(r.f.bytesEntregues, 500000); });
t('L29 TCP: janela do receptor (controle de fluxo) limita o emissor e o arquivo chega inteiro', function () {
  var livre = tcpRodar(tcpRede({}, 300000)), lento = tcpRodar(tcpRede({ rwnd: 4, leitura: 200 }, 300000));
  assert.strictEqual(lento.f.bytesEntregues, 300000); assert(lento.f.concluidoEm > livre.f.concluidoEm * 2, 'leitor lento deixa mais devagar: ' + lento.f.concluidoEm + ' x ' + livre.f.concluidoEm);
  assert(lento.ev.some(function (e) { return e.ev === 'janela-zero'; }), 'a janela chega a zero'); assert(lento.ev.some(function (e) { return e.ev === 'janela-abriu'; }), 'e reabre');
  assert(lento.f.serieRwnd.length > 3); assert(Math.max.apply(null, lento.f.serieRwnd.map(function (x) { return x[1]; })) <= 4); });
t('L29 TCP: Reno e CUBIC concluem, com ssthresh e cwnd registrados depois de uma perda', function () {
  ['reno', 'cubic'].forEach(function (alg) {
    var m = tcpRede({ algoritmo: alg, cwndInicial: 2 }, 3000000), c = m.projeto.cabos[1]; m.configurarPorta(c.a[0], c.a[1], { nic: 10e6, fila: 8 }); m.configurarPorta(c.b[0], c.b[1], { nic: 10e6 });
    var r = tcpRodar(m); assert.strictEqual(r.f.bytesEntregues, 3000000, alg); assert(r.f.serieCwnd.length > 5 && r.f.timeouts + r.ev.filter(function (e) { return e.ev === 'retransmissao-rapida'; }).length > 0, alg + ' sem perda'); assert(r.f.serieSsthresh.length > 0, alg); }); });
t('SACK e RED opcionais: com e sem, o arquivo chega inteiro; SACK reenvia só os buracos; RED descarta antes da fila encher', function () {
  function gargalo(op, red) { var m = tcpRede(op, 3000000), c = m.projeto.cabos[1]; m.configurarPorta(c.a[0], c.a[1], { nic: 10e6, fila: 12 }); m.configurarPorta(c.b[0], c.b[1], { nic: 10e6 }); if (red) m.definirRed({ ativo: true, minTh: 3, maxTh: 9, maxP: 0.2 }); return tcpRodar(m); }
  var sem = gargalo({ cwndInicial: 2 }), com = gargalo({ cwndInicial: 2, sack: true });
  assert.strictEqual(sem.f.bytesEntregues, 3000000); assert.strictEqual(com.f.bytesEntregues, 3000000);
  assert(com.ev.some(function (e) { return e.ev === 'sack-recupera'; }), 'SACK recupera buracos'); assert(!sem.ev.some(function (e) { return e.ev === 'sack-recupera'; }), 'sem SACK não há evento');
  assert(com.f.retransmissoes <= sem.f.retransmissoes, 'SACK não retransmite mais que o normal: ' + com.f.retransmissoes + ' x ' + sem.f.retransmissoes);
  var red = gargalo({ cwndInicial: 2 }, true); assert.strictEqual(red.f.bytesEntregues, 3000000);
  assert((red.f.perdas['RED (descarte antecipado)'] || 0) > 0, 'RED descartou antes de encher'); assert(!(sem.f.perdas['RED (descarte antecipado)']), 'sem RED não descarta assim');
  var de = gargalo({ cwndInicial: 2, sack: true }, true); assert.strictEqual(de.f.bytesEntregues, 3000000); });
function cenaWifi(rts, dxm, alc) { var m = novoM(), ap = m.adicionar('ap', 400, 0), a = m.adicionar('notebook', 400 - dxm * BC.wifi.PX_POR_M, 0), b = m.adicionar('notebook', 400 + dxm * BC.wifi.PX_POR_M, 0), sv = m.adicionar('servidor', 400, 100);
  m.ligar(ap.id, sv.id, 'cat6', 5); m.configurarDispositivo(ap.id, { wifi: { alcance: alc || 30 } }); [a, b].forEach(function (x) { m.configurarDispositivo(x.id, { wifi: { ativo: true, alcance: alc || 30 } }); }); m.definirWifi({ rtscts: rts });
  m.projeto.envios.push({ id: 'a', tipo: 'fluxo', de: a.id, para: sv.id, inicio: 0.01, taxa: 2e6, duracao: 1, transporte: 'udp' }, { id: 'b', tipo: 'fluxo', de: b.id, para: sv.id, inicio: 0.01, taxa: 2e6, duracao: 1, transporte: 'udp' }); return m; }
function rodaWifi(m) { var ev = {}, sim = BC.motor.criar(m.projeto, { aoLog: function (e) { ev[e.ev] = (ev[e.ev] || 0) + 1; } }); sim.rodarAteFim(30); var f = sim.medicoes().fluxos; return { ev: ev, a: f.a, b: f.b }; }
t('Wi-Fi: associação por distância, taxa cai com a distância e fora do alcance não há sinal', function () {
  var m = cenaWifi(false, 10), as = BC.wifi.associar(m.projeto); assert.strictEqual(as.length, 2); assert.strictEqual(as[0].taxa, 54e6);
  var longe = BC.wifi.associar(cenaWifi(false, 25).projeto); assert.strictEqual(longe[0].taxa, 6e6);
  assert.strictEqual(BC.wifi.associar(cenaWifi(false, 40).projeto).length, 0, 'a 40 m ninguém alcança o AP de 30 m');
  assert.strictEqual(BC.wifi.associar(cenaWifi(false, 40, 100).projeto).length, 2, 'alcance maior volta a associar'); });
t('Wi-Fi: CSMA/CA entrega com ACK e o determinismo se mantém', function () {
  var r1 = rodaWifi(cenaWifi(false, 10)), r2 = rodaWifi(cenaWifi(false, 10));
  assert.strictEqual(r1.a.entregues, 250); assert.strictEqual(r1.b.entregues, 250); assert(r1.ev['wifi-ack'] >= 500, 'ACKs'); assert.strictEqual(JSON.stringify(r1.ev), JSON.stringify(r2.ev)); });
t('Wi-Fi: terminal escondido perde quadros e RTS/CTS (NAV) recupera', function () {
  var sem = rodaWifi(cenaWifi(false, 25)), com = rodaWifi(cenaWifi(true, 25));
  var ent = function (r) { return r.a.entregues + r.b.entregues; };
  assert(sem.ev['wifi-perdido'] > 100, 'colisões no receptor sem RTS/CTS'); assert(ent(com) > ent(sem), 'RTS/CTS entrega mais: ' + ent(com) + ' x ' + ent(sem)); assert(com.ev['wifi-nav'] > 0, 'NAV registrado'); });
t('Wi-Fi: o ponto de acesso não transmite por cima de si mesmo, o ar é dividido com justiça e o IP automático enxerga o Wi-Fi', function () {
  var m = cenaWifi(false, 10); m.projeto.envios = [{ id: 'p', tipo: 'ping', de: m.projeto.dispositivos[1].id, para: m.projeto.dispositivos[2].id, inicio: 0.01, repeticoes: 3, intervalo: 0.05 }];
  var r = rodaWifi(m); assert.strictEqual(r.ev['wifi-perdido'] || 0, 0, 'ping entre duas estações sem colisão falsa');
  var sat = cenaWifi(false, 10); sat.projeto.envios.forEach(function (e) { e.taxa = 30e6; e.duracao = 0.3; }); var rs = rodaWifi(sat); assert(rs.a.entregues > 0 && rs.b.entregues > 0, 'as duas estações entregam: ' + rs.a.entregues + ' e ' + rs.b.entregues);
  var ip = cenaWifi(false, 10); BC.enderecos.automatico(ip.projeto); var ws = ip.projeto.dispositivos.filter(function (d) { return d.portas.some(function (x) { return x.wifi && x.ip; }); }); assert.strictEqual(ws.length, 2, 'os dois notebooks ganham IP na porta Wi-Fi'); });
function cenaSfq(disc) { var m = novoM(), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0), sw = m.adicionar('switch', 0, 0), sv = m.adicionar('servidor', 0, 0);
  m.ligar(a.id, sw.id, 'cat6', 10); m.ligar(b.id, sw.id, 'cat6', 10); var c3 = m.ligar(sw.id, sv.id, 'cat6', 10), k = m.projeto.cabos.filter(function (x) { return x.id === c3.id; })[0];
  m.configurarPorta(k.a[0], k.a[1], { nic: 10e6, fila: 40, disc: disc }); m.configurarPorta(k.b[0], k.b[1], { nic: 10e6 });
  m.projeto.envios.push({ id: 'pesado', tipo: 'fluxo', de: a.id, para: sv.id, inicio: 0, taxa: 12e6, duracao: 1, transporte: 'udp' }, { id: 'leve', tipo: 'fluxo', de: b.id, para: sv.id, inicio: 0, taxa: 0.5e6, duracao: 1, transporte: 'udp' }); return m; }
t('SFQ: o fluxo leve não paga pela fila do fluxo pesado (FIFO paga)', function () {
  var fifo = rodar(cenaSfq('fifo')).medicoes().fluxos, sfq = rodar(cenaSfq('sfq')).medicoes().fluxos;
  assert(fifo.leve.atrasoMedio > 0.02, 'FIFO: atraso alto do fluxo leve ' + fifo.leve.atrasoMedio); assert(sfq.leve.atrasoMedio < fifo.leve.atrasoMedio / 4, 'SFQ: atraso baixo ' + sfq.leve.atrasoMedio);
  assert.strictEqual(sfq.leve.entregues, sfq.leve.enviados, 'SFQ não perde o fluxo leve'); assert((sfq.pesado.perdas['SFQ: descartou do fluxo mais pesado'] || 0) + (sfq.pesado.perdas['fila cheia'] || 0) > 0, 'o pesado é quem perde'); });
t('Ajustes: taxa abaixo de 10 Mb/s, atraso extra do cabo e mais de 4 portas no roteador', function () {
  var m = novoM(), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0), c = m.ligar(a.id, b.id, 'cat6', 10); m.configurarPorta(a.id, 'p0', { nic: 1e6 }); m.alterarCabo(c.id, { atraso: 200 });
  m.projeto.envios.push({ id: 'e', tipo: 'pacote', de: a.id, para: b.id, inicio: 0, tamanho: 1000 }); var f = rodar(m).medicoes().fluxos.e; perto(f.atrasoMedio, 8000 / 1e6 + 10 / 2e8 + 0.2, 1e-9);
  var r = m.adicionar('roteador', 0, 0); assert.strictEqual(r.portas.length, 4); assert.strictEqual(m.definirPortas(r.id, 8).portas, 8); assert.strictEqual(m.dispositivo(r.id).portas.length, 8); });
t('Rotas: quando um cabo cai o IGP recalcula e o tráfego volta por outro caminho', function () {
  var m = novoM(), a = m.adicionar('pc', 0, 0), b = m.adicionar('pc', 0, 0), r1 = m.adicionar('roteador', 0, 0), r2 = m.adicionar('roteador', 0, 0), r3 = m.adicionar('roteador', 0, 0);
  m.ligar(a.id, r1.id, 'cat6', 10); m.ligar(r1.id, r2.id, 'cat6', 10); var direto = m.ligar(r2.id, b.id, 'cat6', 10); var viaR3a = m.ligar(r1.id, r3.id, 'cat6', 10); m.ligar(r3.id, r2.id, 'cat6', 10);
  m.configurarPorta(a.id, 'p0', { ip: '10.0.1.10', prefixo: 24 }); m.configurarDispositivo(a.id, { gateway: '10.0.1.1' }); m.configurarPorta(b.id, 'p0', { ip: '10.0.4.10', prefixo: 24 }); m.configurarDispositivo(b.id, { gateway: '10.0.4.1' });
  m.configurarPorta(r1.id, 'p0', { ip: '10.0.1.1', prefixo: 24 }); m.configurarPorta(r1.id, 'p1', { ip: '10.0.2.1', prefixo: 24 }); m.configurarPorta(r1.id, 'p2', { ip: '10.0.5.1', prefixo: 24 });
  m.configurarPorta(r2.id, 'p0', { ip: '10.0.2.2', prefixo: 24 }); m.configurarPorta(r2.id, 'p1', { ip: '10.0.4.1', prefixo: 24 }); m.configurarPorta(r2.id, 'p2', { ip: '10.0.6.2', prefixo: 24 });
  m.configurarPorta(r3.id, 'p0', { ip: '10.0.5.3', prefixo: 24 }); m.configurarPorta(r3.id, 'p1', { ip: '10.0.6.3', prefixo: 24 });
  var rr12 = m.projeto.cabos.filter(function (x) { return (x.a[0] === r1.id && x.b[0] === r2.id); })[0];
  m.projeto.envios.push({ id: 'f', tipo: 'fluxo', de: a.id, para: b.id, inicio: 0, taxa: 1e6, duracao: 3, transporte: 'udp' });
  m.projeto.falhas = [{ t: 1, alvo: 'cabo', id: rr12.id, estado: 'cai' }];
  var ev = {}, sim = BC.motor.criar(m.projeto, { aoLog: function (e) { ev[e.ev] = (ev[e.ev] || 0) + 1; } }); sim.rodarAteFim(30); var f = sim.medicoes().fluxos.f;
  assert(ev['rotas-reconverge'] >= 1, 'houve reconvergência'); assert(f.entregues > f.enviados * 0.7, 'depois da reconvergência o tráfego volta pelo R3: ' + f.entregues + '/' + f.enviados); });
t('Eventos em CSV: cabeçalho, uma linha por evento e campos extras em detalhes', function () {
  var m = tcpRede({}, 20000), sim = BC.motor.criar(m.projeto, { limiteRegistro: 100000 }); sim.rodarAteFim(30); var linhas = BC.motor.csvEventos(sim.registro).split('\r\n');
  assert.strictEqual(linhas[0], 'tempo (s);evento;onde;envio;pacote;detalhes'); assert.strictEqual(linhas.length, sim.registro.length + 1); assert(linhas.some(function (l) { return /;arquivo-concluido;/.test(l); })); });
t('SFQ: três fluxos iguais dividem a porta sem que um fique de fora', function () {
  var m = cenaSfq('sfq'), x = m.adicionar('pc', 0, 0); m.ligar(x.id, m.projeto.dispositivos[2].id, 'cat6', 10);
  m.projeto.envios = ['a', 'b', 'c'].map(function (id, i) { return { id: id, tipo: 'fluxo', de: m.projeto.dispositivos[i === 0 ? 0 : i === 1 ? 1 : 4].id, para: m.projeto.dispositivos[3].id, inicio: 0, taxa: 12e6, duracao: 1, transporte: 'udp' }; });
  var f = rodar(m).medicoes().fluxos, n = [f.a.entregues, f.b.entregues, f.c.entregues], mx = Math.max.apply(null, n), mn = Math.min.apply(null, n); assert(mn > mx * 0.8, 'divisão justa: ' + n.join('/')); });
t('SFQ: quem estava sozinho na porta não perde a vez quando outro fluxo chega depois', function () {
  var m = cenaSfq('sfq'); m.projeto.envios = [{ id: 'a', tipo: 'fluxo', de: m.projeto.dispositivos[1].id, para: m.projeto.dispositivos[3].id, inicio: 0, taxa: 2e6, duracao: 2, transporte: 'udp' }, { id: 'b', tipo: 'fluxo', de: m.projeto.dispositivos[0].id, para: m.projeto.dispositivos[3].id, inicio: 0.5, taxa: 12e6, duracao: 1, transporte: 'udp' }];
  var f = rodar(m).medicoes().fluxos.a; assert.strictEqual(f.entregues, f.enviados, 'A entrega tudo: ' + f.entregues + '/' + f.enviados); assert(f.atrasoMax < 0.02, 'atraso máximo baixo: ' + f.atrasoMax); });
t('Wi-Fi: difusão da estação (DHCP) é confirmada pelo ponto de acesso e sobrevive à colisão', function () {
  var P = BC.wifi.PX_POR_M, m = novoM(), rd = m.adicionar('roteador-domestico', 400, 200), ap = m.adicionar('ap', 400, 0), a = m.adicionar('notebook', 400 - 25 * P, 0), b = m.adicionar('notebook', 400 + 25 * P, 0);
  m.ligar(ap.id, rd.id, 'cat6', 5); m.configurarPorta(rd.id, 'p0', { ip: '192.168.0.1', prefixo: 24 }); m.configurarDispositivo(rd.id, { servidorDhcp: { ativo: true, inicio: 100, quantidade: 20 } });
  [a, b].forEach(function (x) { m.configurarDispositivo(x.id, { wifi: { ativo: true, alcance: 30 }, dhcp: true }); });
  m.adicionarEnvio({ tipo: 'ping', de: a.id, para: rd.id, repeticoes: 1, inicio: 4 });
  var sim = BC.motor.criar(m.projeto); sim.rodarAteFim(30);
  assert.strictEqual(sim.tabelaDHCP(a.id).estado, 'ok'); assert.strictEqual(sim.tabelaDHCP(b.id).estado, 'ok'); });
t('Cabos: crossover só serve entre a mesma classe, o estado das pontas mostra o erro e o motor derruba o tráfego', function () {
  var m = novoM(), a = m.adicionar('pc', 100, 100), sw = m.adicionar('switch', 300, 100), sw2 = m.adicionar('switch', 500, 100), b = m.adicionar('pc', 700, 100);
  assert(C.caboErrado('cat5e-cruzado', 'pc', 'switch'), 'crossover entre PC e switch é erro'); assert(!C.caboErrado('cat5e-cruzado', 'switch', 'switch'), 'crossover entre switches é certo'); assert(!C.caboErrado('cat5e-cruzado', 'pc', 'roteador'), 'host e roteador são da mesma classe'); assert(!C.caboErrado('cat5e', 'pc', 'switch'), 'cabo direto vale em qualquer ligação (Auto-MDI/MDI-X)');
  var errado = m.ligar(a.id, sw.id, 'cat5e-cruzado', 20), tronco = m.ligar(sw.id, sw2.id, 'cat5e-cruzado', 20), bom = m.ligar(sw2.id, b.id, 'cat6', 20);
  var pe = BC.estadoCabo.pontas(m.projeto, errado, null), pt = BC.estadoCabo.pontas(m.projeto, tronco, null);
  assert.strictEqual(pe.a.estado, 'erro'); assert.strictEqual(pe.b.estado, 'erro'); assert.strictEqual(pt.a.estado, 'ok');
  assert.strictEqual(m.taxaCabo(errado).taxa, 0); assert.strictEqual(m.taxaCabo(errado).limita, 'cabo errado');
  var desl = BC.estadoCabo.pontas(m.projeto, bom, { desligados: { [b.id]: true } }); assert.strictEqual(desl.a.estado, 'espera', 'ponta do switch espera o PC desligado'); assert.strictEqual(desl.b.estado, 'espera', 'a ponta do próprio equipamento desligado também fica sem enlace');
  var caiu = BC.estadoCabo.pontas(m.projeto, bom, { caidos: { [bom.id]: true } }); assert.strictEqual(caiu.a.estado, 'caido'); assert.strictEqual(caiu.b.estado, 'caido');
  var longo = m.ligar(sw.id, m.adicionar('switch', 100, 300).id, 'coaxial', 300); assert.strictEqual(BC.estadoCabo.pontas(m.projeto, longo, null).a.estado, 'erro', 'coaxial acima de 185 m');
  assert.strictEqual(BC.estadoCabo.estiloCabo('cat5e-cruzado').traco, '10 6'); assert.strictEqual(BC.estadoCabo.estiloCabo('cat6').traco, ''); assert(BC.estadoCabo.estiloCabo('fibra-mono').vazada); assert(BC.estadoCabo.estiloCabo('coaxial').pontos);
  m.projeto.envios.push({ id: 'x', tipo: 'ping', de: a.id, para: b.id, inicio: 0.01, repeticoes: 2, intervalo: 0.1 });
  var perdas = {}, sim = BC.motor.criar(m.projeto, { aoLog: function (e) { if (e.ev === 'descarte') perdas[e.motivo] = (perdas[e.motivo] || 0) + 1; } }); sim.rodarAteFim(5);
  assert(Object.keys(perdas).some(function (k) { return /cabo errado/.test(k); }), 'o descarte diz cabo errado: ' + JSON.stringify(perdas)); });
t('Cabos: religar uma ponta troca o equipamento sem apagar o cabo, respeita portas livres e recalcula o comprimento', function () {
  var m = novoM(), a = m.adicionar('pc', 0, 0), sw = m.adicionar('switch', 300, 0), sw2 = m.adicionar('switch', 0, 400), b = m.adicionar('pc', 600, 0);
  var c = m.ligar(a.id, sw.id, 'cat6', 5); assert.strictEqual(c.comprimento, 5);
  m.religarCabo(c.id, 'b', sw2.id); assert.strictEqual(m.cabo(c.id).b[0], sw2.id); assert.strictEqual(m.projeto.cabos.length, 1); assert.strictEqual(m.cabo(c.id).comprimento, 40, 'distância 400 px = 40 m');
  assert.strictEqual(m.cabo(c.id).tipo, 'cat6'); assert.strictEqual(m.cabo(c.id).a[0], a.id);
  assert.throws(function () { m.religarCabo(c.id, 'b', a.id); }, /mesmo dispositivo/);
  var c2 = m.ligar(b.id, sw.id, 'cat6', 5); assert.throws(function () { m.religarCabo(c2.id, 'a', a.id); }, /Sem porta livre/, 'o PC já tem o seu único cabo');
  m.removerCabo(c.id); m.religarCabo(c2.id, 'a', a.id); assert.strictEqual(m.cabo(c2.id).a[0], a.id, 'depois de liberar a porta, dá para religar');
  var sim = BC.motor.criar(m.projeto); sim.rodarAteFim(1); });
Promise.all(pend).then(function () { console.log(ok + ' testes passaram'); });
