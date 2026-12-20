# Bancada — plano de construção em lotes

Cada execução agendada faz **um lote** (o primeiro com status `pendente`), testa, faz commit e push em `main`
e marca o lote como `feito` neste arquivo, com data e resumo de 1–3 linhas. Se um lote não couber numa
execução, marque `em andamento`, registre o que falta e continue na próxima.

Regras: ler `CLAUDE.md` e `docs/ESPECIFICACAO.md` antes; não pular lotes; não começar lote marcado
**PARADA** sem a professora liberar (trocar para `pendente`); nada de gabarito ou verificação avaliada neste repo.

Status possíveis: `pendente`, `em andamento`, `feito`, `bloqueado (motivo)`.

## Fase 1 — meta: antes de 15/02/2027

| Lote | Status | Conteúdo | Critério de aceite |
|---|---|---|---|
| L01 Base | feito 19/12 | index.html (esqueleto da tela da seção 3), css/bancada.css (tema claro/escuro), js/util.js (RNG mulberry32, heap, unidades bits/bytes, SHA-256), js/catalogo.js (tipos da fase 1), js/icones.js (SVGs próprios, traço simples, legíveis em 48 px), README.md, .nojekyll, testes/motor.test.js com testes de util | Página abre em file:// e no Pages sem erro no console; paleta mostra os ícones; `node testes/motor.test.js` passa |
| L02 Modelo e desenho | feito 19/12 | js/modelo.js (projeto JSON seção 5, ids, desfazer/refazer, autosave localStorage com "Salvo ✓", abrir/salvar arquivo .bancada), js/desenho.js (vista Lógica: dispositivos, cabos, rótulos de taxa, zoom e arrastar a área) | Criar, mover, apagar, desfazer; salvar e reabrir dá o mesmo projeto |
| L02b Acessibilidade visual | feito 19/12 | Painel Acessibilidade (Alt+A) com preferências salvas: paletas (Padrão, Daltonismo Okabe-Ito, Alto contraste, Monocromático), tema claro/escuro/alto contraste, tamanho de fonte e da interface, espaçamento, fonte de leitura fácil, ícones/cabos maiores, rótulos sempre visíveis, modo calmo, reduzir movimento; variáveis CSS para tudo; teste automático de contraste (4,5:1 texto, 3:1 interface) e captura com filtros de daltonismo | Seção 14 da especificação (parte de cores, texto e movimento) cumprida; script de contraste passa nos 3 temas |
| L02c Painéis ajustáveis | feito 20/12 | Seção 15 da especificação: alças de redimensionar (mouse, toque e teclado) na paleta, painel do item e rodapé; colapsar/restaurar com botão e Alt+1/2/3/0; modo gaveta em telas < 900 px; menu que quebra/vira "Menu"; preferências salvas; ajuste da área SVG ao redimensionar | Em 1280, 800 e 390 px de largura nada fica cortado, sem rolagem horizontal; redimensionar e colapsar só pelo teclado funciona; estado volta ao recarregar |
| L03 Montar rápido | feito 20/12 | js/interface.js: paleta com clique e **Ctrl+clique fixo**, Esc sai; ferramenta Cabo automático/por tipo; painel lateral com abas (Físico e Configuração nesta fase); botão direito **Trocar por…**; atalhos de teclado; Tab percorre itens | Montar 5 PCs + hub + cabos em menos de 30 s; trocar hub por switch mantém cabos |
| L04 Motor 1 | feito 20/12 | js/motor.js: eventos discretos, enlaces full duplex, taxa = mínimo (NIC, cabo) com limitante, propagação, filas FIFO e descarte, switch com aprendizado, domínio de hub com CSMA/CD, roteador automático (BFS), pacote único, ping, UDP contínuo | Testes em Node: atraso de 1 pacote = tx + prop; hub gera colisões com 3+ emissores; switch aprende e filtra; fila cheia descarta; mesma semente = mesmo resultado |
| L05 Motor 2 | pendente | TCP simplificado (cwnd, partida lenta, 3 dupACK, RTO/Karn), envio Arquivo e Rajadas, medições (vazão, atraso, perdas por motivo, fila no tempo), exportar CSV | Teste: 10 MB a 100 Mb/s sem perda ≈ 0,8 s (+ overhead); gargalo com fila pequena gera perdas e retransmissões; CSV abre na planilha |
| L06 Animação | pendente | js/tempo.js: linha do tempo, ▶ ⏸ ⏭ passo, velocidade "1 s na tela = X", modo ponto, trem (>40 pacotes), pilhas de fila, X de descarte, "próximo evento interessante", orçamento por quadro, voltar no tempo re-simulando, respeito a sem movimento | 5 GB anima sem travar num PC de 4 GB (medir FPS no Chromium headless com CPU limitada); sem movimento só avança por passo |
| L07 Envio de dados | pendente | Ferramenta envelope (emissor → receptor → tipo), formulário de cada tipo, lista de envios no rodapé (cor, forma, status, barra de progresso), cores automáticas + formas, ACK menor e vazado, retransmissão tracejada; aba Tráfego | Criar arquivo TCP e fluxo UDP só com mouse ou só com teclado |
| L08 Camadas e medições | pendente | Aba Camadas (ficha OSI/TCP-IP por tipo), **abrir o pacote** (envelope por camada), aba Medições com gráficos SVG simples, destaque do gargalo, alternância bits/bytes, modos Técnico/Graduação (campo Previsão × medido), modo "bits no fio" | Clicar num pacote pausa e mostra camadas; previsão e medido aparecem lado a lado no modo graduação |
| L09 Comparar e exemplos | pendente | **Comparar** (dois projetos lado a lado, mesma semente e envios); js/exemplos.js com: (a) 5 PCs + hub → trocar por switch, (b) switch com cabos de capacidades diferentes, (c) roteadores em cadeia com filas/perdas/vazão, (d) AngelCorp simplificada; menu Arquivo → Exemplos | Os 3 cenários da professora funcionam do começo ao fim |
| L10 Atividade e entrega | pendente | Atividade básica no arquivo (instruções no rodapé, paleta restrita, travas editável/travado/oculto, verificações **do aluno** com dicas); js/entrega.js: nome + matrícula, histórico encadeado por hash, código de verificação, cifragem AES-GCM + RSA-OAEP com chave pública (usar `CHAVE_PUBLICA_PROVISORIA` até a professora gerar a dela no L11) | Arquivo entregue abre no app; alterar 1 byte invalida o código; itens travados não mudam |
| L11 Professora (repo bancada-professora) | pendente | Ver `bancada-professora/docs/PLANO.md` lotes P01–P02: Autoria básica, verificações avaliadas, gerar par de chaves (página local), corretor em lote que **re-executa** e mostra nome, matrícula, %, faltas, código válido, tempo; filtro esconde 100%; CSV de notas do Moodle | Corretor lê zip com 3 entregas de teste e dá as notas certas |
| L12 Revisão da fase 1 | pendente | Conferir a seção 15 (painéis) em 3 larguras (1280, 800, 390 px) e com zoom de 200%; Conferir TODA a seção 14 da especificação (daltonismo, leitor de tela, teclado sem arrastar, tabela da rede, sem piscar); Teste de **importar e continuar** um projeto de outra disciplina (ex.: AngelCorp padrão entregue como projeto inicializado em Redes II: abrir, completar, entregar); Teste ponta a ponta com Playwright (montar, enviar, simular, entregar, corrigir), revisão de acessibilidade (teclado, aria-live, contraste), desempenho, conferir GitHub Pages, ajuda (Ajuda → Como usar) e notas para a professora no fim deste arquivo | Tudo verde; lista do que a professora deve testar |
| — | validação | A professora valida em paralelo; **não pare**, siga para L13 (mude L13–L20 para `pendente` quando L12 estiver feito) | Se ela pedir ajuste, faça antes do próximo lote |

