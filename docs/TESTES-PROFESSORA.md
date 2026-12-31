# O que testar na Bancada (lista da revisão geral, L30)

Feita em 22/12/2026. Abra `index.html` (ou a página publicada). Marque o que funcionou e anote o que estranhou.
Esta lista não tem gabarito nem material de avaliação.

## Antes de tudo (só você pode fazer)
1. Gerar o par de chaves em `chaves.html` (repositório bancada-professora) e colar a linha da chave pública em `js/entrega.js`.
2. Ligar o GitHub Pages do repositório `bancada` (Settings → Pages → main / raiz).
3. Rever os preços de `js/precos.js` (são estimativas minhas).
4. Norma do cabeamento: decidido usar as duas (NBR 14565 e TIA-568); conferir os termos lado a lado na Planta.
5. Conferir as colunas do CSV do Moodle no corretor em lote.

## Exemplos para cada parte da disciplina (botão Exemplos)
| Assunto | Exemplo | O que observar |
|---|---|---|
| Enlace: hub e CSMA/CD | Hub: colisão | Colisão, recuo, passo explicado (🔬) |
| Enlace: switch | Switch aprende | Tabela MAC, inundação, aprendizado |
| VLAN | VLAN isoladas e VLAN com roteador | Etiqueta 802.1Q no tronco, ping entre VLANs |
| IP, rotas | Duas redes, Roteadores em cadeia, Traceroute estático | ARP, TTL, caminho descoberto |
| IPv6 | Duas redes IPv6 | SLAAC, NDP |
| DHCP, NAT | Casa com DHCP e NAT | Tabelas NAT e DHCP |
| Provedor | Acesso PPPoE, CGNAT, AngelCorp e provedor | Porta publicada, CGNAT que bloqueia |
| WAN | AngelCorp: VPN, link dedicado | Encapsulamento, atraso por distância |
| Roteamento | botão Roteamento | Dijkstra, vetor de distância, OSPF |
| BGP | BGP: cinco AS e política de trânsito | AS-PATH, falha e reconvergência, relações cliente/par/provedor |
| SDN | SDN: três switches | packet-in, flow-mod, regra manual que muda o caminho |
| Transporte | TCP: conexão, janela e congestionamento | SYN/FIN, janela zero, Reno x CUBIC, gráficos |

## Itens de uso geral
- Salvar (`.bancada`), abrir, desfazer, refazer, autosave.
- Arrastar nunca é a única forma: teste o menu e o teclado (Tab, Enter, setas; Alt+1/2/3/0 nos painéis).
- Paletas de daltonismo, alto contraste, tema escuro, modo simples, reduzir movimento.
- Telas de 390 px e 800 px: painéis começam recolhidos, sem rolagem horizontal; zoom 200%.
- Abra a "Tabela da rede" e o "Registro de eventos": são a alternativa em texto ao desenho.
- Entrega: preencha nome e matrícula, salve, gere o arquivo de entrega e passe pelo corretor em lote.

## Resultado da revisão automática (22/12/2026)
- 79 testes do motor e 33 de contraste passam; 5 testes da ferramenta da professora.
- Os 22 exemplos rodam sem erro (o mais pesado leva menos de 0,4 s no Node). Perdas em vlan-isoladas, CGNAT e hub são intencionais.
- Navegador sem erros no console (fora o VLibras, bloqueado neste ambiente). Sem rolagem horizontal em 390, 800 e 1280 px.
- Todos os botões, abas e campos visíveis têm nome acessível, nos exemplos revisados.
- Não foi possível testar aqui: leitor de tela real, VLibras, PC do laboratório com 4 GB, impressão da planta.

## Limites conhecidos
IPv6 sem pcap, NAT nem DHCPv6; "IP automático" não conhece VLAN; VPN só entre dois roteadores com IP público fixo; traceroute só IPv4; roteamento sem áreas OSPF; BGP sem communities, route-map e agregação; SDN com um controlador lógico e sem timeout de regra; TCP SACK simplificado (sem DSACK; às vezes corta a janela duas vezes) e RED só em switches e roteadores.
IPv6 sem pcap, NAT nem DHCPv6; "IP automático" não conhece VLAN; VPN só entre dois roteadores com IP público fixo; traceroute só IPv4; roteamento sem áreas OSPF; BGP sem communities, route-map e agregação; SDN com um controlador lógico e sem timeout de regra; TCP sem SACK, sem RED.

## Sem fio e CSMA/CA (novo)
- Exemplos 'Wi-Fi: CSMA/CA, ACK e alcance' e 'Wi-Fi: terminal escondido e RTS/CTS'. Selecione o ponto de acesso, mude o alcance e arraste notebooks. Use 'Próximo passo explicado' na vista Tempo.
- Limites: sem interferência entre pontos de acesso, sem roaming nem segurança (cobertura real segue no UniFi Design Center).
## Ajustes de laboratório e SFQ (novo)
- Exemplos: estrela, barramento, anel (derrube o cabo R1-R2), malha, atraso do enlace, largura de banda e fila SFQ. Mude taxa da porta, atraso do cabo e ritmo/tamanho dos envios e compare nas Medições; baixe a lista de eventos em CSV.

## Estado das pontas e cabos (L33)

1. Ligue dois computadores a um switch: as pontas ficam com **círculo verde**.
2. Use o tipo **Cat5e crossover** entre um computador e um switch: **quadrado vermelho** nas duas pontas, e o ping não passa ("cabo errado"). Entre dois switches o crossover é certo.
3. Use **Coaxial** com mais de 185 m: quadrado vermelho. Compare as linhas: reta, tracejada, vazada (fibra), grossa com pontos (coaxial).
4. Na vista Tempo, derrube um cabo ou desligue um equipamento (Falhas e captura): **triângulo invertido** (cabo caído) e **triângulo laranja** (equipamento da outra ponta desligado).
5. Ferramenta Cabo: clique em um computador e em outro; depois da segunda ponta o cabo é solto.
6. No celular (ou janela estreita): o desenho ocupa mais da tela; o rodapé fica recolhido e abre na vista Tempo.

## Remover e religar cabos (L34)

1. Clique no cabo (Selecionar ativo): no painel, troque a Ponta A ou B por outro equipamento; o cabo muda de lugar, com tipo igual e comprimento novo.
2. Delete, o botão Apagar do topo ou Apagar cabo no painel removem o cabo selecionado.
3. No celular, tocar no cabo abre o painel; depois de apagar, ele fecha.
