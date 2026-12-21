/* Tabela de preços APROXIMADOS (reais) para a lista de materiais.
   A professora atualiza este arquivo a cada semestre: troque `semestre`, `data` e os valores abaixo.
   Não é cotação: são ordens de grandeza para o aluno comparar alternativas de projeto. */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  BC.precos = {
    semestre: '2027.1',
    data: 'dez/2026',
    aviso: 'Preços aproximados de varejo no Brasil, só para estimar o projeto. Não valem como orçamento.',
    itens: {
      'cabo-cat5e':    { nome: 'Cabo UTP Cat5e', unidade: 'm', preco: 1.2 },
      'cabo-cat6':     { nome: 'Cabo UTP Cat6', unidade: 'm', preco: 2.0 },
      'cabo-cat6a':    { nome: 'Cabo UTP Cat6A', unidade: 'm', preco: 4.8 },
      'fibra-multi':   { nome: 'Cabo de fibra multimodo (interno)', unidade: 'm', preco: 4.0 },
      'fibra-mono':    { nome: 'Cabo de fibra monomodo (interno)', unidade: 'm', preco: 3.5 },
      'conector-rj45': { nome: 'Conector RJ45 (plugue)', unidade: 'un', preco: 2.5 },
      'conector-lc':   { nome: 'Conector de fibra LC', unidade: 'un', preco: 25 },
      'keystone':      { nome: 'Conector fêmea (keystone) RJ45', unidade: 'un', preco: 13 },
      'caixa-tomada':  { nome: 'Caixa e espelho de tomada', unidade: 'un', preco: 9 },
      'patch-cord':    { nome: 'Cordão de manobra (patch cord) 1,5 m', unidade: 'un', preco: 15 },
      'patch-panel':   { nome: 'Patch panel 24 portas', unidade: 'un', preco: 230 },
      'rack':          { nome: 'Rack 12U de parede', unidade: 'un', preco: 750 },
      'calha-100x50':  { nome: 'Eletrocalha perfurada 100 × 50 mm (com tampa)', unidade: 'm', preco: 24 },
      'calha-200x50':  { nome: 'Eletrocalha perfurada 200 × 50 mm (com tampa)', unidade: 'm', preco: 42 },
      'calha-300x75':  { nome: 'Eletrocalha perfurada 300 × 75 mm (com tampa)', unidade: 'm', preco: 78 }
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