## Fase 2 — meta: antes de 17/05/2027

| Lote | Status | Conteúdo | Critério de aceite |
|---|---|---|---|
| L13 IPv4 e ARP | aguardando fase 1 | IP/máscara/gateway nos hosts e interfaces, roteador com tabela (modo automático continua como opção), ARP visível (broadcast, resposta, tabela) | Ping entre sub-redes com ARP animado |
| L14 Projeto de endereçamento | aguardando fase 1 | IPv6; projeto de sub-redes (bloco dado → divisão), conferência de sobreposição/tamanho/gateway; **bloco por aluno** a partir de hash(matrícula + atividade) | Mesmo aluno e atividade = mesmo bloco; corretor recalcula |
| L15 DHCP, NAT, SLAAC | aguardando fase 1 | Versões simplificadas e visíveis no roteador doméstico | Host recebe endereço; NAT mostra tradução na ficha |
| L16 pcap e falhas | aguardando fase 1 | Exportar pcap (libpcap); derrubar cabo/dispositivo (clique ou evento agendado) | pcap abre no Wireshark; TCP retransmite após queda e volta |
| L17 Planta 1 | aguardando fase 1 | Vista Planta: plantas modelo realistas (sala de aula, laboratório D06, escritório, casa, andar de prédio, com paredes, portas, pé-direito, mobiliário) e importação de imagem de planta real com calibração de escala (dois pontos com medida conhecida); tomadas, rack, patch panel; traçado do cabo e medição (90 + 10 m), incluindo subida/descida pelo pé-direito | Comprimento da Planta alimenta o cabo da vista Lógica |
| L18 Planta 2 | aguardando fase 1 | **Eletrocalhas** (traçado, altura, taxa de ocupação por seção), identificação, conferência pela norma (seletor NBR 14565 / TIA-568, mesmos limites 90/10/100 m; termos ISO/NBR com equivalente TIA na dica), lista de materiais com **tabela de preços** (js/precos.js: item, unidade, preço aproximado, data e semestre de referência; professora edita e atualiza a cada semestre; total estimado) | Lista de materiais confere com o desenho |
| L19 Escala Acesso e blocos | aguardando fase 1 | Escala Acesso (ONT/modem/CPE/conversor, lado provedor; PPPoE, IP público, CGNAT e porta publicada/redirecionamento no roteador doméstico), projeto como **bloco** (LAN real ou genérica) | AngelCorp com 2 LANs ligadas ao provedor |
| L20 Revisão da fase 2 | aguardando fase 1 | Igual ao L12 | — |
| — | validação | Professora valida em paralelo; siga para a fase 3 | — |

