/* Plantas baixas modelo e medição de cabos (sem DOM). Unidades: metros. */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};

  function ret(x, y, w, h) { return [[x, y, x + w, y], [x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y]]; }
  function paredes(l) { return l.map(function (a) { return { x1: a[0], y1: a[1], x2: a[2], y2: a[3] }; }); }
  function mov(nome, x, y, w, h) { return { nome: nome, x: x, y: y, w: w, h: h }; }
  function porta(x, y, w, eixo) { return { x: x, y: y, w: w, eixo: eixo }; }

  var MODELOS = {
    sala: { id: 'sala', nome: 'Sala de aula (9 × 7 m)', largura: 9, altura: 7, peDireito: 3,
      descricao: 'Sala com 24 carteiras, mesa do professor e quadro. Porta no canto de baixo.',
      paredes: paredes(ret(0, 0, 9, 7)), portas: [porta(0.6, 7, 1, 'h')],
      moveis: (function () { var l = [mov('Quadro', 3, 0.1, 3, 0.15), mov('Mesa do professor', 3.5, 0.9, 2, 0.8)]; for (var c = 0; c < 4; c++) for (var r = 0; r < 6; r++) l.push(mov('Carteira', 0.8 + r * 1.4, 2.4 + c * 1.1, 0.9, 0.55)); return l; })() },
    lab: { id: 'lab', nome: 'Laboratório D06 (10 × 7 m, 20 lugares)', largura: 10, altura: 7, peDireito: 3,
      descricao: 'Bancadas nas duas paredes maiores com 10 lugares cada, mesa do professor e canto do rack.',
      paredes: paredes(ret(0, 0, 10, 7)), portas: [porta(9, 7, 1, 'h')],
      moveis: (function () { var l = [mov('Mesa do professor', 4, 5.8, 2, 0.8), mov('Quadro', 3.5, 6.85, 3, 0.1)]; for (var i = 0; i < 10; i++) { l.push(mov('Bancada', 0.5 + i * 0.9, 0.2, 0.85, 0.7)); l.push(mov('Bancada', 0.5 + i * 0.9, 3.3, 0.85, 0.7)); } return l; })() },
    escritorio: { id: 'escritorio', nome: 'Escritório pequeno (14 × 9 m)', largura: 14, altura: 9, peDireito: 2.8,
      descricao: 'Recepção, sala aberta com 6 mesas, sala de reuniões e sala do servidor.',
      paredes: paredes(ret(0, 0, 14, 9).concat([[9, 0, 9, 5], [9, 5, 14, 5], [0, 6, 4, 6], [4, 6, 4, 9]])), portas: [porta(5, 9, 1, 'h'), porta(9, 3, 1, 'v'), porta(4, 7, 1, 'v'), porta(11, 5, 1, 'h')],
      moveis: (function () { var l = [mov('Recepção', 1, 7, 2, 0.7), mov('Mesa de reunião', 10, 1.5, 3, 1.2), mov('Rack', 0.4, 6.4, 0.8, 0.8)]; for (var i = 0; i < 6; i++) l.push(mov('Mesa', 0.8 + (i % 3) * 2.6, 0.8 + Math.floor(i / 3) * 2.2, 1.6, 0.8)); return l; })() },
    casa: { id: 'casa', nome: 'Casa (12 × 9 m)', largura: 12, altura: 9, peDireito: 2.7,
      descricao: 'Sala, cozinha, dois quartos e banheiro.',
      paredes: paredes(ret(0, 0, 12, 9).concat([[6, 0, 6, 4], [6, 4, 12, 4], [0, 5, 5, 5], [5, 5, 5, 9], [8, 4, 8, 9]])), portas: [porta(2, 9, 1, 'h'), porta(6, 2, 1, 'v'), porta(10, 4, 1, 'h'), porta(5, 7, 1, 'v'), porta(8, 7, 1, 'v')],
      moveis: [mov('Sofá', 1, 1, 2.2, 0.9), mov('TV', 1.5, 0.1, 1.4, 0.15), mov('Mesa', 8, 1, 1.6, 1), mov('Cama', 9, 5.5, 1.8, 2), mov('Cama', 1, 6, 1.6, 2), mov('Mesa de estudo', 5.3, 8, 1.2, 0.6)] },
    andar: { id: 'andar', nome: 'Andar de prédio comercial (30 × 18 m)', largura: 30, altura: 18, peDireito: 2.9,
      descricao: 'Corredor central, 8 salas e sala de TI com o rack no centro do andar. Bom para testar o limite de 90 m.',
      paredes: paredes(ret(0, 0, 30, 18).concat([[0, 6, 30, 6], [0, 12, 30, 12], [7.5, 0, 7.5, 6], [15, 0, 15, 6], [22.5, 0, 22.5, 6], [7.5, 12, 7.5, 18], [15, 12, 15, 18], [22.5, 12, 22.5, 18]])),
      portas: [porta(3, 6, 1, 'h'), porta(11, 6, 1, 'h'), porta(18, 6, 1, 'h'), porta(26, 6, 1, 'h'), porta(3, 12, 1, 'h'), porta(11, 12, 1, 'h'), porta(18, 12, 1, 'h'), porta(26, 12, 1, 'h')],
      moveis: [mov('Sala de TI (rack)', 12, 13, 2.5, 1.5)].concat((function () { var l = []; [0, 7.5, 15, 22.5].forEach(function (x) { l.push(mov('Mesa', x + 1.5, 1.5, 2, 0.9)); l.push(mov('Mesa', x + 1.5, 14.5, 2, 0.9)); }); return l; })()) }
  };
  var ORDEM = ['sala', 'lab', 'escritorio', 'casa', 'andar'];

  /* altura (m) em que cada tipo de equipamento fica */
  var ALTURA = { pc: 0.75, notebook: 0.75, impressora: 0.75, servidor: 0.3, switch: 1.2, roteador: 1.2, hub: 1.2, 'roteador-domestico': 1.2 };
  function alturaDe(tipo) { return ALTURA[tipo] !== undefined ? ALTURA[tipo] : 1; }

  function novaPlanta(modeloId) {
    var m = MODELOS[modeloId] || MODELOS.sala;
    return { modelo: m.id, largura: m.largura, altura: m.altura, peDireito: m.peDireito, paredes: JSON.parse(JSON.stringify(m.paredes)), portas: JSON.parse(JSON.stringify(m.portas)), moveis: JSON.parse(JSON.stringify(m.moveis)),
      fundo: null, pos: {}, infra: [], calhas: [], norma: 'ambas', cabos: {}, seq: 0 };
  }

  /* Posição inicial dos equipamentos que ainda não foram colocados na planta (grade ao longo do topo). */
  function posicionarFaltantes(planta, dispositivos) {
    var n = 0, x0 = 1, passo = 1.6;
    Object.keys(planta.pos).forEach(function () { n++; });
    dispositivos.forEach(function (d) {
      if (planta.pos[d.id]) return;
      var cols = Math.max(1, Math.floor((planta.largura - 2) / passo)), i = n++;
      planta.pos[d.id] = { x: +(x0 + (i % cols) * passo).toFixed(2), y: +(1 + Math.floor(i / cols) * 1.4).toFixed(2) };
    });
  }

  /* Comprimento de um caminho. pontos: [{x,y}] em m (inclui os dois equipamentos nas pontas).
     modo 'teto': sobe até o forro e desce no outro lado (pé-direito); 'rodape': só 0,3 m de subida em cada ponta.
     Devolve horizontal, vertical, folga, total (m) e a divisão permanente/cordões. */
  function comprimento(pontos, o) {
    o = o || {}; var h = 0, i;
    for (i = 1; i < pontos.length; i++) h += Math.hypot(pontos[i].x - pontos[i - 1].x, pontos[i].y - pontos[i - 1].y);
    var pd = o.peDireito || 2.8, hA = o.alturaA === undefined ? 0.75 : o.alturaA, hB = o.alturaB === undefined ? 0.75 : o.alturaB;
    var v = o.modo === 'rodape' ? 0.6 : Math.max(0, pd - hA) + Math.max(0, pd - hB);
    var folga = (o.folga === undefined ? 10 : o.folga) / 100, bruto = h + v, total = bruto * (1 + folga), cordoes = o.cordoes === undefined ? 4 : o.cordoes;
    return { horizontal: h, vertical: v, folga: bruto * folga, total: total, cordoes: cordoes, permanente: Math.max(0, total - cordoes), arredondado: Math.ceil(total) };
  }
  /* Conferência 90 m (enlace permanente) + 10 m (cordões) = 100 m. */
  function conferir(c) {
    var r = [];
    if (c.permanente > 90) r.push('O enlace permanente tem ' + c.permanente.toFixed(1) + ' m: passou do limite de 90 m. Aproxime o equipamento ou crie outro ponto de distribuição (patch panel / switch mais perto).');
    if (c.cordoes > 10) r.push('Os cordões somam ' + c.cordoes.toFixed(1) + ' m: o limite é 10 m.');
    if (c.total > 100) r.push('O total tem ' + c.total.toFixed(1) + ' m: passou de 100 m.');
    return r;
  }

  /* Imagem importada: calibra pelos dois pontos (em m, na escala atual) e a distância real conhecida. */
  function calibrar(fundo, p1, p2, distanciaReal) {
    var medida = Math.hypot(p2.x - p1.x, p2.y - p1.y); if (!(medida > 0) || !(distanciaReal > 0)) return null;
    return fundo.mPorPx * (distanciaReal / medida);
  }
  BC.plantas = { modelos: MODELOS, ordem: ORDEM, novaPlanta: novaPlanta, posicionarFaltantes: posicionarFaltantes, comprimento: comprimento, conferir: conferir, calibrar: calibrar, alturaDe: alturaDe };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
