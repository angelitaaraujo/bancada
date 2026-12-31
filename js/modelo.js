/* Modelo do projeto em memória (sem DOM): dispositivos, cabos, envios; desfazer/refazer; JSON. */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  var VERSAO = 1, LIMITE_HISTORICO = 100;

  function novoProjeto() {
    return { versao: VERSAO, meta: { titulo: 'Sem título', modo: 'tecnico', escala: 'predio', criado: new Date().toISOString(), seq: 0 },
      dispositivos: [], cabos: [], envios: [], simulacao: { semente: 1, fim: null }, atividade: null, aluno: null, enderecamento: { sub: [] }, sdn: { controlador: 'caminho', latencia: 0.005 }, falhas: [], planta: null, historico: [] };
  }

  /* Atualiza projetos de versões antigas. Hoje só existe a versão 1. */
  function migrar(p) {
    if (!p || typeof p !== 'object') throw new Error('Arquivo inválido');
    if (typeof p.versao !== 'number') throw new Error('Arquivo sem versão');
    if (p.versao > VERSAO) throw new Error('Arquivo de uma versão mais nova da Bancada');
    var base = novoProjeto();
    for (var k in base) if (p[k] === undefined) p[k] = base[k];
    p.meta = Object.assign({}, base.meta, p.meta);
    return p;
  }

  var ABREV = { ap: 'AP', pc: 'PC', notebook: 'Notebook', servidor: 'Servidor', impressora: 'Impressora', tv: 'TV', voip: 'Telefone',
    celular: 'Celular', hub: 'Hub', switch: 'Switch', roteador: 'Roteador', 'roteador-domestico': 'Roteador casa' };

  function criar(inicial) {
    var proj = inicial ? migrar(inicial) : novoProjeto();
    var passado = [], futuro = [], ouvintes = [];

    function foto() { return JSON.stringify(proj); }
    function avisar(tipo) { ouvintes.forEach(function (f) { f(tipo, proj); }); }
    function antes() { passado.push(foto()); if (passado.length > LIMITE_HISTORICO) passado.shift(); futuro.length = 0; }
    function proxId(prefixo) { proj.meta.seq++; return prefixo + proj.meta.seq; }
    function disp(id) { for (var i = 0; i < proj.dispositivos.length; i++) if (proj.dispositivos[i].id === id) return proj.dispositivos[i]; return null; }
    var bloqueioOuv = [];
    function bloquear(txt) { bloqueioOuv.forEach(function (f) { f(txt); }); }
    function travadoDisp(id) { var d = disp(id); return !!d && d.trava === 'travado'; }
    function travadoCabo(c) { return !!c && c.trava === 'travado'; }
    function nomeNovo(tipo) {
      var base = ABREV[tipo] || tipo, n = 1, usados = {};
      proj.dispositivos.forEach(function (d) { usados[d.nome] = 1; });
      while (usados[base + n]) n++;
      return base + n;
    }
    function mac(n) { var h = ('0000' + n.toString(16)).slice(-4); return '02:bc:00:00:' + h.slice(0, 2) + ':' + h.slice(2); }

    function adicionar(tipo, x, y) {
      var t = BC.catalogo.dispositivo(tipo);
      if (!t) throw new Error('Tipo desconhecido: ' + tipo);
      antes();
      var id = proxId('d'), portas = [];
      for (var i = 0; i < t.portas; i++) portas.push({ id: 'p' + i, nic: t.nic, fila: 64 });
      var d = { id: id, tipo: tipo, nome: nomeNovo(tipo), x: Math.round(x), y: Math.round(y), portas: portas,
        config: { mac: mac(proj.meta.seq) }, trava: 'editavel' };
      proj.dispositivos.push(d);
      avisar('dispositivos');
      return d;
    }
    function mover(id, x, y, semHistorico) {
      var d = disp(id); if (!d) return;
      if (d.trava === 'travado') { bloquear(d.nome + ' está travado pela atividade'); return; }
      if (!semHistorico) antes();
      d.x = Math.round(x); d.y = Math.round(y);
      avisar('posicao');
    }
    function renomear(id, nome) { var d = disp(id); if (!d || !nome) return; if (d.trava === 'travado') { bloquear(d.nome + ' está travado pela atividade'); return; } antes(); d.nome = String(nome).slice(0, 30); avisar('dispositivos'); }
    function remover(id) {
      var d = disp(id); if (!d) return;
      if (d.trava === 'travado') { bloquear(d.nome + ' está travado pela atividade'); return; }
      antes();
      proj.dispositivos = proj.dispositivos.filter(function (x) { return x.id !== id; });
      proj.cabos = proj.cabos.filter(function (c) { return c.a[0] !== id && c.b[0] !== id; });
      proj.envios = proj.envios.filter(function (e) { return e.de !== id && e.para !== id; });
      avisar('dispositivos');
    }
    /* Muda o número de portas de roteador, switch ou hub (só tira portas do fim que estejam sem cabo). */
    function definirPortas(id, n) {
      var d = disp(id); if (!d) return null; var t = BC.catalogo.dispositivo(d.tipo);
      if (!t || ['roteador', 'switch', 'hub'].indexOf(t.comportamento) < 0 || d.tipo === 'ap') return null;
      if (d.trava === 'travado') { bloquear(d.nome + ' está travado pela atividade'); return null; }
      n = Math.max(2, Math.min(48, Math.round(+n) || d.portas.length)); antes();
      var ref = d.portas[d.portas.length - 1];
      while (d.portas.length < n) { var i = d.portas.length; d.portas.push({ id: 'p' + i, nic: ref ? ref.nic : t.nic, fila: ref ? ref.fila : 64 }); }
      while (d.portas.length > n) {
        var u = d.portas[d.portas.length - 1], usada = proj.cabos.some(function (c) { return (c.a[0] === id && c.a[1] === u.id) || (c.b[0] === id && c.b[1] === u.id); });
        if (usada || u.wifi) break; d.portas.pop();
      }
      avisar('dispositivos'); return { portas: d.portas.length, pedido: n };
    }
    function portaLivre(id) {
      var d = disp(id); if (!d) return null;
      for (var i = 0; i < d.portas.length; i++) {
        if (d.portas[i].wifi) continue;
        var pid = d.portas[i].id, usada = proj.cabos.some(function (c) { return (c.a[0] === id && c.a[1] === pid) || (c.b[0] === id && c.b[1] === pid); });
        if (!usada) return pid;
      }
      return null;
    }
    function ligar(idA, idB, tipoCabo, comprimento) {
      if (idA === idB) throw new Error('Não dá para ligar um dispositivo nele mesmo');
      if (!disp(idA) || !disp(idB)) throw new Error('Dispositivo não encontrado');
      var pa = portaLivre(idA), pb = portaLivre(idB);
      if (!pa) throw new Error('Sem porta livre em ' + disp(idA).nome);
      if (!pb) throw new Error('Sem porta livre em ' + disp(idB).nome);
      var comp = Math.max(1, Math.round(comprimento || 10));
      if (!tipoCabo || tipoCabo === 'auto') {
        var na = disp(idA).portas.filter(function (p) { return p.id === pa; })[0].nic, nb = disp(idB).portas.filter(function (p) { return p.id === pb; })[0].nic;
        tipoCabo = BC.catalogo.caboAutomatico(na, nb, comp);
      }
      antes();
      var c = { id: proxId('c'), tipo: tipoCabo, a: [idA, pa], b: [idB, pb], comprimento: comp };
      proj.cabos.push(c);
      avisar('cabos');
      return c;
    }
    function adicionarEnvio(e) {
      antes(); var envio = Object.assign({ id: proxId('e'), tipo: 'pacote', inicio: 0 }, e); proj.envios.push(envio); avisar('envios'); return envio;
    }
    function envio(id) { for (var i = 0; i < proj.envios.length; i++) if (proj.envios[i].id === id) return proj.envios[i]; return null; }
    function alterarEnvio(id, campos) { var e = envio(id); if (!e) return null; antes(); Object.keys(campos).forEach(function (k) { e[k] = campos[k]; }); avisar('envios'); return e; }
    function removerEnvio(id) { antes(); proj.envios = proj.envios.filter(function (e) { return e.id !== id; }); avisar('envios'); }
    function cabo(id) { for (var i = 0; i < proj.cabos.length; i++) if (proj.cabos[i].id === id) return proj.cabos[i]; return null; }
    function alterarCabo(id, campos) {
      var c = cabo(id); if (!c) return;
      if (travadoCabo(c)) { bloquear('Este cabo está travado pela atividade'); return; }
      antes();
      if (campos.tipo && BC.catalogo.cabo(campos.tipo)) c.tipo = campos.tipo;
      if (campos.atraso !== undefined) c.atraso = Math.max(0, Math.min(5, (+campos.atraso || 0) / 1000));
      if (campos.comprimento !== undefined) c.comprimento = Math.max(1, Math.min(4e6, Math.round(+campos.comprimento) || c.comprimento));
      avisar('cabos');
    }
    function configurarPorta(id, portaId, campos) {
      var d = disp(id); if (!d) return;
      var p = d.portas.filter(function (x) { return x.id === portaId; })[0]; if (!p) return;
      if (d.trava === 'travado') { bloquear(d.nome + ' está travado pela atividade'); return; }
      antes();
      if (campos.nic) p.nic = Math.max(1e3, Math.min(1e10, +campos.nic));
      if (campos.disc !== undefined) p.disc = campos.disc === 'sfq' ? 'sfq' : 'fifo';
      if (campos.fila) p.fila = Math.max(1, Math.min(1000, Math.round(+campos.fila) || p.fila));
      if (campos.ip !== undefined) { if (campos.ip === '' || campos.ip === null) { delete p.ip; delete p.prefixo; } else p.ip = String(campos.ip).trim(); }
      if (campos.prefixo !== undefined && campos.prefixo !== null) p.prefixo = +campos.prefixo;
      if (campos.v6 !== undefined) { if (!campos.v6) delete p.v6; else p.v6 = String(campos.v6).trim(); }
      if (campos.vlan !== undefined) {
        var v = campos.vlan;
        if (!v) delete p.vlan;
        else if (v.modo === 'trunk') p.vlan = { modo: 'trunk', nativa: Math.max(1, Math.min(4094, Math.round(+v.nativa) || 1)), permitidas: Array.isArray(v.permitidas) ? v.permitidas.map(function (x) { return Math.round(+x); }).filter(function (x) { return x >= 1 && x <= 4094; }) : [] };
        else p.vlan = { modo: 'access', id: Math.max(1, Math.min(4094, Math.round(+v.id) || 1)) };
      }
      if (campos.subs !== undefined) {
        if (!campos.subs || !campos.subs.length) delete p.subs;
        else p.subs = campos.subs.map(function (s) { return { vlan: Math.max(1, Math.min(4094, Math.round(+s.vlan) || 1)), ip: String(s.ip || '').trim(), prefixo: s.prefixo === undefined ? 24 : +s.prefixo }; });
      }
      avisar('cabos');
    }
    /* Gateway, modo de rotas e rotas estáticas (roteador). */
    function configurarDispositivo(id, campos) {
      var d = disp(id); if (!d) return;
      if (d.trava === 'travado') { bloquear(d.nome + ' está travado pela atividade'); return; }
      antes();
      if (campos.gateway !== undefined) d.config.gateway = String(campos.gateway || '').trim();
      if (campos.modoRota !== undefined) d.config.modoRota = campos.modoRota === 'manual' ? 'manual' : 'automatico';
      if (campos.rotas !== undefined) d.config.rotas = campos.rotas;
      if (campos.dhcp !== undefined) d.config.dhcp = !!campos.dhcp;
      if (campos.servidorDhcp !== undefined) d.config.servidorDhcp = campos.servidorDhcp;
      if (campos.nat !== undefined) d.config.nat = campos.nat;
      if (campos.wan !== undefined) d.config.wan = campos.wan;
      if (campos.servidorPppoe !== undefined) d.config.servidorPppoe = campos.servidorPppoe;
      if (campos.redirecionamentos !== undefined) d.config.redirecionamentos = campos.redirecionamentos;
      if (campos.vpn !== undefined) d.config.vpn = campos.vpn;
      if (campos.bgp !== undefined) d.config.bgp = campos.bgp;
      if (campos.sdn !== undefined) d.config.sdn = campos.sdn;
      if (campos.wifi !== undefined) {
        d.config.wifi = Object.assign({ ativo: false, alcance: BC.wifi ? BC.wifi.ALCANCE_PADRAO : 30 }, d.config.wifi || {}, campos.wifi);
        var temW = d.portas.filter(function (x) { return x.wifi; })[0];
        if (d.tipo !== 'ap' && d.config.wifi.ativo && !temW) d.portas.push({ id: 'w1', nic: 54e6, fila: 64, wifi: true });
        if (d.tipo !== 'ap' && !d.config.wifi.ativo && temW) d.portas = d.portas.filter(function (x) { return !x.wifi; });
      }
      if (campos.protocolo !== undefined) d.config.protocolo = campos.protocolo === 'ospf' ? 'ospf' : 'saltos';
      avisar('cabos');
    }
    function enderecarAutomatico(opc) {
      antes(); var r = BC.enderecos.automatico(proj, opc); avisar('cabos'); return r;
    }
    /* Troca o tipo mantendo posição, nome (se era automático) e os cabos que ainda couberem nas portas. */
    function trocar(id, novoTipo) {
      var d = disp(id), t = BC.catalogo.dispositivo(novoTipo); if (!d || !t) throw new Error('Troca inválida');
      if (d.tipo === novoTipo) return { removidos: 0 };
      if (d.trava === 'travado') { bloquear(d.nome + ' está travado pela atividade'); return { removidos: 0, bloqueado: true }; }
      antes();
      var base = ABREV[d.tipo] || d.tipo, automatico = new RegExp('^' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\d+$').test(d.nome);
      var velhas = d.portas, portas = [];
      for (var i = 0; i < t.portas; i++) { var np = { id: 'p' + i, nic: t.nic, fila: velhas[i] ? velhas[i].fila : 64 }; if (velhas[i] && velhas[i].ip) { np.ip = velhas[i].ip; np.prefixo = velhas[i].prefixo; } portas.push(np); }
      var antesN = proj.cabos.length;
      proj.cabos = proj.cabos.filter(function (c) {
        return !((c.a[0] === id && +c.a[1].slice(1) >= t.portas) || (c.b[0] === id && +c.b[1].slice(1) >= t.portas));
      });
      d.tipo = novoTipo; d.portas = portas;
      if (d.config.wifi && d.config.wifi.ativo) { if (t.comportamento === 'host') d.portas.push({ id: 'w1', nic: 54e6, fila: 64, wifi: true }); else d.config.wifi.ativo = false; }
      if (automatico) { d.nome = ''; d.nome = nomeNovo(novoTipo); }
      avisar('tudo');
      return { removidos: antesN - proj.cabos.length };
    }
    /* Muda uma ponta do cabo para outro equipamento (ponta: 'a' ou 'b'), sem apagar o cabo. Pega a primeira porta livre do novo equipamento e recalcula o comprimento pela distância no desenho, como a ferramenta Cabo. */
    function religarCabo(id, ponta, novoId) {
      var c = cabo(id), i = ponta === 'b' ? 1 : 0; if (!c) throw new Error('Cabo não encontrado');
      var fim = i === 0 ? c.a : c.b, outro = i === 0 ? c.b : c.a;
      if (fim[0] === novoId) return c;
      if (!disp(novoId)) throw new Error('Dispositivo não encontrado');
      if (novoId === outro[0]) throw new Error('As duas pontas não podem ficar no mesmo dispositivo');
      if (travadoCabo(c)) { bloquear('Este cabo está travado pela atividade'); return c; }
      if (travadoDisp(novoId) || travadoDisp(fim[0])) { bloquear('Um dos equipamentos está travado pela atividade'); return c; }
      var pid = portaLivre(novoId); if (!pid) throw new Error('Sem porta livre em ' + disp(novoId).nome);
      antes();
      fim[0] = novoId; fim[1] = pid;
      var da = disp(c.a[0]), db = disp(c.b[0]); c.comprimento = Math.max(1, Math.round(Math.hypot(da.x - db.x, da.y - db.y) / 10));
      avisar('cabos'); return c;
    }
    function removerCabo(id) { if (travadoCabo(cabo(id))) { bloquear('Este cabo está travado pela atividade'); return; } antes(); proj.cabos = proj.cabos.filter(function (c) { return c.id !== id; }); avisar('cabos'); }

    /* Taxa efetiva do cabo e quem limita: placa A, placa B ou o cabo. */
    function taxaCabo(c) {
      var da = disp(c.a[0]), db = disp(c.b[0]);
      var na = da.portas.filter(function (p) { return p.id === c.a[1]; })[0].nic;
      var nb = db.portas.filter(function (p) { return p.id === c.b[1]; })[0].nic;
      var cap = BC.catalogo.capacidadeCabo(c.tipo, c.comprimento);
      var taxa = Math.min(na, nb, cap.taxa), limita = 'cabo';
      if (taxa === na && na <= nb && na <= cap.taxa) limita = 'placa de ' + da.nome;
      else if (taxa === nb && nb <= cap.taxa) limita = 'placa de ' + db.nome;
      var errado = BC.catalogo.caboErrado ? BC.catalogo.caboErrado(c.tipo, da.tipo, db.tipo) : false;
      if (errado) return { taxa: 0, limita: 'cabo errado', perdaErro: cap.perdaErro, errado: true };
      return { taxa: taxa, limita: limita, perdaErro: cap.perdaErro, errado: false };
    }

    function desfazer() { if (!passado.length) return false; futuro.push(foto()); proj = JSON.parse(passado.pop()); avisar('tudo'); return true; }
    function refazer() { if (!futuro.length) return false; passado.push(foto()); proj = JSON.parse(futuro.pop()); avisar('tudo'); return true; }
    /* Troca a planta inteira. semHistorico: só avisa (a mudança já foi feita no próprio objeto, depois de iniciarMovimento). */
    function definirPlanta(pl, semHistorico) { if (!semHistorico) { antes(); proj.planta = JSON.parse(JSON.stringify(pl)); } avisar('planta'); }
    function definirEscala(e) { if (['predio', 'acesso', 'mapa'].indexOf(e) < 0) return; proj.meta.escala = e; avisar('escala'); }
    /* Junta outro projeto a este (bloco): ids novos, nomes com prefixo, posição deslocada. */
    function inserirBloco(outro, dx, dy, prefixo) {
      antes(); var mapa = {}, o = JSON.parse(JSON.stringify(outro)), nd = 0, nc = 0;
      o.dispositivos.forEach(function (d) {
        var id = proxId('d'); mapa[d.id] = id; d.id = id; d.x = Math.round(d.x + dx); d.y = Math.round(d.y + dy); d.config = d.config || {}; d.config.mac = mac(proj.meta.seq); d.nome = String((prefixo ? prefixo + ' ' : '') + d.nome).slice(0, 30); d.trava = 'editavel';
        proj.dispositivos.push(d); nd++;
      });
      o.cabos.forEach(function (c) { var n = { id: proxId('c'), tipo: c.tipo, a: [mapa[c.a[0]], c.a[1]], b: [mapa[c.b[0]], c.b[1]], comprimento: c.comprimento }; if (c.atraso) n.atraso = c.atraso; proj.cabos.push(n); nc++; });
      (o.envios || []).forEach(function (e) { var n = JSON.parse(JSON.stringify(e)); n.id = proxId('e'); n.de = mapa[e.de]; n.para = mapa[e.para]; proj.envios.push(n); });
      avisar('dispositivos'); avisar('cabos'); return { dispositivos: nd, cabos: nc };
    }
    function definirRed(c) { antes(); proj.red = Object.assign({ ativo: false, minTh: 5, maxTh: 15, maxP: 0.1 }, proj.red || {}, c); avisar('cabos'); }
    function definirWifi(c) { antes(); proj.wifi = Object.assign({ rtscts: false }, proj.wifi || {}, c); avisar('cabos'); }
    function definirSdn(c) { antes(); proj.sdn = Object.assign({ controlador: 'caminho', latencia: 0.005 }, proj.sdn || {}, c); avisar('cabos'); }
    function definirFalhas(l) { antes(); proj.falhas = JSON.parse(JSON.stringify(l)); avisar('falhas'); }
    function definirEnderecamento(pl) { antes(); proj.enderecamento = JSON.parse(JSON.stringify(pl)); avisar('enderecamento'); }
    function carregar(obj) { var p = migrar(obj); passado.push(foto()); futuro.length = 0; proj = p; avisar('carregado'); avisar('tudo'); }
    function novo() { passado.push(foto()); futuro.length = 0; proj = novoProjeto(); avisar('carregado'); avisar('tudo'); }

    return {
      get projeto() { return proj; },
      dispositivo: disp, adicionar: adicionar, mover: mover, renomear: renomear, remover: remover,
      ligar: ligar, removerCabo: removerCabo, religarCabo: religarCabo, definirPortas: definirPortas, definirRed: definirRed, definirWifi: definirWifi, adicionarEnvio: adicionarEnvio, alterarEnvio: alterarEnvio, envio: envio, removerEnvio: removerEnvio, cabo: cabo, alterarCabo: alterarCabo, configurarPorta: configurarPorta, configurarDispositivo: configurarDispositivo, definirEnderecamento: definirEnderecamento, definirFalhas: definirFalhas, definirSdn: definirSdn, definirEscala: definirEscala, inserirBloco: inserirBloco, definirPlanta: definirPlanta, enderecarAutomatico: enderecarAutomatico, trocar: trocar, portaLivre: portaLivre, taxaCabo: taxaCabo,
      desfazer: desfazer, refazer: refazer, podeDesfazer: function () { return passado.length > 0; }, podeRefazer: function () { return futuro.length > 0; },
      iniciarMovimento: antes, serializar: function () { return JSON.stringify(proj, null, 1); },
      carregar: carregar, novo: novo, aoBloqueio: function (f) { bloqueioOuv.push(f); }, travadoDisp: travadoDisp, aoMudar: function (f) { ouvintes.push(f); }
    };
  }

  BC.modelo = { criar: criar, novoProjeto: novoProjeto, migrar: migrar, VERSAO: VERSAO };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