## Fases 3–5 — janeiro de 2027 (Redes I precisa de tudo até o 1º semestre)

| Lote | Status | Conteúdo | Critério de aceite |
|---|---|---|---|
| L21 CSMA/CD e switch passo a passo | aguardando fase 2 | Modo passo a passo: escuta do meio, colisão, jam, backoff; switch aprendendo MAC com a tabela mudando a cada quadro | Cada passo explicado em texto curto e `aria-live` |
| L22 VLAN | aguardando fase 2 | Portas access/trunk, 802.1Q visível no quadro, domínios de broadcast, roteador-on-a-stick | Hosts de VLANs diferentes só se falam via roteador |
| L23 Escala Mapa | aguardando fase 2 | Mapa com MAN do provedor (nuvem que abre) e WAN: link dedicado, VPN pela Internet, MPLS/Metro Ethernet; projeto como bloco | AngelCorp completa em 3 escalas |
| L24 Roteamento 1 | aguardando fase 2 | Rotas estáticas e tabela de rotas, TTL, traceroute visual | traceroute animado entre LANs |
| L25 Roteamento 2 | aguardando fase 2 | Dijkstra (estado de enlace), **OSPF simplificado** (vizinhos, LSA, áreas básicas) e vetor de distância (Bellman-Ford) passo a passo, contagem até o infinito, falha de enlace | Convergência visível com tabelas por roteador |
| L26 Sistemas autônomos e BGP 1 | aguardando fase 2 | Vários AS, sessão eBGP/iBGP, anúncio de prefixos, escolha de caminho por AS-PATH | Caminho muda ao derrubar enlace |
| L27 BGP 2 | aguardando fase 2 | Políticas: local-pref, MED, prefix-list, route-map simplificado, relações cliente/provedor/par | Exercício de política de trânsito funciona |
| L28 SDN | aguardando fase 2 | Controlador, switches com tabela de fluxo (match/ação), pacote-in, regras instaladas | Regra instalada muda o caminho do fluxo |
| L29 Transporte avançado | aguardando fase 2 | Handshake e encerramento do TCP, controle de fluxo, comparação Reno/Cubic simplificada, filas (RED opcional) | Gráfico de cwnd e fila no tempo |
| L30 Revisão geral | aguardando fase 2 | Teste ponta a ponta, acessibilidade, desempenho, ajuda e exemplos por encontro de Redes I | Lista do que a professora deve testar |

