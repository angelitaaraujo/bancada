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
      dica: 'Aparelho móvel. Ative o Wi-Fi na configuração para ele se associar a um ponto de acesso.' },
    { id: 'ap', nome: 'Ponto de acesso Wi-Fi', categoria: 'Rede', comportamento: 'switch', camadas: [1,2], portas: 1, nic: G,
      dica: 'Antena que liga os aparelhos sem fio à rede cabeada. Quem está dentro do alcance se associa a ele. Todos dividem o mesmo ar e usam CSMA/CA para não falar ao mesmo tempo.' },
    { id: 'hub', nome: 'Hub', categoria: 'Rede', comportamento: 'hub', camadas: [1], portas: 8, nic: 10 * M,
      dica: 'Repete tudo o que recebe para todas as outras portas. Só atua na camada física.' },
    { id: 'switch', nome: 'Switch', categoria: 'Rede', comportamento: 'switch', camadas: [1,2], portas: 8, nic: G,
      dica: 'Aprende em que porta está cada endereço MAC e encaminha só para ela.' },
    { id: 'switch-sdn', nome: 'Switch SDN (OpenFlow)', categoria: 'Rede', comportamento: 'switch', camadas: [1,2,3,4], portas: 8, nic: G,
      dica: 'Switch sem inteligência própria: encaminha só pelo que está na tabela de fluxos. O que não casa com nenhuma regra é enviado ao controlador (packet-in), que decide e instala regras.' },
    { id: 'roteador', nome: 'Roteador', categoria: 'Rede', comportamento: 'roteador', camadas: [1,2,3], portas: 4, nic: G,
      dica: 'Liga redes diferentes e escolhe o caminho dos pacotes (camada 3).' },
    { id: 'roteador-domestico', nome: 'Roteador doméstico', categoria: 'Rede', comportamento: 'roteador', camadas: [1,2,3,4,5], portas: 4, nic: 100 * M,
      dica: 'Roteador de casa: junta switch, roteador, DHCP e NAT numa caixa só.' },
    { id: 'ont', nome: 'ONT / ONU (fibra)', categoria: 'Acesso e provedor', comportamento: 'switch', camadas: [1,2], portas: 2, nic: G,
      dica: 'Terminal óptico na casa do cliente: converte a luz da fibra em sinal elétrico (Ethernet). Não tem endereço IP: é o ponto de demarcação entre o provedor e o cliente.' },
    { id: 'modem', nome: 'Modem (cabo ou DSL)', categoria: 'Acesso e provedor', comportamento: 'switch', camadas: [1,2], portas: 2, nic: 100 * M,
      dica: 'Converte o sinal do cabo coaxial ou da linha telefônica em Ethernet. Aqui só repassa quadros; o IP fica no roteador do cliente.' },
    { id: 'conversor', nome: 'Conversor de mídia', categoria: 'Acesso e provedor', comportamento: 'switch', camadas: [1], portas: 2, nic: G,
      dica: 'Liga um trecho de fibra a um trecho de cabo de cobre. Trabalha só na camada física.' },
    { id: 'splitter', nome: 'Splitter óptico (passivo)', categoria: 'Acesso e provedor', comportamento: 'switch', camadas: [1], portas: 4, nic: G,
      dica: 'Divide uma fibra do provedor entre vários clientes, sem energia elétrica. Na rede real (PON) todos compartilham a mesma fibra; aqui ele só repassa.' },
    { id: 'olt', nome: 'OLT (central do provedor)', categoria: 'Acesso e provedor', comportamento: 'switch', camadas: [1,2], portas: 8, nic: 10 * G,
      dica: 'Equipamento do provedor que atende as ONTs dos clientes pela fibra.' },
    { id: 'man', nome: 'Nuvem MAN do provedor', categoria: 'Mapa e WAN', comportamento: 'switch', camadas: [1,2], portas: 8, nic: 10 * G,
      dica: 'Representa a rede metropolitana (MAN) do provedor: vários POPs ligados em anel. Clique em "Abrir a nuvem" no painel para ver por dentro.' },
    { id: 'pe', nome: 'Roteador do provedor (PE)', categoria: 'Mapa e WAN', comportamento: 'roteador', camadas: [1,2,3], portas: 4, nic: 10 * G,
      dica: 'Roteador de borda do provedor: recebe o cliente e o encaminha pela rede do provedor.' },
    { id: 'lan-generica', nome: 'LAN genérica (resumo)', categoria: 'Blocos', comportamento: 'host', camadas: [1,2,3,4,5], portas: 1, nic: G,
      dica: 'Representa uma rede inteira que não é o foco do projeto: um ponto só, com endereço, que gera tráfego como se fossem vários computadores.' }
  ];

  /* maximo: taxa máxima (bit/s); alcance: comprimento máximo em metros antes de degradar. */
  var cabos = [
    { id: 'cat5e', nome: 'Cat5e', meio: 'cobre', maximo: G, alcance: 100, dica: 'Par trançado categoria 5e: até 1 Gb/s a 100 m.' },
    { id: 'cat6', nome: 'Cat6', meio: 'cobre', maximo: G, alcance: 100, maximo10g: 55, dica: 'Par trançado categoria 6: 1 Gb/s a 100 m; 10 Gb/s só até 55 m.' },
    { id: 'cat6a', nome: 'Cat6A', meio: 'cobre', maximo: 10 * G, alcance: 100, dica: 'Par trançado categoria 6A: até 10 Gb/s a 100 m.' },
    { id: 'cat5e-cruzado', nome: 'Cat5e crossover (cruzado)', meio: 'cobre', maximo: G, alcance: 100, cruzado: true, dica: 'Par trançado com os pares trocados de um lado. Serve para ligar equipamentos da mesma classe (computador com computador, switch com switch). Entre classes diferentes (computador com switch) é o cabo errado e o enlace não sobe.' },
    { id: 'coaxial', nome: 'Cabo coaxial (10BASE2)', meio: 'coaxial', maximo: 10 * M, alcance: 185, dica: 'Cabo coaxial fino, usado nas redes Ethernet antigas: 10 Mb/s até 185 m.' },
    { id: 'fibra-multi', nome: 'Fibra multimodo', meio: 'fibra', maximo: 10 * G, alcance: 300, dica: 'Fibra óptica multimodo: até 10 Gb/s por cerca de 300 m.' },
    { id: 'fibra-mono', nome: 'Fibra monomodo', meio: 'fibra', maximo: 10 * G, alcance: 10000, dica: 'Fibra óptica monomodo: longas distâncias, até 10 km.' },
    { id: 'link-dedicado', nome: 'Link dedicado (WAN)', meio: 'fibra', maximo: 100 * M, alcance: 2e6, wan: true, dica: 'Circuito exclusivo alugado do provedor entre dois pontos. A velocidade é a contratada e não divide com outros clientes.' },
    { id: 'metro-ethernet', nome: 'Metro Ethernet (MAN)', meio: 'fibra', maximo: G, alcance: 1e5, wan: true, dica: 'Ethernet entregue pelo provedor dentro de uma região metropolitana (até cerca de 100 km).' },
    { id: 'mpls', nome: 'Circuito MPLS (WAN)', meio: 'fibra', maximo: 500 * M, alcance: 4e6, wan: true, dica: 'Rede do provedor que isola o tráfego de cada empresa com rótulos (MPLS). Para a empresa parece um cabo privado entre as filiais.' }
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

  /* Cabo errado: o crossover só serve entre equipamentos da mesma classe (host e roteador de um lado; switch e hub do outro).
     Os cabos comuns (direto) funcionam em qualquer par, porque as portas atuais ajustam os pares sozinhas (Auto-MDI/MDI-X). */
  function classeMdi(tipoDisp) { var t = porId(dispositivos, tipoDisp); if (!t) return null; return t.comportamento === 'host' || t.comportamento === 'roteador' ? 'MDI' : t.comportamento === 'switch' || t.comportamento === 'hub' ? 'MDIX' : null; }
  function caboErrado(caboId, tipoA, tipoB) {
    var c = porId(cabos, caboId); if (!c || !c.cruzado) return false;
    var a = classeMdi(tipoA), b = classeMdi(tipoB); return !!(a && b && a !== b);
  }

  /* Cabo automático: o mais barato que sustenta a menor placa na distância pedida. */
  function caboAutomatico(nicA, nicB, comprimento) {
    var need = Math.min(nicA, nicB), c = comprimento || 10;
    if (need > G) return c <= 100 ? 'cat6a' : c <= 300 ? 'fibra-multi' : 'fibra-mono';
    return c <= 100 ? 'cat5e' : c <= 300 ? 'fibra-multi' : 'fibra-mono';
  }


  /* Ficha de camadas por comportamento: o que o equipamento faz em cada camada e que dados guarda. */
  var CAMADAS = [
    { n: 1, osi: 'Física', tcp: 'Acesso à rede', nome: 'sinal no cabo' },
    { n: 2, osi: 'Enlace', tcp: 'Acesso à rede', nome: 'quadro e endereço MAC' },
    { n: 3, osi: 'Rede', tcp: 'Internet', nome: 'pacote e endereço IP' },
    { n: 4, osi: 'Transporte', tcp: 'Transporte', nome: 'TCP e UDP, portas' },
    { n: 5, osi: 'Aplicação', tcp: 'Aplicação', nome: 'o programa e os dados' }
  ];
  var FICHAS = {
    host: { 1: ['Transforma bits em sinal e sinal em bits pela placa de rede.', 'Velocidade da placa (10 Mb/s a 10 Gb/s).'],
      2: ['Monta o quadro com o MAC de origem e de destino e ignora quadros de outros.', 'Endereço MAC da placa.'],
      3: ['Põe o endereço IP de origem e de destino e escolhe a saída (gateway).', 'Endereço IP, máscara, gateway (fase 2).'],
      4: ['Divide o arquivo em segmentos (TCP) ou manda datagramas soltos (UDP); TCP confirma e reenvia.', 'Janela de congestionamento, números de sequência, portas.'],
      5: ['O programa que pede ou entrega os dados (arquivo, ping, voz).', 'Os dados do usuário.'] },
    hub: { 1: ['Repete cada sinal que chega para todas as outras portas. Não entende endereços.', 'Nada: não guarda tabela.'] },
    switch: { 1: ['Recebe e transmite os sinais em cada porta, com a velocidade da porta.', 'Velocidade de cada porta.'],
      2: ['Lê o MAC de destino. Aprende em que porta cada MAC está, encaminha só para a porta certa ou inunda se não conhece.', 'Tabela de endereços MAC (MAC → porta) e fila de saída por porta.'] },
    roteador: { 1: ['Recebe e transmite sinais em cada interface.', 'Velocidade das interfaces.'],
      2: ['Recebe o quadro e monta outro novo na saída, com os MACs do próximo salto.', 'MAC de cada interface.'],
      3: ['Lê o IP de destino, decide a próxima interface pela tabela de rotas e diminui o TTL.', 'Tabela de rotas (fase 2) e TTL.'] }
  };
  FICHAS['switch-sdn'] = { 1: FICHAS.switch[1], 2: ['Compara cada quadro com a tabela de fluxos (match → ação). Sem regra, pergunta ao controlador (packet-in).', 'Tabela de fluxos: regras com prioridade, contadores de pacotes e bytes.'],
    3: ['Pode casar também com a origem e o destino final (IP/dispositivo), sem ser um roteador.', 'Campos de casamento da regra.'], 4: ['Pode casar com o protocolo (TCP, UDP, ICMP).', 'Campo protocolo da regra.'] };
  FICHAS['roteador-domestico'] = Object.assign({}, FICHAS.roteador, {
    4: ['Faz NAT: troca IP e porta de dentro pelo IP público e guarda a correspondência.', 'Tabela NAT (aba Tabelas, vista Tempo).'],
    5: ['Oferece serviços simples: DHCP para dar endereços e DNS para a rede de casa.', 'Faixa DHCP e concessões (aba Tabelas). DNS vem depois.'] });
  function ficha(tipoId) {
    var t = porId(dispositivos, tipoId); if (!t) return [];
    var f = FICHAS[t.id === 'roteador-domestico' || t.id === 'switch-sdn' ? t.id : t.comportamento] || {};
    return CAMADAS.map(function (c) {
      var atua = t.camadas.indexOf(c.n) >= 0, x = f[c.n];
      return { n: c.n, osi: c.osi, tcp: c.tcp, nome: c.nome, atua: atua, funcao: atua && x ? x[0] : 'Não atua nesta camada: passa adiante sem olhar.', dados: atua && x ? x[1] : '' };
    });
  }

  BC.catalogo = {
    ficha: ficha, CAMADAS: CAMADAS,
    caboAutomatico: caboAutomatico,
    dispositivos: dispositivos, cabos: cabos, VELOCIDADE_SINAL: VELOCIDADE_SINAL,
    dispositivo: function (id) { return porId(dispositivos, id); },
    cabo: function (id) { return porId(cabos, id); },
    capacidadeCabo: capacidadeCabo, caboErrado: caboErrado
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
