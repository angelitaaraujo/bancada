/* Catálogo de dispositivos e cabos (fase 1). Dados puros, sem DOM. */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  var M = 1e6, G = 1e9;

  /* comportamento: host | hub | switch | roteador. camadas: 1 física, 2 enlace, 3 rede, 4 transporte, 5 aplicação. */
  var dispositivos = [
    { id: 'pc', nome: 'Computador', categoria: 'Dispositivos finais', comportamento: 'host', camadas: [1,2,3,4,5], portas: 1, nic: G,
      dica: 'Computador de mesa. Tem placa de rede (camadas 1 e 2) e roda todas as camadas acima.' },
    { id: 'notebook', nome: 'Notebook', categoria: 'Dispositivos finais', comportamento: 'host', camadas: [1,2,3,4,5], portas: 1, nic: G,
      dica: 'Computador portátil, ligado aqui por cabo.' },
    { id: 'servidor', nome: 'Servidor', categoria: 'Dispositivos finais', comportamento: 'host', camadas: [1,2,3,4,5], portas: 1, nic: G,
      dica: 'Computador que oferece serviços a outros (arquivos, páginas, e-mail).' },
    { id: 'impressora', nome: 'Impressora', categoria: 'Dispositivos finais', comportamento: 'host', camadas: [1,2,3,4,5], portas: 1, nic: 100 * M,
      dica: 'Impressora de rede.' },
    { id: 'tv', nome: 'Smart TV', categoria: 'Dispositivos finais', comportamento: 'host', camadas: [1,2,3,4,5], portas: 1, nic: 100 * M,
      dica: 'Televisão conectada à rede, normalmente recebe vídeo.' },
    { id: 'voip', nome: 'Telefone VoIP', categoria: 'Dispositivos finais', comportamento: 'host', camadas: [1,2,3,4,5], portas: 1, nic: 100 * M,
      dica: 'Telefone que usa a rede de dados para chamadas de voz.' },
    { id: 'celular', nome: 'Celular/Tablet', categoria: 'Dispositivos finais', comportamento: 'host', camadas: [1,2,3,4,5], portas: 1, nic: 100 * M,
      dica: 'Aparelho móvel. Nesta fase aparece ligado por cabo (o Wi-Fi vem depois).' },
    { id: 'hub', nome: 'Hub', categoria: 'Rede', comportamento: 'hub', camadas: [1], portas: 8, nic: 10 * M,
      dica: 'Repete tudo o que recebe para todas as outras portas. Só atua na camada física.' },
    { id: 'switch', nome: 'Switch', categoria: 'Rede', comportamento: 'switch', camadas: [1,2], portas: 8, nic: G,
      dica: 'Aprende em que porta está cada endereço MAC e encaminha só para ela.' },
    { id: 'roteador', nome: 'Roteador', categoria: 'Rede', comportamento: 'roteador', camadas: [1,2,3], portas: 4, nic: G,
      dica: 'Liga redes diferentes e escolhe o caminho dos pacotes (camada 3).' },
    { id: 'roteador-domestico', nome: 'Roteador doméstico', categoria: 'Rede', comportamento: 'roteador', camadas: [1,2,3,4,5], portas: 4, nic: 100 * M,
      dica: 'Roteador de casa: junta switch, roteador, DHCP e NAT numa caixa só.' }
  ];

  /* maximo: taxa máxima (bit/s); alcance: comprimento máximo em metros antes de degradar. */
  var cabos = [
    { id: 'cat5e', nome: 'Cat5e', meio: 'cobre', maximo: G, alcance: 100, dica: 'Par trançado categoria 5e: até 1 Gb/s a 100 m.' },
    { id: 'cat6', nome: 'Cat6', meio: 'cobre', maximo: G, alcance: 100, maximo10g: 55, dica: 'Par trançado categoria 6: 1 Gb/s a 100 m; 10 Gb/s só até 55 m.' },
    { id: 'cat6a', nome: 'Cat6A', meio: 'cobre', maximo: 10 * G, alcance: 100, dica: 'Par trançado categoria 6A: até 10 Gb/s a 100 m.' },
    { id: 'fibra-multi', nome: 'Fibra multimodo', meio: 'fibra', maximo: 10 * G, alcance: 300, dica: 'Fibra óptica multimodo: até 10 Gb/s por cerca de 300 m.' },
    { id: 'fibra-mono', nome: 'Fibra monomodo', meio: 'fibra', maximo: 10 * G, alcance: 10000, dica: 'Fibra óptica monomodo: longas distâncias, até 10 km.' }
  ];

  var VELOCIDADE_SINAL = 2e8; /* m/s no meio */

  function porId(lista, id) { for (var i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i]; return null; }

  /* Capacidade efetiva de um cabo de certo comprimento. Cobre além do alcance cai para 100 Mb/s com perda por erro. */
  function capacidadeCabo(caboId, comprimento) {
    var c = porId(cabos, caboId);
    if (!c) return { taxa: 0, perdaErro: 0 };
    var taxa = c.maximo, perda = 0;
    if (c.maximo10g && c.maximo > G) taxa = c.maximo;
    if (c.id === 'cat6' && comprimento > c.maximo10g && taxa > G) taxa = G;
    if (comprimento > c.alcance) {
      if (c.meio === 'cobre') { taxa = Math.min(taxa, 100e6); perda = Math.min(0.9, 0.02 * Math.ceil((comprimento - c.alcance) / 10)); }
      else { taxa = 0; perda = 1; }
    }
    return { taxa: taxa, perdaErro: perda };
  }

  /* Cabo automático: o mais barato que sustenta a menor placa na distância pedida. */
  function caboAutomatico(nicA, nicB, comprimento) {
    var need = Math.min(nicA, nicB), c = comprimento || 10;
    if (need > G) return c <= 100 ? 'cat6a' : c <= 300 ? 'fibra-multi' : 'fibra-mono';
    return c <= 100 ? 'cat5e' : c <= 300 ? 'fibra-multi' : 'fibra-mono';
  }

  BC.catalogo = {
    caboAutomatico: caboAutomatico,
    dispositivos: dispositivos, cabos: cabos, VELOCIDADE_SINAL: VELOCIDADE_SINAL,
    dispositivo: function (id) { return porId(dispositivos, id); },
    cabo: function (id) { return porId(cabos, id); },
    capacidadeCabo: capacidadeCabo
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