Futuro: servidores com serviços (web, DNS, e-mail), sem fio (CSMA/CA).

## Pendências da professora (não bloqueiam a fase 1)

Decididas em 19/12: ícones no estilo do Packet Tracer (próprios, não cópia, para o aluno reconhecer); PCs do D06 são Linux com sudo; plantas o mais próximas do real; eletrocalha e preços aproximados em tabela atualizada por semestre.
Ainda abertas: norma padrão do seletor (sugestão: NBR 14565 com termos TIA na dica); valores iniciais da tabela de preços (a professora confere).

## Registro dos lotes

(Cada execução acrescenta aqui: data, lote, resumo, commit.)


## Prioridades de calendário (19/12)
Redes I usa Mapa, roteamento (Dijkstra, vetor de distância, OSPF) e BGP nos encontros E26–E36 (maio–junho/2027); técnico precisa da escala Acesso no 3º trimestre (a partir de 23/08/2027). Redes II recebe a AngelCorp padrão como projeto inicializado: importar/continuar projeto de outra disciplina deve funcionar desde a fase 1.

Práticas do técnico (quadro: https://claude.ai/artifact/X4GM26Nn4uausgs21BBf7T) dependem de: casa e casa quebrada (fase 1), DHCP/endereçamento/NAT (L14–L15, precisam estar prontos antes de 30/03/2027), cabeamento na planta (L17–L18), pcap (L16), troubleshooting, switch por dentro (L21), Acesso (L19).

- 19/12/2026 L01 feito: index.html, css/bancada.css, js/util.js (RNG, heap, unidades, SHA-256 próprio), js/catalogo.js, js/icones.js (11 ícones próprios), js/app.js (paleta, tema, bits/bytes), testes/motor.test.js (7 testes). Chromium sem erros no console (VLibras bloqueado só no ambiente de build).
- 19/12/2026 L01b feito: identidade visual da professora (cores #315745, #e95a22, #ececec; logo no rodapé, ícone no cabeçalho e favicon). Regras no CLAUDE.md.
- 19/12/2026: requisito novo da professora: acessibilidade visual e sensorial completa (seção 14 da especificação), valendo para todos os lotes; lote L02b criado. Todo lote novo deve respeitar a seção 14 (formas+padrões+rótulos, contraste, aria-label, alternativa ao arrastar).
- 19/12/2026: requisito novo da professora: painéis laterais redimensionáveis e colapsáveis, usáveis em tela pequena (seção 15); lote L02c criado. Todo lote que adiciona painel ou barra deve seguir a seção 15.
- 19/12/2026 L02 feito: js/modelo.js (projeto JSON, ids, portas livres, taxa do cabo com limitante, desfazer/refazer, migração), js/desenho.js (SVG: dispositivos, cabos com rótulo de taxa, zoom, arrastar, teclado, aria-label), app.js (colocar por clique ou Enter na paleta, painel do item, Novo/Abrir/Salvar, autosave com "Salvo ✓ hora"). 14 testes Node; Playwright sem erros. Observação para o L03: clique simples na paleta ainda deixa o item armado (vários); no L03 o clique coloca um só e Ctrl+clique mantém fixo. Cabos ainda só pela API (ferramenta de cabo vem no L03).
- 19/12/2026 L02b feito: painel Acessibilidade (Alt+A; Esc fecha e devolve o foco) com temas claro/escuro/alto contraste, 4 paletas de fluxo (Padrão, Daltonismo Okabe-Ito, Alto contraste, Tons de cinza), tamanho do texto 80–150%, fonte de leitura fácil, espaço entre linhas, textos/cabos do desenho maiores, modo calmo, reduzir movimento (respeita prefers-reduced-motion); js/prefs.js (preferências em localStorage, fora do .bancada) e BC.prefs.estiloFluxo(i) que devolve cor, forma e padrão: **lotes L06/L07 devem usar essa função para pacotes e envios**. testes/contraste.test.js confere 33 razões de contraste nos 3 temas (rodar junto com o teste do motor). Playwright sem erros. Falta para outros lotes: Tabela da rede e registro em texto (L06/L08), alternativa por teclado para ligar cabos (L03), layout dos painéis em fonte grande e telas pequenas (L02c).
- 20/12/2026 L02c feito: js/paineis.js (paleta, painel do item e rodapé com alça de arrastar por mouse/toque/teclado, colapsar por botão e Alt+1/2/3, Alt+0 restaura, duplo clique restaura, mín 160 px/máx 50%, preferências salvas), gavetas em < 900 px (um painel aberto por vez em < 600 px; Esc fecha), botão Menu em telas estreitas, área SVG mantém o centro ao redimensionar. Verificado em 1280, 800, 390 e 640 px com fonte 150%: sem rolagem horizontal, sem erros no console. **Todo painel novo deve usar a estrutura `.painel > .painel-topo + .painel-corpo` e ser registrado em paineis.js.**
- 20/12/2026 L03 feito: clique na paleta coloca UM item; Ctrl+clique mantém o item fixo (Esc termina); ferramenta Cabo (clique origem → destino, com prévia tracejada; Enter nos dispositivos também funciona), cabo automático pela velocidade das placas e distância (1 px = 0,1 m) ou tipo escolhido; clicar no cabo seleciona e edita tipo/comprimento (aviso ⚠ acima do alcance); botão direito ou tecla Menu/Shift+F10 abre "Trocar por…" (mantém posição, nome automático e cabos que couberem) e Apagar; js/painel.js com abas Físico (nome, trocar, placa por porta, cabos por porta, Ligar a… sem mouse, apagar) e Configuração (MAC, fila por porta). Modelo: ligar auto, trocar, alterarCabo, configurarPorta (19 testes Node). Sem erros no Playwright. Próximo: L04 Motor 1.
- 20/12/2026 L04 feito: js/motor.js (eventos discretos com heap e RNG com semente): enlaces full duplex com taxa = mínimo(placa, placa, cabo) e propagação, filas FIFO com descarte por motivo, switch store-and-forward com aprendizado/inundação/filtro, domínio de hub com CSMA/CD 1-persistente (colisão, jam, recuo exponencial, 16 tentativas), roteador automático (BFS) com TTL, hosts que ignoram quadros alheios, envios pacote único, ping (RTT) e fluxo UDP contínuo, medições por envio e por porta, estado() com pacotes em voo, avancarAte(t, orçamento). 30 testes no Node (11 do motor). Desempenho: 590 mil eventos em 0,23 s. Para o L05: TCP e arquivo usam enviar()/receber() existentes; `hostRecebe` é o ponto de gancho; pacote tem campos origem/destino/seq/tipo.
