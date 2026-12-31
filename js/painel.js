/* Painel do item (lado direito): abas Físico e Configuração para dispositivos; edição de cabo. */
(function () {
  'use strict';
  var BC = window.BC;
  var NICS = [[1e5, '100 kb/s'], [5e5, '500 kb/s'], [1e6, '1 Mb/s'], [2e6, '2 Mb/s'], [5e6, '5 Mb/s'], [1e7, '10 Mb/s'], [1e8, '100 Mb/s'], [1e9, '1 Gb/s'], [1e10, '10 Gb/s']];
  function nicsCom(v) { return NICS.some(function (x) { return x[0] === v; }) ? NICS : NICS.concat([[v, U.fmtTaxa(v)]]).sort(function (a, b) { return a[0] - b[0]; }); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function opcoes(lista, atual) { return lista.map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(atual) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }

  function criar(corpo, modelo, ctx) {
    var tema = { tipo: null, id: null }, aba = 'fisico', U = BC.util;
    function $(id) { return corpo.querySelector('#' + id); }
    function nomeCabo(t) { var c = BC.catalogo.cabo(t); return c ? c.nome : t; }
    function tiposCabo() { return [['auto', 'Automático']].concat(BC.catalogo.cabos.map(function (c) { return [c.id, c.nome]; })); }

    function vazio() { tema = { tipo: null, id: null }; corpo.innerHTML = '<h2>Item selecionado</h2><p>Nada selecionado. Clique em um dispositivo ou em um cabo para ver e mudar suas configurações.</p>' + legendaCabos(); }

    function descCabo(c, deQuem) {
      var outro = c.a[0] === deQuem ? c.b[0] : c.a[0], o = modelo.dispositivo(outro), r = modelo.taxaCabo(c);
      var pt = BC.estadoCabo.pontas(modelo.projeto, c, ctx.estadoSim ? ctx.estadoSim() : null), meu = c.a[0] === deQuem ? pt.a.estado : pt.b.estado;
      return (o ? o.nome : '?') + ' · ' + nomeCabo(c.tipo) + ' · ' + c.comprimento + ' m · ' + U.fmtTaxa(r.taxa) + ' · ' + BC.estadoCabo.texto(meu);
    }

    /* DHCP, NAT e IPv6 (SLAAC) */
    function secaoServicos(d, t) {
      var comp = t ? t.comportamento : 'host', c = d.config, h = '';
      if (comp === 'host') {
        h += '<h3>Endereço automático</h3><label class="linha-check"><input type="checkbox" id="pn-dhcp"' + (c.dhcp ? ' checked' : '') + '> Pedir endereço por DHCP</label><p class="suave">O computador pergunta em broadcast se há um servidor DHCP e recebe IP, máscara e gateway. Ao marcar, o IP fixo é apagado.</p>';
        var p = modelo.projeto, mac = c.mac, segs = BC.enderecos.segmentos(p), meu = segs.filter(function (s) { return s.some(function (e) { return e.dev === d.id; }); })[0], v6s = [];
        if (meu) meu.forEach(function (e) { var r = modelo.dispositivo(e.dev), rt = r && BC.catalogo.dispositivo(r.tipo); if (r && rt && rt.comportamento === 'roteador') { var pt = r.portas.filter(function (x) { return x.id === e.porta; })[0]; if (pt && pt.v6) { var a = BC.ip6.slaac(pt.v6, mac); if (a) v6s.push(a + ' (prefixo ' + pt.v6 + ' de ' + r.nome + ')'); } } });
        h += '<h4>IPv6 por SLAAC</h4>' + (v6s.length ? '<p>' + v6s.map(esc).join('<br>') + '</p><p class="suave">O roteador anuncia o prefixo /64; o computador completa com o identificador montado a partir do seu MAC (EUI-64). Para ver o IPv6 funcionando, marque "Usar IPv6" no envio e toque a vista Tempo (a captura em pcap ainda não grava IPv6).</p>' : '<p class="suave">Sem IPv6: o roteador desta rede ainda não anuncia um prefixo /64.</p>');
      } else if (comp === 'roteador') {
        var ds = c.servidorDhcp || {}, nt = c.nat || {};
        h += '<h3>Serviços do roteador</h3><label class="linha-check"><input type="checkbox" id="pn-srv"' + (ds.ativo ? ' checked' : '') + '> Servidor DHCP</label>' +
          '<label for="pn-srv-i">Primeiro endereço a distribuir (posição na rede, ex.: 100)</label><input type="number" id="pn-srv-i" min="2" value="' + (ds.inicio || 100) + '">' +
          '<label for="pn-srv-q">Quantos endereços</label><input type="number" id="pn-srv-q" min="1" value="' + (ds.quantidade || 50) + '">' +
          '<label class="linha-check"><input type="checkbox" id="pn-nat"' + (nt.ativo ? ' checked' : '') + '> NAT (traduz os IPs de dentro para o IP de fora)</label>' +
          '<label for="pn-nat-f">Porta do lado de fora (Internet)</label><select id="pn-nat-f">' + d.portas.map(function (pt) { return '<option value="' + pt.id + '"' + ((nt.fora || 'p1') === pt.id ? ' selected' : '') + '>Porta ' + (+pt.id.slice(1) + 1) + '</option>'; }).join('') + '</select>' +
          '<h4>Conexão com a Internet (lado de fora)</h4><label for="pn-wan">Como este roteador recebe o endereço de fora</label><select id="pn-wan"><option value="">Configuro à mão</option><option value="dhcp"' + ((c.wan || {}).modo === 'dhcp' ? ' selected' : '') + '>DHCP do provedor</option><option value="pppoe"' + ((c.wan || {}).modo === 'pppoe' ? ' selected' : '') + '>PPPoE (usuário e senha do provedor)</option></select>' +
          '<label for="pn-wan-p">Porta do lado de fora</label><select id="pn-wan-p">' + d.portas.map(function (pt) { return '<option value="' + pt.id + '"' + (((c.wan || {}).porta || 'p1') === pt.id ? ' selected' : '') + '>Porta ' + (+pt.id.slice(1) + 1) + '</option>'; }).join('') + '</select>' +
          '<h4>Servidor PPPoE (para o roteador do provedor)</h4><label class="linha-check"><input type="checkbox" id="pn-ppp"' + ((c.servidorPppoe || {}).ativo ? ' checked' : '') + '> Atender clientes PPPoE</label><label for="pn-ppp-i">Primeiro endereço (posição na rede)</label><input type="number" id="pn-ppp-i" min="2" value="' + ((c.servidorPppoe || {}).inicio || 100) + '"><label for="pn-ppp-q">Quantos endereços</label><input type="number" id="pn-ppp-q" min="1" value="' + ((c.servidorPppoe || {}).quantidade || 50) + '">' +
          '<h4>Portas publicadas (redirecionamento)</h4><ul class="portas">' + ((c.redirecionamentos || []).length ? c.redirecionamentos.map(function (r, i) { return '<li>Porta ' + esc(r.portaExterna) + ' de fora → ' + esc(r.ipInterno) + ':' + esc(r.portaInterna) + ' <button type="button" data-rdr="' + i + '" aria-label="Apagar redirecionamento da porta ' + esc(r.portaExterna) + '">Apagar</button></li>'; }).join('') : '<li class="suave">Nenhuma. Sem isso, ninguém de fora consegue iniciar conversa com um computador de dentro.</li>') + '</ul>' +
          '<label for="pn-rd-e">Porta de fora</label><input type="number" id="pn-rd-e" min="1" max="65535" placeholder="8080"><label for="pn-rd-ip">IP do computador de dentro</label><input type="text" id="pn-rd-ip" placeholder="192.168.0.10"><label for="pn-rd-i">Porta do computador de dentro</label><input type="number" id="pn-rd-i" min="1" max="65535" placeholder="80"><button type="button" id="pn-rd-ok">Publicar porta</button>' +
          '<h4>IPv6 (RA/SLAAC)</h4><ul class="portas">' + d.portas.map(function (pt) { return '<li><label for="pn-v6-' + pt.id + '">Porta ' + (+pt.id.slice(1) + 1) + ': prefixo IPv6 anunciado (/64)</label><input type="text" id="pn-v6-' + pt.id + '" data-v6="' + pt.id + '" placeholder="2001:db8:1:1::/64" value="' + esc(pt.v6 || '') + '"></li>'; }).join('') + '</ul>';
      }
      return h;
    }
    /* VLAN: portas access/trunk no switch; subinterfaces no roteador (router-on-a-stick). */
    function secaoVLAN(d, t) {
      var comp = t ? t.comportamento : 'host'; if (comp !== 'switch' && comp !== 'roteador') return '';
      var h = '<h3>VLAN</h3>';
      if (comp === 'switch') {
        h += '<p class="suave">VLAN separa a rede em "redes virtuais" dentro do mesmo switch. Porta de <strong>acesso</strong> pertence a uma VLAN (o computador não vê etiqueta). Porta <strong>tronco</strong> leva várias VLANs, com uma etiqueta 802.1Q de 4 bytes. Sem nenhuma VLAN configurada, tudo é uma rede só.</p><ul class="portas">';
        d.portas.forEach(function (pt) {
          var v = pt.vlan || { modo: 'access', id: 1 }, n = +pt.id.slice(1) + 1, tr = v.modo === 'trunk';
          h += '<li><label for="pn-vm-' + pt.id + '">Porta ' + n + ': modo</label><select id="pn-vm-' + pt.id + '" data-vlan="' + pt.id + '"><option value="access"' + (tr ? '' : ' selected') + '>Acesso (uma VLAN)</option><option value="trunk"' + (tr ? ' selected' : '') + '>Tronco (várias VLANs)</option></select>' +
            (tr ? '<label for="pn-vp-' + pt.id + '">VLANs permitidas (vazio = todas)</label><input type="text" id="pn-vp-' + pt.id + '" data-vlan="' + pt.id + '" placeholder="10, 20" value="' + esc((v.permitidas || []).join(', ')) + '"><label for="pn-vn-' + pt.id + '">VLAN nativa (sem etiqueta)</label><input type="number" id="pn-vn-' + pt.id + '" data-vlan="' + pt.id + '" min="1" max="4094" value="' + (v.nativa || 1) + '">'
              : '<label for="pn-vi-' + pt.id + '">Número da VLAN</label><input type="number" id="pn-vi-' + pt.id + '" data-vlan="' + pt.id + '" min="1" max="4094" value="' + (v.id || 1) + '">') + '</li>';
        });
        return h + '</ul>';
      }
      h += '<p class="suave">Um roteador numa única porta de tronco pode atender várias VLANs com <strong>subinterfaces</strong> (router-on-a-stick). Escreva uma por vínculo, no formato VLAN:IP/prefixo, separadas por vírgula.</p><ul class="portas">';
      d.portas.forEach(function (pt) { h += '<li><label for="pn-sub-' + pt.id + '">Porta ' + (+pt.id.slice(1) + 1) + ': subinterfaces</label><input type="text" id="pn-sub-' + pt.id + '" data-sub="' + pt.id + '" placeholder="10:192.168.10.1/24, 20:192.168.20.1/24" value="' + esc((pt.subs || []).map(function (s) { return s.vlan + ':' + s.ip + '/' + s.prefixo; }).join(', ')) + '"></li>'; });
      return h + '</ul>';
    }
    /* VPN pela Internet (túnel entre dois roteadores) e "nuvem" MAN. */
    function secaoVPN(d, t) {
      var comp = t ? t.comportamento : 'host';
      if (t && t.id === 'man') return '<h3>Por dentro da nuvem</h3><p class="suave">A nuvem esconde os detalhes da rede metropolitana do provedor. Abra para ver como costuma ser por dentro.</p><p><button type="button" id="pn-abre-nuvem">Abrir a nuvem</button></p><div id="pn-nuvem" hidden></div>';
      if (comp !== 'roteador') return '';
      var proto = d.config.protocolo === 'ospf' ? 'ospf' : 'saltos', pr = '<h3>Roteamento automático</h3><p class="suave">Como este roteador escolhe caminhos quando o modo de rotas é automático. <strong>Menos saltos</strong> conta só quantos roteadores atravessa. <strong>OSPF</strong> soma custos que dependem da velocidade de cada enlace (10 Gb/s ÷ velocidade) e prefere o caminho mais rápido, mesmo com mais saltos. Use o mesmo em todos os roteadores. Para ver o algoritmo por dentro, use o botão Roteamento.</p><label for="pn-proto">Protocolo</label><select id="pn-proto"><option value="saltos"' + (proto === 'saltos' ? ' selected' : '') + '>Menos saltos (tipo RIP)</option><option value="ospf"' + (proto === 'ospf' ? ' selected' : '') + '>OSPF (menor custo)</option></select>';
      var v = d.config.vpn || {}, redes = (v.redes || []).map(function (x) { return x.rede + '/' + x.prefixo; }).join(', ');
      var bg = d.config.bgp || {}, bgr = (bg.redes || []).map(function (x) { return x.rede + '/' + x.prefixo; }).join(', ');
      pr += '<h3>BGP (sistema autônomo)</h3><p class="suave">Um AS é um conjunto de redes sob a mesma administração, com um número (ex.: 65001). Roteadores de AS diferentes que se enxergam na mesma rede abrem sessão eBGP; os do mesmo AS formam sessões iBGP. Deixe o AS vazio para não usar BGP. Em cada AS, todos os roteadores com BGP precisam ter o mesmo número.</p><label for="pn-bgp-as">Número do AS</label><input type="number" id="pn-bgp-as" min="1" max="4294967295" placeholder="65001" value="' + (bg.as || '') + '"><label for="pn-bgp-redes">Redes que este roteador anuncia (separadas por vírgula)</label><input type="text" id="pn-bgp-redes" placeholder="10.1.0.0/24" value="' + esc(bgr) + '">';
      if (bg.as) pr += politicasBgp(d);
      return pr + '<h3>VPN (túnel pela Internet)</h3><p class="suave">A VPN fecha o pacote original dentro de outro, cifrado, e o envia pela Internet até o roteador do outro lado, que o abre. Dá uma rede privada entre filiais sem alugar um link. Cada pacote ganha cerca de 73 bytes de cabeçalho extra.</p>' +
        '<label class="linha" for="pn-vpn"><input type="checkbox" id="pn-vpn"' + (v.ativo ? ' checked' : '') + '> Ligar o túnel VPN neste roteador</label>' +
        '<label for="pn-vpn-par">IP público do roteador do outro lado</label><input type="text" id="pn-vpn-par" placeholder="198.51.100.2" value="' + esc(v.par || '') + '">' +
        '<label for="pn-vpn-redes">Redes do outro lado (separadas por vírgula)</label><input type="text" id="pn-vpn-redes" placeholder="192.168.20.0/24" value="' + esc(redes) + '">';
    }
    function nuvemSVG() {
      var pops = [[100, 40, 'POP A'], [200, 90, 'POP B'], [100, 140, 'POP C'], [0, 90, 'POP D']];
      var h = '<svg viewBox="-20 0 280 180" role="img" aria-label="Anel metropolitano: quatro POPs ligados em anel, cada um com roteador de borda e ligação aos clientes" width="100%" height="180"><path d="M100 40L200 90L100 140L0 90Z" fill="none" stroke="currentColor" stroke-width="3"/>';
      pops.forEach(function (p) { h += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="14" fill="var(--painel)" stroke="currentColor" stroke-width="3"/><text x="' + p[0] + '" y="' + (p[1] + 4) + '" text-anchor="middle" font-size="9" fill="currentColor">' + p[2].slice(4) + '</text><path d="M' + p[0] + ' ' + (p[1] + (p[1] < 90 ? -14 : 14)) + 'l0 ' + (p[1] < 90 ? -10 : 10) + '" stroke="currentColor" stroke-width="2"/>'; });
      return h + '<text x="50" y="100" font-size="9" fill="currentColor">anel de fibra</text></svg>';
    }
    /* Vizinhos eBGP e políticas (relação comercial, local-pref, MED, prepend, prefix-lists). */
    function politicasBgp(d) {
      var proj = modelo.projeto, C = BC.catalogo, meu = +d.config.bgp.as, vz = d.config.bgp.vizinhos || {}, ach = {}, h = '';
      BC.enderecos.segmentos(proj).forEach(function (s) {
        if (!s.some(function (e) { return e.dev === d.id; })) return;
        s.forEach(function (e) { var o = modelo.dispositivo(e.dev), t = o && C.dispositivo(o.tipo); if (o && o.id !== d.id && t && t.comportamento === 'roteador' && o.config.bgp && +o.config.bgp.as > 0 && +o.config.bgp.as !== meu) ach[o.id] = o; });
      });
      var ids = Object.keys(ach); if (!ids.length) return '<p class="suave">Nenhum vizinho eBGP encontrado: ligue este roteador a outro com AS diferente.</p>';
      h += '<h4>Vizinhos e políticas</h4><p class="suave">A <strong>relação</strong> define a preferência padrão (cliente 200, par 100, provedor 50) e a regra de trânsito: o que veio de um par ou provedor não é repassado a outro par ou provedor. <strong>Preferência local</strong> manda mais que o AS-PATH. <strong>MED</strong> sugere ao vizinho qual entrada usar (menor vence). <strong>Prepend</strong> repete o seu AS para tornar o caminho menos atraente. As prefix-lists bloqueiam prefixos (separe por vírgula, ex.: 10.4.0.0/24).</p>';
      ids.forEach(function (id) {
        var o = ach[id], c = vz[id] || {}, f = 'pn-bv-' + id.replace(/[^a-z0-9]/gi, '');
        h += '<fieldset class="bgp-viz"><legend>' + esc(o.nome) + ' (AS' + o.config.bgp.as + ')</legend>' +
          '<label for="' + f + '-r">Este vizinho é meu…</label><select id="' + f + '-r" data-bgpviz="' + id + '" data-campo="relacao">' + [['', 'sem relação definida'], ['cliente', 'cliente (me paga)'], ['par', 'par (troca de tráfego)'], ['provedor', 'provedor (eu pago)']].map(function (x) { return '<option value="' + x[0] + '"' + ((c.relacao || '') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' +
          [['lp', 'Preferência local (vazio = padrão)', 'number'], ['med', 'MED enviado a ele', 'number'], ['prepend', 'Prepend (0 a 5) ao anunciar a ele', 'number'], ['negarEntrada', 'Prefix-list de ENTRADA (bloquear)', 'text'], ['negarSaida', 'Prefix-list de SAÍDA (não anunciar)', 'text']].map(function (x) {
            return '<label for="' + f + '-' + x[0] + '">' + x[1] + '</label><input type="' + x[2] + '" id="' + f + '-' + x[0] + '" data-bgpviz="' + id + '" data-campo="' + x[0] + '" value="' + esc(Array.isArray(c[x[0]]) ? c[x[0]].join(', ') : (c[x[0]] === undefined ? '' : c[x[0]])) + '">'; }).join('') + '</fieldset>';
      });
      return h;
    }
    /* SDN: controlador (global do projeto) e regras manuais na tabela de fluxos do switch. */
    function secaoSDN(d, t) {
      if (!t || t.id !== 'switch-sdn') return '';
      var proj = modelo.projeto, sdn = proj.sdn || { controlador: 'caminho', latencia: 0.005 }, regras = (d.config.sdn && d.config.sdn.regras) || [], C = BC.catalogo;
      var hosts = proj.dispositivos.filter(function (x) { var tt = C.dispositivo(x.tipo); return tt && tt.comportamento === 'host'; });
      var nm = function (id) { var x = modelo.dispositivo(id); return x ? x.nome : '?'; };
      var op = function (lista, sel) { return lista.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(sel) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); };
      var h = '<h3>SDN: controlador e tabela de fluxos</h3><p class="suave">Este switch não decide sozinho. Ele compara cada quadro com a <strong>tabela de fluxos</strong> (regras com prioridade). Se nenhuma regra casa, manda o quadro ao <strong>controlador</strong> (packet-in), que escolhe o caminho e instala regras (flow-mod). Uma regra manual de prioridade maior (as do controlador têm 10) vence.</p>' +
        '<label for="pn-sdn-c">Controlador do projeto</label><select id="pn-sdn-c">' + op([['caminho', 'Caminho mais curto (conhece toda a rede)'], ['aprendizado', 'Aprendizado (como um switch comum)'], ['nenhum', 'Nenhum (só as regras manuais)']], sdn.controlador) + '</select>' +
        '<label for="pn-sdn-l">Atraso até o controlador (ms)</label><input type="number" id="pn-sdn-l" min="0.1" step="0.1" value="' + (+sdn.latencia * 1000) + '">';
      h += '<h4>Regras manuais</h4>' + (regras.length ? '<ul class="portas">' + regras.map(function (r, i) { return '<li>Prioridade ' + (r.prioridade || 100) + ': ' + (r.destino ? 'destino ' + esc(nm(r.destino)) : '') + (r.origem ? ' origem ' + esc(nm(r.origem)) : '') + (r.proto ? ' ' + esc(String(r.proto).toUpperCase()) : '') + (!r.destino && !r.origem && !r.proto ? 'qualquer quadro' : '') + ' → ' + (r.acao === 'encaminhar' ? 'porta ' + (+String(r.porta).slice(1) + 1) : esc(r.acao)) + ' <button type="button" data-sdn-rm="' + i + '" aria-label="Remover regra ' + (i + 1) + '">Remover</button></li>'; }).join('') + '</ul>' : '<p class="suave">Nenhuma regra manual.</p>');
      var hs = [['', 'qualquer']].concat(hosts.map(function (x) { return [x.id, x.nome]; })), pts = d.portas.map(function (x) { return [x.id, 'porta ' + (+x.id.slice(1) + 1)]; });
      h += '<fieldset><legend>Nova regra</legend><label for="pn-sr-pri">Prioridade (maior vence)</label><input type="number" id="pn-sr-pri" min="1" max="1000" value="100"><label for="pn-sr-dst">Destino final</label><select id="pn-sr-dst">' + op(hs, '') + '</select><label for="pn-sr-org">Origem</label><select id="pn-sr-org">' + op(hs, '') + '</select><label for="pn-sr-pro">Protocolo</label><select id="pn-sr-pro">' + op([['', 'qualquer'], ['tcp', 'TCP'], ['udp', 'UDP'], ['icmp', 'ICMP (ping)']], '') + '</select><label for="pn-sr-aco">Ação</label><select id="pn-sr-aco">' + op([['encaminhar', 'encaminhar pela porta…'], ['inundar', 'inundar'], ['descartar', 'descartar'], ['controlador', 'perguntar ao controlador']], 'encaminhar') + '</select><label for="pn-sr-por">Porta de saída</label><select id="pn-sr-por">' + op(pts, '') + '</select><p><button type="button" id="pn-sr-add">Adicionar regra</button></p></fieldset>';
      return h;
    }
    var wifiDev = null;
    function wifiAssoc(d, ap) {
      var Wf = BC.wifi, as = Wf.associar(modelo.projeto).filter(function (x) { return x.sta === d.id || x.ap === d.id; }), nm = function (id) { var x = modelo.dispositivo(id); return x ? x.nome : '?'; };
      return as.length ? '<ul>' + as.map(function (x) { return '<li>' + esc(nm(x.sta)) + ' ⇄ ' + esc(nm(x.ap)) + ': ' + x.dist.toFixed(1) + ' m, ' + BC.util.fmtTaxa(x.taxa) + '</li>'; }).join('') + '</ul>' : '<p class="suave">Nenhum aparelho associado. ' + (ap ? 'Ponha um aparelho com Wi-Fi dentro do círculo.' : 'Aproxime este aparelho de um ponto de acesso ou aumente o alcance.') + '</p>';
    }
    modelo.aoMudar(function (tipo) { var el = wifiDev && $('pn-wf-as'), d = el && modelo.dispositivo(wifiDev); if (el && d && (tipo === 'posicao' || tipo === 'dispositivos' || tipo === 'tudo')) el.innerHTML = wifiAssoc(d, d.tipo === 'ap'); });
    function secaoWifi(d, t) {
      var Wf = BC.wifi; if (!Wf || !t || (t.id !== 'ap' && t.comportamento !== 'host')) return '';
      var ap = t.id === 'ap', cfg = (d.config && d.config.wifi) || {}, ativo = ap || cfg.ativo, h = '<h3>Wi-Fi (rede sem fio)</h3><p class="suave">Aparelhos sem fio dividem o mesmo ar. Antes de falar, cada um <strong>escuta</strong> o meio (CSMA/CA): se está livre, espera um tempo sorteado (recuo) e transmite; quem recebe responde com um <strong>ACK</strong>. Sem ACK, tenta de novo com recuo maior. Não dá para detectar colisão no ar, por isso o ACK. O alcance aparece como um círculo tracejado no desenho; arraste os aparelhos para ver a associação mudar.</p>';
      if (!ap) h += '<label class="linha" for="pn-wf-on"><input type="checkbox" id="pn-wf-on"' + (cfg.ativo ? ' checked' : '') + '> Usar Wi-Fi neste aparelho</label>';
      if (ativo) {
        var al = Wf.alcance(d);
        h += '<label for="pn-wf-alc">Alcance do sinal (metros)</label><div class="linha"><input type="range" id="pn-wf-alc" min="' + Wf.ALCANCE_MIN + '" max="' + Wf.ALCANCE_MAX + '" value="' + al + '" aria-describedby="pn-wf-alc-v"><output id="pn-wf-alc-v" for="pn-wf-alc">' + al + ' m</output></div><p class="suave">Escala do desenho: ' + Wf.PX_POR_M + ' pixels por metro. Perto do limite do alcance a taxa cai (54, 24 e 6 Mb/s).</p>';
        wifiDev = d.id; h += '<h4>Associações</h4><div id="pn-wf-as" aria-live="polite">' + wifiAssoc(d, ap) + '</div>';
      }
      if (ap) h += '<label class="linha" for="pn-wf-rts"><input type="checkbox" id="pn-wf-rts"' + ((modelo.projeto.wifi && modelo.projeto.wifi.rtscts) ? ' checked' : '') + '> RTS/CTS (vale para a rede toda): o emissor pede a vez e o ponto de acesso avisa todo mundo para esperar. Resolve o terminal escondido.</label>';
      return h;
    }
    function secaoIP(d, t) {
      var comp = t ? t.comportamento : 'host', I = BC.ip;
      if (comp === 'hub' || comp === 'switch') return '<h3>Endereço IP</h3><p class="suave">' + esc(t.nome) + ' trabalha só na camada de enlace (ou abaixo): não tem endereço IP.</p>';
      var h = '<h3>Endereço IP</h3><p class="suave">Cada interface precisa de um endereço e de uma máscara. Equipamentos na mesma rede têm o mesmo prefixo. Para sair da rede, o computador usa o gateway.</p><ul class="portas">';
      d.portas.forEach(function (pt) {
        h += '<li><label for="pn-ip-' + pt.id + '">Porta ' + (+pt.id.slice(1) + 1) + ': endereço IP</label><input type="text" id="pn-ip-' + pt.id + '" data-ip="' + pt.id + '" inputmode="decimal" placeholder="192.168.1.10" value="' + esc(pt.ip || '') + '">' +
          '<label for="pn-pf-' + pt.id + '">Máscara (24 ou 255.255.255.0)</label><input type="text" id="pn-pf-' + pt.id + '" data-pref="' + pt.id + '" value="' + (pt.ip ? esc(pt.prefixo === undefined ? 24 : pt.prefixo) : '') + '">' +
          (pt.ip && pt.prefixo !== undefined && I.lerPrefixo(pt.prefixo) !== null ? '<div class="suave">Máscara ' + I.mascaraTexto(pt.prefixo) + ' · rede ' + I.paraTexto(I.rede(pt.ip, pt.prefixo) || 0) + '/' + pt.prefixo + '</div>' : '') + '</li>';
      });
      h += '</ul><p class="alerta" id="pn-ip-erro" role="alert" hidden></p>';
      if (comp === 'host') h += '<label for="pn-gw">Gateway (roteador desta rede)</label><input type="text" id="pn-gw" placeholder="192.168.1.1" value="' + esc(d.config.gateway || '') + '">';
      else {
        h += '<label for="pn-modo">Rotas do roteador</label><select id="pn-modo"><option value="automatico"' + (d.config.modoRota !== 'manual' ? ' selected' : '') + '>Automático (aprende as redes vizinhas)</option><option value="manual"' + (d.config.modoRota === 'manual' ? ' selected' : '') + '>Manual (só o que eu escrever)</option></select>';
        var rs = d.config.rotas || [];
        h += '<h4>Rotas escritas por você</h4><ul class="portas">' + (rs.length ? rs.map(function (r, i) { return '<li>' + esc(r.rede) + '/' + esc(r.prefixo) + ' via ' + esc(r.via) + ' <button type="button" data-rdel="' + i + '" aria-label="Apagar a rota ' + esc(r.rede) + '/' + esc(r.prefixo) + '">Apagar</button></li>'; }).join('') : '<li class="suave">Nenhuma. A rota padrão é 0.0.0.0 com máscara 0.</li>') + '</ul>' +
          '<label for="pn-r-rede">Nova rota: rede de destino</label><input type="text" id="pn-r-rede" placeholder="192.168.3.0"><label for="pn-r-pf">Máscara</label><input type="text" id="pn-r-pf" placeholder="24"><label for="pn-r-via">Próximo salto (via)</label><input type="text" id="pn-r-via" placeholder="192.168.2.2"><button type="button" id="pn-r-ok">Adicionar rota</button>';
      }
      return h;
    }
    function tabelas(d) {
      var tb = ctx.tabelas ? ctx.tabelas(d.id) : null, t = BC.catalogo.dispositivo(d.tipo);
      if (!tb) return '<p class="suave">As tabelas são montadas durante a simulação. Abra a vista <strong>Tempo</strong> e toque a animação: aqui aparecerão o que ' + esc(d.nome) + ' aprendeu.</p>';
      var h = '<p class="suave">Estado no tempo ' + esc(BC.util.fmtTempo(tb.t)) + '.</p>';
      if (t && t.comportamento === 'switch') { var ks = Object.keys(tb.mac || {}); h += '<h3>Tabela de endereços MAC</h3>' + (ks.length ? '<table class="med"><thead><tr><th scope="col">MAC</th><th scope="col">Porta</th></tr></thead><tbody>' + ks.map(function (k) { return '<tr><td>' + esc(k) + '</td><td>' + (+String(tb.mac[k]).slice(1) + 1) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p>Ainda vazia: o switch aprende quando vê quadros passando.</p>'); }
      if (t && t.id === 'switch-sdn') { h = h.replace(/<h3>Tabela de endereços MAC<\/h3>[\s\S]*?(?=<h3>|$)/, ''); }
      if (t && (t.comportamento === 'host' || t.comportamento === 'roteador')) {
        var as = Object.keys(tb.arp || {}); h += '<h3>Tabela ARP (IP → MAC)</h3>' + (as.length ? '<table class="med"><thead><tr><th scope="col">IP</th><th scope="col">MAC</th></tr></thead><tbody>' + as.map(function (k) { return '<tr><td>' + esc(k) + '</td><td>' + esc(tb.arp[k]) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p>Ainda vazia: o ARP pergunta "quem tem este IP?" quando precisa.</p>');
      }
      if (tb.fluxos) h += '<h3>Tabela de fluxos (SDN)</h3>' + (tb.fluxos.length ? '<table class="med"><thead><tr><th scope="col">Prior.</th><th scope="col">Quem pôs</th><th scope="col">Casa com</th><th scope="col">Ação</th><th scope="col">Pacotes</th><th scope="col">Bytes</th></tr></thead><tbody>' + tb.fluxos.map(function (r) { return '<tr><td>' + r.prioridade + '</td><td>' + (r.fonte === 'manual' ? 'professor/aluno' : 'controlador') + '</td><td>' + esc(r.casa) + '</td><td>' + esc(r.acao) + '</td><td>' + r.pacotes + '</td><td>' + r.bytes + '</td></tr>'; }).join('') + '</tbody></table>' : '<p>Vazia: o switch ainda não recebeu regras. O primeiro quadro vai ao controlador (packet-in).</p>');
      if (tb.dhcp && tb.dhcp.servidor) h += '<h3>Concessões DHCP</h3>' + (tb.dhcp.concessoes.length ? '<table class="med"><thead><tr><th scope="col">MAC do cliente</th><th scope="col">IP concedido</th></tr></thead><tbody>' + tb.dhcp.concessoes.map(function (x) { return '<tr><td>' + esc(x.mac) + '</td><td>' + esc(x.ip) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="suave">Nenhum cliente pediu endereço ainda.</p>');
      if (tb.dhcp && tb.dhcp.cliente) h += '<h3>DHCP deste computador</h3><p>' + esc({ procurando: 'procurando um servidor (discover)', pedindo: 'pedindo o endereço oferecido (request)', ok: 'endereço recebido', falhou: 'nenhum servidor respondeu' }[tb.dhcp.estado] || 'ainda não começou') + '.</p>';
      if (tb.nat && tb.nat.length) h += '<h3>Tabela NAT</h3><table class="med"><thead><tr><th scope="col">Protocolo</th><th scope="col">Dentro (IP:porta)</th><th scope="col">Fora (IP:porta)</th><th scope="col">Destino</th><th scope="col">Pacotes</th></tr></thead><tbody>' + tb.nat.map(function (x) { return '<tr><td>' + esc(x.proto) + (x.tipo === 'redir' ? ' (porta publicada)' : '') + '</td><td>' + esc(x.interno) + '</td><td>' + esc(x.externo) + '</td><td>' + esc(x.destino) + '</td><td>' + x.pacotes + '</td></tr>'; }).join('') + '</tbody></table>';
      else if (t && t.comportamento === 'roteador' && modelo.dispositivo(d.id).config.nat && modelo.dispositivo(d.id).config.nat.ativo) h += '<h3>Tabela NAT</h3><p class="suave">Vazia: ninguém de dentro falou com o lado de fora ainda.</p>';
      if (t && t.comportamento === 'roteador') h += '<h3>Tabela de rotas</h3>' + (tb.rotas && tb.rotas.length ? '<table class="med"><thead><tr><th scope="col">Rede</th><th scope="col">Próximo salto</th><th scope="col">Porta</th><th scope="col">Origem</th></tr></thead><tbody>' + tb.rotas.map(function (r) { return '<tr><td>' + esc(r.rede) + '/' + r.prefixo + '</td><td>' + esc(r.via || 'direto') + '</td><td>' + (+String(r.porta).slice(1) + 1) + '</td><td>' + esc(r.tipo) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p>Sem rotas (a rede não tem endereços IP).</p>');
      return h;
    }
    function dispositivo(d) {
      tema = { tipo: 'disp', id: d.id };
      var t = BC.catalogo.dispositivo(d.tipo), p = modelo.projeto, ligados = {};
      p.cabos.forEach(function (c) { if (c.a[0] === d.id) ligados[c.a[1]] = c; if (c.b[0] === d.id) ligados[c.b[1]] = c; });
      var h = '<h2>' + esc(d.nome) + '</h2><div role="tablist" aria-label="Abas do item" class="abas">' +
        '<button type="button" role="tab" id="aba-fisico" aria-selected="' + (aba === 'fisico') + '" class="aba">Físico</button>' +
        '<button type="button" role="tab" id="aba-config" aria-selected="' + (aba === 'config') + '" class="aba">Configuração</button>' +
        '<button type="button" role="tab" id="aba-trafego" aria-selected="' + (aba === 'trafego') + '" class="aba">Tráfego</button>' +
        '<button type="button" role="tab" id="aba-camadas" aria-selected="' + (aba === 'camadas') + '" class="aba">Camadas</button>' +
        '<button type="button" role="tab" id="aba-tabelas" aria-selected="' + (aba === 'tabelas') + '" class="aba">Tabelas</button></div>';
      if (aba === 'fisico') {
        h += '<div role="tabpanel" aria-labelledby="aba-fisico"><label for="pn-nome">Nome</label><input type="text" id="pn-nome" maxlength="30" value="' + esc(d.nome) + '">' +
          '<label for="pn-trocar">Trocar por…</label><div class="linha"><select id="pn-trocar">' +
          BC.catalogo.dispositivos.filter(function (x) { return x.id !== d.tipo && (!ctx.permitido || ctx.permitido(x.id)); }).map(function (x) { return '<option value="' + x.id + '">' + esc(x.nome) + '</option>'; }).join('') +
          '</select><button type="button" id="pn-trocar-ok" title="Troca o tipo mantendo posição e os cabos que couberem">Trocar</button></div>' +
          '<h3>Portas</h3><ul class="portas">';
        d.portas.forEach(function (pt) {
          var c = ligados[pt.id];
          h += '<li><label for="pn-nic-' + pt.id + '">Porta ' + (+pt.id.slice(1) + 1) + ' (placa)</label><select id="pn-nic-' + pt.id + '" data-porta="' + pt.id + '">' + opcoes(nicsCom(pt.nic), pt.nic) + '</select><label for="pn-nicm-' + pt.id + '">Porta ' + (+pt.id.slice(1) + 1) + ': ou outra taxa (Mb/s, até 10000)</label><input type="number" id="pn-nicm-' + pt.id + '" data-nicm="' + pt.id + '" min="0.001" step="any" placeholder="ex.: 0,5">' +
            (c ? '<div class="cabo-info">' + glifo(BC.estadoCabo.pontas(modelo.projeto, c, ctx.estadoSim ? ctx.estadoSim() : null)[c.a[0] === d.id ? 'a' : 'b'].estado) + ' Cabo: ' + esc(descCabo(c, d.id)) + ' <button type="button" data-cabo="' + c.id + '" class="editar-cabo">Editar cabo</button></div>' : '<div class="cabo-info suave">Livre</div>') + '</li>';
        });
        h += '</ul>' + (['roteador', 'switch', 'hub'].indexOf(t ? t.comportamento : '') >= 0 && d.tipo !== 'ap' ? '<div class="linha"><label for="pn-nport">Número de portas</label><input type="number" id="pn-nport" min="2" max="48" value="' + d.portas.length + '"><button type="button" id="pn-nport-ok">Aplicar</button></div>' : '');
        var livre = modelo.portaLivre(d.id), outros = p.dispositivos.filter(function (x) { return x.id !== d.id && modelo.portaLivre(x.id); });
        if (livre && outros.length) {
          h += '<h3>Ligar a…</h3><label for="pn-lig-dest">Dispositivo</label><select id="pn-lig-dest">' + outros.map(function (x) { return '<option value="' + x.id + '">' + esc(x.nome) + '</option>'; }).join('') + '</select>' +
            '<label for="pn-lig-tipo">Cabo</label><select id="pn-lig-tipo">' + opcoes(tiposCabo(), 'auto') + '</select><label for="pn-lig-comp">Comprimento (m)</label><input type="number" id="pn-lig-comp" min="1" max="4000000" value="10">' +
            '<button type="button" id="pn-lig-ok">Ligar</button>';
        } else h += '<p class="suave">' + (livre ? 'Não há outro dispositivo com porta livre para ligar.' : 'Todas as portas deste dispositivo estão em uso.') + '</p>';
        h += '<p><button type="button" id="pn-apagar">Apagar dispositivo</button></p></div>';
      } else if (aba === 'tabelas') {
        h += '<div role="tabpanel" aria-labelledby="aba-tabelas"><div id="tab-conteudo">' + tabelas(d) + '</div></div>';
      } else if (aba === 'camadas') {
        h += '<div role="tabpanel" aria-labelledby="aba-camadas"><p class="suave">Em quais camadas ' + esc(d.nome) + ' trabalha. Camadas OSI e, ao lado, a família TCP/IP.</p><ol class="camadas" reversed>';
        BC.catalogo.ficha(d.tipo).slice().reverse().forEach(function (c) {
          h += '<li class="' + (c.atua ? 'atua' : 'nao-atua') + '"><strong>' + c.n + '. ' + esc(c.osi) + '</strong> <span class="suave">(' + esc(c.tcp) + ') — ' + esc(c.nome) + '</span><br>' + (c.atua ? '<span class="sel-marca">✓ atua</span> ' : '<span class="sel-marca">— não atua</span> ') + esc(c.funcao) + (c.dados ? '<br><em>Dados que guarda:</em> ' + esc(c.dados) : '') + '</li>';
        });
        h += '</ol></div>';
      } else if (aba === 'trafego') {
        var meus = p.envios.map(function (e, i) { return { e: e, i: i }; }).filter(function (x) { return x.e.de === d.id || x.e.para === d.id; });
        h += '<div role="tabpanel" aria-labelledby="aba-trafego"><p class="suave">Envios em que ' + esc(d.nome) + ' é emissor ou receptor.</p>';
        if (meus.length) { h += '<ul class="trafego">'; meus.forEach(function (x) { var o = modelo.dispositivo(x.e.de === d.id ? x.e.para : x.e.de); h += '<li>Envio ' + (x.i + 1) + ': ' + (x.e.de === d.id ? 'envia para ' : 'recebe de ') + esc(o ? o.nome : '?') + ' <button type="button" data-envio="' + x.e.id + '" class="editar-envio">Editar</button></li>'; }); h += '</ul>'; }
        else h += '<p>Nenhum envio.</p>';
        h += '<p><button type="button" id="pn-novo-envio">Novo envio a partir daqui</button></p></div>';
      } else {
        h += '<div role="tabpanel" aria-labelledby="aba-config"><dl><dt>Tipo</dt><dd>' + esc(t ? t.nome : d.tipo) + '</dd><dt>Camadas em que atua</dt><dd>' + (t ? t.camadas.join(', ') : '') +
          '</dd><dt>Endereço MAC</dt><dd>' + esc(d.config.mac) + '</dd></dl><p>' + esc(t ? t.dica : '') + '</p><h3>Fila de saída por porta</h3><p class="suave">Quantos pacotes cabem esperando para sair. Fila pequena perde pacotes mais cedo.</p><ul class="portas">';
        d.portas.forEach(function (pt) { h += '<li><label for="pn-fila-' + pt.id + '">Porta ' + (+pt.id.slice(1) + 1) + ': pacotes na fila</label><input type="number" id="pn-fila-' + pt.id + '" data-porta="' + pt.id + '" min="1" max="1000" value="' + pt.fila + '"><label for="pn-disc-' + pt.id + '">Disciplina da fila da porta ' + (+pt.id.slice(1) + 1) + '</label><select id="pn-disc-' + pt.id + '" data-disc="' + pt.id + '">' + opcoes([['fifo', 'FIFO (primeiro a chegar, primeiro a sair)'], ['sfq', 'SFQ (justa entre fluxos)']], pt.disc || 'fifo') + '</select></li>'; });
        h += '</ul>' + secaoVLAN(d, t) + secaoSDN(d, t) + secaoVPN(d, t) + secaoWifi(d, t) + secaoIP(d, t) + secaoServicos(d, t) + '</div>';
      }
      corpo.innerHTML = h; ligarDispositivo(d);
    }

    function ligarDispositivo(d) {
      function acao(f) { return function (ev) { var foco = ev.target.id; f(ev); if (modelo.dispositivo(d.id)) { dispositivo(modelo.dispositivo(d.id)); var e = foco && $(foco); if (e) e.focus(); } }; }
      $('aba-fisico').addEventListener('click', function () { aba = 'fisico'; dispositivo(d); $('aba-fisico').focus(); });
      $('aba-config').addEventListener('click', function () { aba = 'config'; dispositivo(d); $('aba-config').focus(); });
      $('aba-trafego').addEventListener('click', function () { aba = 'trafego'; dispositivo(d); $('aba-trafego').focus(); });
      $('aba-camadas').addEventListener('click', function () { aba = 'camadas'; dispositivo(d); $('aba-camadas').focus(); });
      $('aba-tabelas').addEventListener('click', function () { aba = 'tabelas'; dispositivo(d); $('aba-tabelas').focus(); });
      corpo.querySelectorAll('input[data-ip]').forEach(function (inp) {
        inp.addEventListener('change', function () {
          var id = inp.getAttribute('data-ip'), pf = $('pn-pf-' + id), erro = $('pn-ip-erro'), pt = modelo.dispositivo(d.id).portas.filter(function (x) { return x.id === id; })[0];
          if (inp.value.trim() === '') { modelo.configurarPorta(d.id, id, { ip: '' }); dispositivo(modelo.dispositivo(d.id)); ctx.aviso('Endereço IP removido'); return; }
          var prefixo = pf.value.trim() === '' ? (pt.prefixo === undefined ? 24 : pt.prefixo) : BC.ip.lerPrefixo(pf.value), msg = BC.ip.conferir(inp.value.trim(), prefixo);
          if (msg) { erro.textContent = msg; erro.hidden = false; ctx.aviso(msg); return; }
          modelo.configurarPorta(d.id, id, { ip: inp.value.trim(), prefixo: prefixo }); dispositivo(modelo.dispositivo(d.id)); ctx.aviso('Endereço IP guardado'); var e = $('pn-ip-' + id); if (e) e.focus();
        });
      });
      corpo.querySelectorAll('input[data-pref]').forEach(function (inp) {
        inp.addEventListener('change', function () {
          var id = inp.getAttribute('data-pref'), pt = modelo.dispositivo(d.id).portas.filter(function (x) { return x.id === id; })[0], erro = $('pn-ip-erro'), prefixo = BC.ip.lerPrefixo(inp.value);
          if (prefixo === null) { erro.textContent = 'Máscara inválida. Use um número de 0 a 32 ou algo como 255.255.255.0.'; erro.hidden = false; ctx.aviso(erro.textContent); return; }
          if (!pt.ip) { erro.textContent = 'Escreva primeiro o endereço IP.'; erro.hidden = false; return; }
          var msg = BC.ip.conferir(pt.ip, prefixo); if (msg) { erro.textContent = msg; erro.hidden = false; ctx.aviso(msg); return; }
          modelo.configurarPorta(d.id, id, { prefixo: prefixo }); dispositivo(modelo.dispositivo(d.id)); ctx.aviso('Máscara guardada'); var e = $('pn-pf-' + id); if (e) e.focus();
        });
      });
      var gw = $('pn-gw'); if (gw) gw.addEventListener('change', function () {
        if (gw.value.trim() && !BC.ip.valido(gw.value.trim())) { ctx.aviso('O gateway precisa ser um endereço IP válido, como 192.168.1.1'); return; }
        modelo.configurarDispositivo(d.id, { gateway: gw.value }); ctx.aviso('Gateway guardado'); });
      var vlans = {}; corpo.querySelectorAll('[data-vlan]').forEach(function (el) { vlans[el.getAttribute('data-vlan')] = 1; });
      Object.keys(vlans).forEach(function (pid) {
        corpo.querySelectorAll('[data-vlan="' + pid + '"]').forEach(function (el) { el.addEventListener('change', function () {
          var modo = $('pn-vm-' + pid).value, v;
          if (modo === 'trunk') { var tx = $('pn-vp-' + pid), nv = $('pn-vn-' + pid); v = { modo: 'trunk', nativa: nv ? +nv.value : 1, permitidas: tx ? tx.value.split(/[ ,;]+/).filter(Boolean).map(Number).filter(function (x) { return x >= 1 && x <= 4094; }) : [] }; }
          else { var iv = $('pn-vi-' + pid); v = { modo: 'access', id: iv ? +iv.value : 1 }; }
          modelo.configurarPorta(d.id, pid, { vlan: v }); dispositivo(modelo.dispositivo(d.id)); ctx.aviso('Porta ' + (+pid.slice(1) + 1) + ': ' + (v.modo === 'trunk' ? 'tronco' : 'acesso, VLAN ' + v.id)); var e = $(el.id); if (e) e.focus(); }); });
      });
      corpo.querySelectorAll('input[data-sub]').forEach(function (inp) { inp.addEventListener('change', function () {
        var itens = inp.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean), subs = [], ruim = false;
        itens.forEach(function (x) { var m = /^(\d{1,4})\s*:\s*([0-9.]+)\/(\d{1,2})$/.exec(x); if (!m || +m[1] < 1 || +m[1] > 4094 || !BC.ip.valido(m[2]) || +m[3] > 32) ruim = true; else subs.push({ vlan: +m[1], ip: m[2], prefixo: +m[3] }); });
        if (ruim) { ctx.aviso('Use o formato 10:192.168.10.1/24, separando as subinterfaces por vírgula'); return; }
        modelo.configurarPorta(d.id, inp.getAttribute('data-sub'), { subs: subs }); dispositivo(modelo.dispositivo(d.id)); ctx.aviso('Subinterfaces guardadas'); }); });
      var wo = $('pn-wf-on'); if (wo) wo.addEventListener('change', function () { modelo.configurarDispositivo(d.id, { wifi: { ativo: wo.checked } }); dispositivo(modelo.dispositivo(d.id)); ctx.aviso(wo.checked ? 'Wi-Fi ligado' : 'Wi-Fi desligado'); });
      var wa = $('pn-wf-alc'); if (wa) { wa.addEventListener('input', function () { $('pn-wf-alc-v').textContent = wa.value + ' m'; }); wa.addEventListener('change', function () { modelo.configurarDispositivo(d.id, { wifi: { alcance: +wa.value } }); dispositivo(modelo.dispositivo(d.id)); ctx.aviso('Alcance: ' + wa.value + ' metros'); var e = $('pn-wf-alc'); if (e) e.focus(); }); }
      var wr = $('pn-wf-rts'); if (wr) wr.addEventListener('change', function () { modelo.definirWifi({ rtscts: wr.checked }); ctx.aviso(wr.checked ? 'RTS/CTS ligado' : 'RTS/CTS desligado'); });
      corpo.querySelectorAll('select[data-disc]').forEach(function (sel) {
        sel.addEventListener('change', function () { modelo.configurarPorta(d.id, sel.getAttribute('data-disc'), { disc: sel.value }); ctx.aviso(sel.value === 'sfq' ? 'Fila SFQ: cada fluxo tem a sua vez' : 'Fila FIFO'); var e = $('pn-disc-' + sel.getAttribute('data-disc')); if (e) e.focus(); });
      });
      var sc = $('pn-sdn-c'); if (sc) { sc.addEventListener('change', function () { modelo.definirSdn({ controlador: sc.value }); ctx.aviso('Controlador: ' + sc.options[sc.selectedIndex].text); }); $('pn-sdn-l').addEventListener('change', function () { modelo.definirSdn({ latencia: Math.max(0.0001, (+$('pn-sdn-l').value || 5) / 1000) }); ctx.aviso('Atraso até o controlador guardado'); }); }
      var sa = $('pn-sr-add'); if (sa) sa.addEventListener('click', function () {
        var dd = modelo.dispositivo(d.id), regs = ((dd.config.sdn || {}).regras || []).slice(), acao = $('pn-sr-aco').value, por = $('pn-sr-por').value;
        if (acao === 'encaminhar' && !por) { ctx.aviso('Escolha a porta de saída da regra'); return; }
        regs.push({ prioridade: Math.max(1, Math.min(1000, Math.round(+$('pn-sr-pri').value) || 100)), destino: $('pn-sr-dst').value, origem: $('pn-sr-org').value, proto: $('pn-sr-pro').value, acao: acao, porta: acao === 'encaminhar' ? por : '' });
        modelo.configurarDispositivo(d.id, { sdn: { regras: regs } }); dispositivo(modelo.dispositivo(d.id)); ctx.aviso('Regra adicionada'); });
      corpo.querySelectorAll('[data-sdn-rm]').forEach(function (b) { b.addEventListener('click', function () { var regs = ((modelo.dispositivo(d.id).config.sdn || {}).regras || []).slice(); regs.splice(+b.getAttribute('data-sdn-rm'), 1); modelo.configurarDispositivo(d.id, { sdn: { regras: regs } }); dispositivo(modelo.dispositivo(d.id)); ctx.aviso('Regra removida'); }); });
      var pro = $('pn-proto'); if (pro) pro.addEventListener('change', function () { modelo.configurarDispositivo(d.id, { protocolo: pro.value }); ctx.aviso('Protocolo de roteamento: ' + (pro.value === 'ospf' ? 'OSPF (menor custo)' : 'menos saltos')); });
      function guardarBgp() {
        var as = Math.round(+$('pn-bgp-as').value) || 0, rs = $('pn-bgp-redes').value.split(/[,;]+/).map(function (x) { return x.trim(); }).filter(Boolean), redes = [], ruim = false;
        rs.forEach(function (x) { var m = /^([0-9.]+)\/(\d{1,2})$/.exec(x); if (!m || !BC.ip.valido(m[1]) || +m[2] > 32) ruim = true; else redes.push({ rede: m[1], prefixo: +m[2] }); });
        if (ruim) { ctx.aviso('Use o formato 10.1.0.0/24, separado por vírgula'); return; }
        modelo.configurarDispositivo(d.id, { bgp: as ? Object.assign({}, d.config.bgp || {}, { as: as, redes: redes }) : null }); ctx.aviso(as ? 'BGP: AS' + as + ' guardado' : 'BGP desligado'); }
      corpo.querySelectorAll('[data-bgpviz]').forEach(function (el) { el.addEventListener('change', function () {
        var bg = JSON.parse(JSON.stringify(modelo.dispositivo(d.id).config.bgp || {})); bg.vizinhos = bg.vizinhos || {}; var id = el.getAttribute('data-bgpviz'), campo = el.getAttribute('data-campo'), v = bg.vizinhos[id] = bg.vizinhos[id] || {};
        if (el.value === '') delete v[campo]; else v[campo] = (campo === 'negarEntrada' || campo === 'negarSaida' || campo === 'relacao') ? el.value : +el.value;
        modelo.configurarDispositivo(d.id, { bgp: bg }); ctx.aviso('Política BGP guardada'); }); });
      ['pn-bgp-as', 'pn-bgp-redes'].forEach(function (i) { var e = $(i); if (e) e.addEventListener('change', guardarBgp); });
      var ab = $('pn-abre-nuvem'); if (ab) ab.addEventListener('click', function () {
        var n = $('pn-nuvem'); n.hidden = !n.hidden; ab.textContent = n.hidden ? 'Abrir a nuvem' : 'Fechar a nuvem';
        if (!n.hidden) n.innerHTML = nuvemSVG() + '<p>Uma MAN (rede metropolitana) liga vários <strong>POPs</strong> (pontos de presença) do provedor por um <strong>anel de fibra</strong>. Se um trecho do anel é cortado, o tráfego vai pelo outro lado. Cada POP tem roteadores de borda (PE) que recebem os clientes, por link dedicado, Metro Ethernet, MPLS ou pela fibra da OLT.</p>'; });
      function guardarVpn() {
        var rs = $('pn-vpn-redes').value.split(/[,;]+/).map(function (x) { return x.trim(); }).filter(Boolean), redes = [], ruim = false;
        rs.forEach(function (x) { var m = /^([0-9.]+)\/(\d{1,2})$/.exec(x); if (!m || !BC.ip.valido(m[1]) || +m[2] > 32) ruim = true; else redes.push({ rede: m[1], prefixo: +m[2] }); });
        var par = $('pn-vpn-par').value.trim(); if (par && !BC.ip.valido(par)) ruim = true;
        if (ruim) { ctx.aviso('Confira o IP do outro lado e as redes (formato 192.168.20.0/24)'); return; }
        modelo.configurarDispositivo(d.id, { vpn: { ativo: $('pn-vpn').checked, par: par, redes: redes } }); ctx.aviso('VPN guardada'); }
      ['pn-vpn', 'pn-vpn-par', 'pn-vpn-redes'].forEach(function (i) { var e = $(i); if (e) e.addEventListener('change', guardarVpn); });
      var dh = $('pn-dhcp'); if (dh) dh.addEventListener('change', function () {
        var dd = modelo.dispositivo(d.id); if (dh.checked) { dd.portas.forEach(function (pt) { if (pt.ip) modelo.configurarPorta(d.id, pt.id, { ip: '' }); }); modelo.configurarDispositivo(d.id, { gateway: '', dhcp: true }); } else modelo.configurarDispositivo(d.id, { dhcp: false });
        dispositivo(modelo.dispositivo(d.id)); ctx.aviso(dh.checked ? 'DHCP ligado: o IP fixo foi apagado' : 'DHCP desligado: configure o IP à mão'); var e = $('pn-dhcp'); if (e) e.focus(); });
      function guardarSrv() { modelo.configurarDispositivo(d.id, { servidorDhcp: { ativo: $('pn-srv').checked, inicio: +$('pn-srv-i').value || 100, quantidade: +$('pn-srv-q').value || 50 } }); ctx.aviso('Servidor DHCP guardado'); }
      ['pn-srv', 'pn-srv-i', 'pn-srv-q'].forEach(function (i) { var e = $(i); if (e) e.addEventListener('change', guardarSrv); });
      function guardarNat() { modelo.configurarDispositivo(d.id, { nat: { ativo: $('pn-nat').checked, fora: $('pn-nat-f').value } }); ctx.aviso('NAT guardado'); }
      ['pn-nat', 'pn-nat-f'].forEach(function (i) { var e = $(i); if (e) e.addEventListener('change', guardarNat); });
      corpo.querySelectorAll('input[data-v6]').forEach(function (inp) { inp.addEventListener('change', function () {
        var v = inp.value.trim(), b = v && BC.ip6.lerBloco(v);
        if (v && (!b || b.p !== 64)) { ctx.aviso('Use um prefixo IPv6 /64, como 2001:db8:1:1::/64'); return; }
        modelo.configurarPorta(d.id, inp.getAttribute('data-v6'), { v6: v ? BC.ip6.paraTexto(BC.ip6.rede(b.n, 64)) + '/64' : '' }); dispositivo(modelo.dispositivo(d.id)); ctx.aviso('Prefixo IPv6 guardado'); }); });
      var wn = $('pn-wan'); if (wn) { var gw2 = function () { modelo.configurarDispositivo(d.id, { wan: { modo: $('pn-wan').value, porta: $('pn-wan-p').value } }); ctx.aviso('Conexão de fora guardada'); }; $('pn-wan').addEventListener('change', gw2); $('pn-wan-p').addEventListener('change', gw2); }
      function guardarPpp() { modelo.configurarDispositivo(d.id, { servidorPppoe: { ativo: $('pn-ppp').checked, inicio: +$('pn-ppp-i').value || 100, quantidade: +$('pn-ppp-q').value || 50 } }); ctx.aviso('Servidor PPPoE guardado'); }
      ['pn-ppp', 'pn-ppp-i', 'pn-ppp-q'].forEach(function (i) { var e = $(i); if (e) e.addEventListener('change', guardarPpp); });
      var rdok = $('pn-rd-ok'); if (rdok) rdok.addEventListener('click', function () {
        var pe = +$('pn-rd-e').value, pi = +$('pn-rd-i').value, ip = $('pn-rd-ip').value.trim();
        if (!(pe >= 1 && pe <= 65535) || !(pi >= 1 && pi <= 65535) || !BC.ip.valido(ip)) { ctx.aviso('Preencha porta de fora, IP e porta de dentro com valores válidos.'); return; }
        var dd = modelo.dispositivo(d.id); modelo.configurarDispositivo(d.id, { redirecionamentos: (dd.config.redirecionamentos || []).concat([{ portaExterna: pe, ipInterno: ip, portaInterna: pi }]) }); dispositivo(modelo.dispositivo(d.id)); ctx.aviso('Porta publicada'); });
      corpo.querySelectorAll('[data-rdr]').forEach(function (b) { b.addEventListener('click', function () { var dd = modelo.dispositivo(d.id), l = (dd.config.redirecionamentos || []).slice(); l.splice(+b.getAttribute('data-rdr'), 1); modelo.configurarDispositivo(d.id, { redirecionamentos: l }); dispositivo(modelo.dispositivo(d.id)); ctx.aviso('Redirecionamento apagado'); }); });
      var modo = $('pn-modo'); if (modo) modo.addEventListener('change', function () { modelo.configurarDispositivo(d.id, { modoRota: modo.value }); ctx.aviso(modo.value === 'manual' ? 'Rotas manuais: só as redes ligadas e as que você escrever' : 'Rotas automáticas'); });
      var rok = $('pn-r-ok'); if (rok) rok.addEventListener('click', function () {
        var rede = $('pn-r-rede').value.trim(), pf = BC.ip.lerPrefixo($('pn-r-pf').value), via = $('pn-r-via').value.trim();
        if (!BC.ip.valido(rede) || pf === null || !BC.ip.valido(via)) { ctx.aviso('Preencha rede, máscara e próximo salto com valores válidos.'); return; }
        var dd = modelo.dispositivo(d.id); modelo.configurarDispositivo(d.id, { rotas: (dd.config.rotas || []).concat([{ rede: rede, prefixo: pf, via: via }]) }); dispositivo(modelo.dispositivo(d.id)); ctx.aviso('Rota adicionada'); });
      corpo.querySelectorAll('[data-rdel]').forEach(function (b) { b.addEventListener('click', function () {
        var dd = modelo.dispositivo(d.id), rs = (dd.config.rotas || []).slice(); rs.splice(+b.getAttribute('data-rdel'), 1); modelo.configurarDispositivo(d.id, { rotas: rs }); dispositivo(modelo.dispositivo(d.id)); ctx.aviso('Rota apagada'); }); });
      var ne = $('pn-novo-envio'); if (ne) ne.addEventListener('click', function () { if (ctx.novoEnvio) ctx.novoEnvio(d.id); });
      corpo.querySelectorAll('.editar-envio').forEach(function (b) { b.addEventListener('click', function () { if (ctx.editarEnvio) ctx.editarEnvio(b.getAttribute('data-envio')); }); });
      var nome = $('pn-nome');
      if (nome) {
        nome.addEventListener('change', function (ev) { modelo.renomear(d.id, ev.target.value); ctx.desenho.render(); dispositivo(modelo.dispositivo(d.id)); ctx.aviso('Nome alterado'); $('pn-nome').focus(); });
        $('pn-trocar-ok').addEventListener('click', function () {
          var tipo = $('pn-trocar').value, r = modelo.trocar(d.id, tipo);
          ctx.desenho.render(); dispositivo(modelo.dispositivo(d.id));
          ctx.aviso(modelo.dispositivo(d.id).nome + ' trocado' + (r.removidos ? '; ' + r.removidos + ' cabo(s) removido(s) por falta de portas' : ', cabos mantidos'));
          $('pn-trocar').focus();
        });
        corpo.querySelectorAll('select[data-porta]').forEach(function (sel) {
          sel.addEventListener('change', acao(function () { modelo.configurarPorta(d.id, sel.getAttribute('data-porta'), { nic: +sel.value }); ctx.desenho.render(); ctx.aviso('Placa alterada para ' + U.fmtTaxa(+sel.value)); }));
        });
        corpo.querySelectorAll('input[data-nicm]').forEach(function (inp) {
          inp.addEventListener('change', acao(function () { var v = Math.min(10000, +String(inp.value).replace(',', '.')); if (!(v > 0)) return; modelo.configurarPorta(d.id, inp.getAttribute('data-nicm'), { nic: v * 1e6 }); ctx.desenho.render(); dispositivo(modelo.dispositivo(d.id)); ctx.aviso('Placa alterada para ' + U.fmtTaxa(v * 1e6)); }));
        });
        var np = $('pn-nport-ok'); if (np) np.addEventListener('click', acao(function () { var r = modelo.definirPortas(d.id, $('pn-nport').value); ctx.desenho.render(); dispositivo(modelo.dispositivo(d.id)); if (r) ctx.aviso(r.portas === r.pedido ? 'Agora com ' + r.portas + ' portas' : 'Ficou com ' + r.portas + ' portas: as de cima têm cabo'); }));
        corpo.querySelectorAll('.editar-cabo').forEach(function (b) { b.addEventListener('click', function () { ctx.desenho.selecionarCabo(b.getAttribute('data-cabo')); }); });
        var ok = $('pn-lig-ok');
        if (ok) ok.addEventListener('click', function () {
          try {
            modelo.ligar(d.id, $('pn-lig-dest').value, $('pn-lig-tipo').value, +$('pn-lig-comp').value);
            ctx.desenho.render(); dispositivo(modelo.dispositivo(d.id)); ctx.aviso('Cabo ligado');
          } catch (e) { ctx.aviso(e.message); }
        });
        $('pn-apagar').addEventListener('click', function () { var n = d.nome; modelo.remover(d.id); ctx.desenho.selecionar(null); ctx.aviso(n + ' apagado'); });
      } else {
        corpo.querySelectorAll('input[data-porta]').forEach(function (inp) {
          inp.addEventListener('change', function () { modelo.configurarPorta(d.id, inp.getAttribute('data-porta'), { fila: +inp.value }); dispositivo(modelo.dispositivo(d.id)); $(inp.id).focus(); ctx.aviso('Fila alterada'); });
        });
      }
    }

    var GLIFO = { circulo: '●', triangulo: '▲', quadrado: '■', invertido: '▼' };
    function glifo(id) { var e = BC.estadoCabo.ESTADOS[id]; return '<span class="glifo-estado" style="color:' + e.cor + '" aria-hidden="true">' + GLIFO[e.forma] + '</span>'; }
    /* Legenda do código de cabos: a mesma em todas as vistas (cor, forma e linha). */
    function legendaCabos() {
      var E = BC.estadoCabo, h = '<details class="legenda-cabos"><summary>Legenda dos cabos</summary><h3>Pontas do cabo</h3><ul>';
      E.ORDEM.forEach(function (id) { var e = E.ESTADOS[id]; h += '<li>' + glifo(id) + ' <strong>' + esc(e.nome) + '</strong>: ' + esc(e.dica) + '</li>'; });
      h += '</ul><h3>Tipo de linha</h3><ul><li>Linha reta: par trançado direto (Cat5e, Cat6, Cat6A)</li><li>Linha tracejada: crossover (cruzado)</li><li>Linha vazada: fibra óptica</li><li>Linha grossa com pontos: coaxial</li><li>Linha pontilhada: enlace WAN do provedor</li></ul></details>';
      return h;
    }
    /* Opções de equipamento para uma ponta: o atual, e os que têm porta livre (o outro lado do cabo fica de fora). */
    function equipamentosPara(c, ponta) {
      var fim = ponta === 'a' ? c.a : c.b, outro = ponta === 'a' ? c.b : c.a;
      return modelo.projeto.dispositivos.filter(function (d) { return d.id !== outro[0] && d.trava !== 'oculto' && (d.id === fim[0] || modelo.portaLivre(d.id)); })
        .map(function (d) { return '<option value="' + d.id + '"' + (d.id === fim[0] ? ' selected' : '') + '>' + esc(d.nome) + '</option>'; }).join('');
    }
    function cabo(c) {
      tema = { tipo: 'cabo', id: c.id };
      var a = modelo.dispositivo(c.a[0]), b = modelo.dispositivo(c.b[0]), r = modelo.taxaCabo(c), cat = BC.catalogo.cabo(c.tipo);
      var h = '<div class="cab-painel"><h2>Cabo</h2><button type="button" class="fechar-x" id="pc-x" aria-label="Fechar o painel do cabo" title="Fechar">✕</button></div><p>' + esc(a.nome) + ' ⇄ ' + esc(b.nome) + '</p>' +
        '<label for="pc-tipo">Tipo</label><select id="pc-tipo">' + opcoes(BC.catalogo.cabos.map(function (x) { return [x.id, x.nome]; }), c.tipo) + '</select>' +
        '<fieldset class="pontas-troca"><legend>Ligação do cabo</legend><label for="pc-pa">Ponta A</label><select id="pc-pa">' + equipamentosPara(c, 'a') + '</select><label for="pc-pb">Ponta B</label><select id="pc-pb">' + equipamentosPara(c, 'b') + '</select><p class="suave">Escolha outro equipamento para mudar uma ponta sem apagar o cabo. O comprimento é recalculado pela distância no desenho.</p></fieldset>' +
        '<label for="pc-comp">Comprimento (m)</label><input type="number" id="pc-comp" min="1" max="4000000" value="' + c.comprimento + '">' +
        '<label for="pc-atr">Atraso extra do enlace (ms)</label><input type="number" id="pc-atr" min="0" max="5000" step="any" value="' + (+(c.atraso || 0) * 1000) + '"><p class="suave">Somado ao atraso de propagação do comprimento. Use para simular enlaces longos (por exemplo 200 ms).</p>' +
        '<dl><dt>Velocidade efetiva</dt><dd>' + U.fmtTaxa(r.taxa) + '</dd><dt>Quem limita</dt><dd>' + esc(r.limita) + '</dd></dl>';
      var pt = BC.estadoCabo.pontas(modelo.projeto, c, ctx.estadoSim ? ctx.estadoSim() : null), est = BC.estadoCabo.estiloCabo(c.tipo);
      h += '<h3>Pontas</h3><ul class="pontas-lista"><li>' + glifo(pt.a.estado) + ' <strong>' + esc(a.nome) + '</strong>: ' + esc(BC.estadoCabo.texto(pt.a.estado)) + (pt.a.motivo ? '. ' + esc(pt.a.motivo) : '') + '</li><li>' + glifo(pt.b.estado) + ' <strong>' + esc(b.nome) + '</strong>: ' + esc(BC.estadoCabo.texto(pt.b.estado)) + (pt.b.motivo ? '. ' + esc(pt.b.motivo) : '') + '</li></ul><p class="suave">Linha: ' + esc(est.nome) + '.</p>';
      if (cat && c.comprimento > cat.alcance) h += '<p class="alerta">⚠ Passou do alcance de ' + cat.alcance + ' m deste cabo: a velocidade cai e há perda de pacotes.</p>';
      h += '<p class="suave">' + esc(cat ? cat.dica : '') + '</p>' + legendaCabos() + '<p class="acoes-cabo"><button type="button" id="pc-fechar">Fechar</button> <button type="button" id="pc-apagar">Apagar cabo</button></p>';
      corpo.innerHTML = h;
      $('pc-tipo').addEventListener('change', function (ev) { modelo.alterarCabo(c.id, { tipo: ev.target.value }); ctx.desenho.render(); cabo(modelo.cabo(c.id)); $('pc-tipo').focus(); ctx.aviso('Tipo de cabo alterado'); });
      ['a', 'b'].forEach(function (pt) {
        var sel = $('pc-p' + pt); sel.addEventListener('change', function () {
          try { var cf = modelo.cabo(c.id), antesFim = (pt === 'a' ? cf.a : cf.b)[0]; modelo.religarCabo(c.id, pt, sel.value); ctx.desenho.render(); if ((pt === 'a' ? modelo.cabo(c.id).a : modelo.cabo(c.id).b)[0] === antesFim && sel.value !== antesFim) { cabo(modelo.cabo(c.id)); return; } ctx.aviso('Ponta ' + pt.toUpperCase() + ' ligada em ' + modelo.dispositivo(sel.value).nome + '; comprimento ' + modelo.cabo(c.id).comprimento + ' m'); }
          catch (e) { ctx.aviso(e.message); }
          cabo(modelo.cabo(c.id)); $('pc-p' + pt).focus(); });
      });
      $('pc-comp').addEventListener('change', function (ev) { modelo.alterarCabo(c.id, { comprimento: ev.target.value }); ctx.desenho.render(); cabo(modelo.cabo(c.id)); $('pc-comp').focus(); ctx.aviso('Comprimento alterado'); });
      $('pc-atr').addEventListener('change', function (ev) { modelo.alterarCabo(c.id, { atraso: ev.target.value }); ctx.desenho.render(); cabo(modelo.cabo(c.id)); $('pc-atr').focus(); ctx.aviso('Atraso extra alterado'); });
      function fecharCabo() { ctx.desenho.selecionarCabo(null); vazio(); var ft = document.getElementById('f-selecionar'); if (ft) ft.focus(); if (BC.paineis && BC.paineis.recolherLateral) BC.paineis.recolherLateral(true); ctx.aviso('Painel do cabo fechado'); }
      $('pc-x').addEventListener('click', fecharCabo); $('pc-fechar').addEventListener('click', fecharCabo);
      $('pc-apagar').addEventListener('click', function () { modelo.removerCabo(c.id); if (modelo.cabo(c.id)) return; ctx.desenho.selecionarCabo(null); vazio(); if (BC.paineis && BC.paineis.recolherLateral) BC.paineis.recolherLateral(); ctx.aviso('Cabo apagado'); });
    }

    function atualizarTabelas() {
      if (tema.tipo !== 'disp' || aba !== 'tabelas') return; var d = modelo.dispositivo(tema.id), alvo = corpo.querySelector('#tab-conteudo'); if (!d || !alvo) return;
      if (corpo.contains(document.activeElement) && document.activeElement.tagName !== 'BODY' && document.activeElement.closest && document.activeElement.closest('#tab-conteudo')) return;
      alvo.innerHTML = tabelas(d);
    }
    function atual() {
      if (tema.tipo === 'disp' && modelo.dispositivo(tema.id)) dispositivo(modelo.dispositivo(tema.id));
      else if (tema.tipo === 'cabo' && modelo.cabo(tema.id)) cabo(modelo.cabo(tema.id));
      else vazio();
    }
    vazio();
    return { dispositivo: dispositivo, cabo: cabo, vazio: vazio, atualizar: atual, atualizarTabelas: atualizarTabelas };
  }
  BC.painel = { criar: criar };
})();
