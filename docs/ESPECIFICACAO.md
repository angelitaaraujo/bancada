# Bancada — especificação técnica

Documento de construção. A visão geral e as decisões didáticas estão no Claude Doc
"Simulador de redes próprio — especificação" (https://claude.ai/artifact/Kr4ySMsmkBBwin4HaLscWJ).
Em caso de conflito, este arquivo manda no código; o Doc manda na intenção.

## 1. O que é

Simulador de redes no navegador, visual como o Packet Tracer (paleta de ícones arrastáveis,
clicar no ícone abre a configuração), com animação de pacotes no tempo como o NAM do NS2.
Serve ao Técnico em Informática (projeto de rede e cabeamento, diagnóstico) e a Redes I da
Ciência da Computação (atraso, perda, vazão, filas, transporte, endereçamento, roteamento).

Duas ferramentas, mesmo formato de arquivo:
- **bancada** (este repo, público, GitHub Pages): app do aluno.
- **bancada-professora** (privado, roda local/offline): Autoria, verificações avaliadas,
  corretor em lote, chave privada. Reaproveita os js/ deste repo (cópia ou submódulo).

## 2. Tecnologia

- HTML/CSS/JS puro, sem build, sem npm, sem framework, sem CDN (exceto VLibras).
- Scripts clássicos (não ES modules) para funcionar em `file://`. Cada arquivo é uma IIFE
  `'use strict'` que pendura sua API em `window.BC`.
- Desenho em SVG (um `<svg>` para a área de trabalho, grupos por camada: cabos, dispositivos,
  pacotes, rótulos).
- `js/motor.js` não toca no DOM; roda em Node para testes (`node testes/motor.test.js`).
- PCs do laboratório têm 4 GB de RAM: animação com `requestAnimationFrame` e orçamento por quadro.

### Arquivos

| Arquivo | Conteúdo |
|---|---|
| index.html | Esqueleto da tela, carrega css e js na ordem abaixo |
| css/bancada.css | Layout, tema claro/escuro, cores de fluxo |
| css/acessibilidade.css, js/acessibilidade.js | Copiados de arquitetura_de_computadores (VLibras, pular para conteúdo, modo simples) |
| js/util.js | RNG com semente (mulberry32), heap binário, formatação de unidades (bits/bytes, SI), hash SHA-256 via SubtleCrypto |
| js/catalogo.js | Tipos de dispositivo, cabo e infraestrutura: nome, ícone, camadas, portas, capacidades padrão |
| js/icones.js | SVGs próprios (string por tipo) |
| js/modelo.js | Projeto em memória: dispositivos, cabos, envios; serialização JSON; desfazer/refazer; autosave |
| js/motor.js | Simulação de eventos discretos (seção 6) |
| js/desenho.js | Renderização SVG da vista Lógica e dos pacotes |
| js/interface.js | Menus, paleta, painel lateral, rodapé, atalhos, arrastar/soltar |
| js/tempo.js | Linha do tempo, controles de velocidade, gráficos de medição |
| js/entrega.js | Nome+matrícula, histórico encadeado, código de verificação, cifragem da entrega |
| js/exemplos.js | Projetos de exemplo embutidos (objeto JS, não fetch) |
| testes/motor.test.js | Testes do motor em Node, sem dependências |

Ordem de carga: util, catalogo, icones, modelo, motor, desenho, tempo, entrega, exemplos, interface, acessibilidade.

## 3. A tela

```
┌ Menu: Arquivo · Editar · Ver · Simular · Ajuda ─────────── [Técnico|Graduação] [bits|bytes] Salvo ✓ ┐
├ Vistas: [Lógica] [Planta] [Tempo]    Escala: [Prédio|Acesso|Mapa]                                  ┤
│ Paleta     │                Área de trabalho (SVG, zoom e arrastar)            │ Painel do item     │
│ (categorias│                                                                   │ abas: Físico ·     │
│ e ícones)  │                                                                   │ Configuração ·     │
│            │                                                                   │ Tráfego · Medições │
│            │                                                                   │ · Camadas          │
├ Rodapé: atividade (instruções) · lista de envios · linha do tempo ▶ ⏸ ⏭ velocidade ───────────────┤
```

### Montar rápido (requisito central)
- Clique no ícone da paleta e clique na área: coloca um. **Ctrl+clique** na paleta: modo fixo,
  cada clique na área coloca mais um até Esc.
- Ferramenta Cabo: **automático** (escolhe cabo e portas livres compatíveis) ou tipo escolhido.
  Clique origem → clique destino.
- Botão direito no dispositivo → **Trocar por…**: troca o tipo mantendo cabos (que couberem) e envios.
  Ex.: hub → switch.
- **Comparar**: duplica o projeto e roda os dois lado a lado com as mesmas sementes e envios.
- Roteadores em **modo automático** (padrão): encaminham pelo menor caminho sem configuração.
- Desfazer/refazer (Ctrl+Z / Ctrl+Y), Delete remove, setas movem o selecionado, Tab percorre itens.

### Painel do item
- **Físico**: nome, modelo, portas (cada uma com capacidade da placa: 10M/100M/1G/10G), cabo ligado.
- **Configuração**: MAC (gerado), IP/máscara/gateway (fase 2), tamanho de fila por porta, modo do roteador.
- **Tráfego**: envios em que é emissor/receptor.
- **Medições**: atraso, perda, vazão, ocupação de fila (gráfico simples SVG).
- **Camadas**: ficha OSI/TCP-IP (seção 8).

Cabo selecionado: tipo, comprimento (m), capacidade máxima, taxa efetiva e quem limita.

## 4. Catálogo

Cada tipo em `catalogo.js`:
```js
{ id:'switch', nome:'Switch', categoria:'Rede', camadas:[1,2], portas:8,
  nicPadrao:1e9, comportamento:'switch', fase:1 }
```
`comportamento` ∈ `host | hub | switch | roteador | ap | modem | nuvem | passivo`.

Fase 1 (obrigatórios): PC, notebook, servidor, impressora, smart TV, telefone VoIP, celular/tablet,
hub, switch, roteador, roteador doméstico. Cabos: Cat5e (1G, 100 m), Cat6 (1G; 10G até 55 m),
Cat6A (10G, 100 m), fibra multimodo (10G, 300 m), fibra monomodo (10G, 10 km), direto/cruzado
(o automático escolhe; cruzado só importa para hub↔hub/PC↔PC em modo "antigo", fase 3).

Fases seguintes: switch PoE, AP (só posição), mesh, repetidor, powerline, firewall, modem/ONT,
OLT, splitter, nuvem do provedor, câmera IP + NVR, relógio de ponto, maquininha, ATA, console,
TV box, assistente de voz, IoT. Infra (vista Planta): tomada, patch panel, rack, eletrocalha.

## 5. Formato do projeto (`.bancada`, JSON)

```json
{
  "versao": 1,
  "meta": { "titulo": "", "modo": "tecnico|graduacao", "escala": "predio", "criado": "ISO" },
  "dispositivos": [
    { "id": "d1", "tipo": "pc", "nome": "PC1", "x": 120, "y": 80,
      "portas": [ { "id": "p0", "nic": 1e8, "fila": 64 } ],
      "config": { "mac": "02:bc:00:00:00:01" },
      "trava": "editavel|travado|oculto" }
  ],
  "cabos": [
    { "id": "c1", "tipo": "cat6", "a": ["d1","p0"], "b": ["d2","p3"], "comprimento": 30 }
  ],
  "envios": [
    { "id": "e1", "tipo": "arquivo|fluxo|rajadas|pacote|ping", "de": "d1", "para": "d5",
      "inicio": 0, "tamanho": 10000000, "taxa": null, "duracao": null, "transporte": "tcp|udp",
      "cor": "auto" }
  ],
  "simulacao": { "semente": 1, "fim": null },
  "atividade": null,
  "aluno": null,
  "historico": []
}
```
- Tamanhos em **bytes**, taxas em **bit/s**, tempo em **segundos**, comprimentos em **metros**.
- `atividade` (fase 1, Autoria básica): `{ id, titulo, instrucoes: [passos], paleta: [ids de dispositivos permitidos] (vazio = todos), verificacoesAluno: [{ id, tipo, texto, dica, peso?, ...parâmetros }] }`.
  Tipos de verificação (js/verificacoes.js, `BC.verif.avaliar(projeto, lista, medicoes)`): `existe {dispositivo, min}`, `todosLigados`, `cabosDentroDoAlcance`, `envio {envioTipo, min}`, `enviaEntre {de, para, envioTipo}` (por nome), `semPerdas {envio?}`, `semDescartes`, `entregueTudo {envio?}`, `vazaoMin {envio?, bps}`, `tempoMax {envio?, segundos}`. `envio` = número de ordem (1, 2…). As mesmas funções servem ao corretor da professora (com o gabarito).
- `trava` em dispositivos e cabos: `editavel` (padrão), `travado` (não move, renomeia, apaga, troca nem muda placas/cabo; aparece com 🔒) e `oculto` (não aparece na Lógica, mas participa da simulação).
- Arquivo de entrega (js/entrega.js): é um `.bancada` comum + `aluno {nome, matricula}`, `historico [{t, acao, p, hashAnterior, hash}]` (hash = SHA-256 de `hashAnterior|t|acao|p`, `p` = hash do estado), `resultado` e `entrega {formato, codigo (8 primeiros do hash), hash, criadoEm, cifra {alg, chave, iv, dados}, provisoria}`. `hash` = SHA-256 do JSON canônico (chaves ordenadas) do arquivo sem o bloco `entrega`. `cifra.dados` = esse mesmo JSON canônico cifrado com AES-256-GCM; a chave AES vai cifrada com RSA-OAEP (SHA-256) na chave pública da professora.
  Verificações **avaliadas** nunca vão neste repo nem no arquivo do aluno: ficam na bancada-professora.
- Ao abrir versão antiga, `modelo.migrar()` atualiza.

## 6. Motor (eventos discretos)

### Base
- Fila de eventos = heap binário por `(t, seq)`; `seq` crescente garante ordem determinística.
- RNG mulberry32 com `simulacao.semente`. Mesma semente + mesmo projeto = mesmo resultado.
- API: `BC.motor.criar(projeto) → sim`; `sim.avancarAte(t, orcamentoEventos)`; `sim.estado(t)`
  (pacotes em voo, filas, contadores); `sim.registro` (log de eventos); `sim.medicoes()`.
- Voltar no tempo = recriar e re-simular até t (determinístico).

### Enlace (cabo)
- Full duplex (cada sentido independente), exceto domínio de hub.
- `taxa = min(nicA, nicB, caboMax(tipo, comprimento))`. Guardar `limitante: 'nicA'|'nicB'|'cabo'`.
- `propagacao = comprimento / 2e8` (s).
- Cobre acima de 100 m: taxa cai para 100 Mb/s e perda por erro ≈ 2% por 10 m excedentes (sorteio no RNG).

### Porta de saída
- Fila FIFO com limite `fila` (pacotes); `ocupada` booleano.
- Transmitir: `txDur = bits / taxa`; evento `fimTx` em `t+txDur`; evento `chegada` no outro lado em `t+txDur+prop`.
- Fila cheia → descarte com motivo `'fila cheia'` (registro + X na animação).

### Hub (domínio de colisão)
- União de hubs ligados entre si = um domínio half-duplex.
- CSMA/CD 1-persistente: quem espera transmite quando o meio fica livre (vários ao mesmo tempo → colisão).
- Janela de colisão = 2 × maior propagação do domínio; jam; backoff exponencial binário,
  slot = 512 tempos de bit, desiste após 16 tentativas (`'excesso de colisões'`).
- Quadro entregue a todas as outras portas do domínio.
- Fase 1: modelo funcional; fase 3: passo a passo detalhado.

### Switch
- Store-and-forward. Aprende MAC de origem → porta. Destino conhecido: encaminha; desconhecido: inunda;
  mesma porta de entrada: filtra. Tabela visível na aba Configuração.

### Roteador (modo automático)
- Segmentos L2 = componentes conexos sem atravessar portas de roteador.
- Grafo bipartido hosts/roteadores ↔ segmentos; BFS a partir de cada destino → próximo salto.
- `l2dst` do próximo salto = MAC do host destino ou MAC da interface `${roteadorId}/${porta}`.
- Hosts ignoram quadros não destinados a eles (registro `'ignorado'`, útil para mostrar o hub).
- Fase 2 troca o modo automático por IP real (tabelas, ARP); fase 4 por Dijkstra/vetor de distância.

### Pacote
`{ id, fluxo, seq, tipo:'dados'|'ack'|'ping'|'pong', tamanho, origem, destino, l2src, l2dst, camadas }`.
Dados 1500 B (MSS 1460), ACK 64 B, ping 64 B, UDP 1000 B.

### Envios
- **Arquivo** (TCP): tamanho em bytes, segmentado em MSS.
- **Fluxo contínuo** (UDP, como CBR do NS2): taxa, início, duração.
- **Rajadas**: N pacotes a cada T segundos.
- **Pacote único** e **Ping** (eco + resposta, mostra RTT).

### TCP simplificado
- cwnd inicial 10 segmentos; partida lenta; prevenção de congestionamento `+= 1/cwnd` por ACK.
- 3 ACKs duplicados → retransmissão rápida, `ssthresh = cwnd/2`, `cwnd = ssthresh`.
- RTO a partir de srtt/rttvar (algoritmo de Karn, sem amostra de retransmitido); timeout → `cwnd = 1`, volta-N.
- Receptor: ACK cumulativo, guarda fora de ordem.
- Sem handshake na fase 1 (opcional na fase 2 com SYN/FIN visíveis).

### Medições
Por envio: início, fim, bytes entregues, vazão média e ao longo do tempo, atraso fim a fim (média, mín, máx),
perdas por motivo, retransmissões. Por porta: ocupação da fila no tempo, descartes. Exportar CSV.

## 7. Animação (vista Tempo e Lógica em simulação)

- Velocidade expressa como "1 s na tela = X de simulação" (1 µs … 1 s; padrão automático pelo envio).
- **Modo ponto** (padrão): posição = `(t − inicioTx) / (txDur + prop)` ao longo do cabo.
- **Modo bits no fio** (graduação): barra com frente em `(t − inicioTx)/prop` e cauda em `(t − inicioTx − txDur)/prop`
  — mostra que pacote grande "ocupa" o cabo.
- Mais de 40 pacotes num cabo → **trem** (um bloco com contador).
- Arquivos grandes (ex.: 5 GB): zoom de tempo, "muitos pacotes juntos", botão "próximo evento interessante" (perda, fila cheia, retransmissão).
- Filas desenhadas como pilha ao lado da porta; descarte = X vermelho com motivo no registro.
- Motor avança incrementalmente até o tempo exibido com orçamento de eventos por quadro (ex.: 20 000).
- **Sem movimento** (preferência de acessibilidade): não anima sozinho; avança por passos.

### Cores
- Cor automática por envio (paleta com contraste AA nos dois temas) + **forma** diferente (círculo, quadrado,
  triângulo, losango) para não depender só de cor.
- ACK: mesma cor do fluxo, menor e vazado. Retransmissão: contorno tracejado. Perda: X.

## 8. Camadas

- Ficha por dispositivo: camadas OSI e TCP/IP em que atua, função em cada uma e dados que guarda.
  Placa de rede = física + enlace; hub = física; switch = física + enlace (tabela MAC); roteador = 1–3
  (tabela de rotas); roteador doméstico = até aplicação (DHCP, NAT, DNS); hosts = todas; modem/ONT = física + enlace.
- **Abrir o pacote**: clicar num pacote pausa e mostra o envelope camada a camada
  (Ethernet: MACs; IP: endereços, TTL; TCP/UDP: portas, seq/ack; dados: tamanho).

## 9. Modos

- **Técnico**: sem fórmulas; foco em diagnóstico ("por que ficou lento?", gargalo destacado).
- **Graduação**: campo "Previsão" antes de rodar (atraso, vazão); depois compara com o medido; mostra fórmulas.
- Alternância **bits/bytes** em todos os rótulos; unidades SI (MB = 10^6 B) com dica sobre MiB.

## 10. Entrega (aluno) — fase 1

- Arquivo → Entregar: pede nome e matrícula, gera arquivo `.bancada` com:
  projeto, resultado da simulação, `historico` encadeado (cada passo relevante: `{t, acao, hashAnterior, hash}`),
  **código de verificação** = SHA-256 do conteúdo canônico (8 primeiros caracteres exibidos).
- Cifragem (fase 1, se der tempo; senão fase 2): AES-GCM com chave aleatória cifrada pela **chave pública RSA-OAEP da
  professora** embutida em `js/entrega.js` (só a pública). A chave privada fica só na bancada-professora.
- Autosave em localStorage com indicador "Salvo ✓" e horário.
- Limite honesto: código no cliente pode ser estudado; a defesa real é o corretor **re-executar** a simulação
  e as verificações (que o aluno não tem).

## 11. Endereçamento — fase 2

- IPv4 e IPv6. Professora dá um bloco, aluno divide em sub-redes; ferramenta confere sobreposição, tamanho, gateway.
- **Bloco por aluno**: derivado de hash(matrícula + id da atividade) → ex.: 10.47.112.0/24, 2001:db8:2f70::/48.
  O corretor recalcula.
- DHCP, NAT e SLAAC simplificados; ARP visível (pedido em broadcast, resposta, tabela).

## 12. Outras funções (fases 2+)

- Exportar pcap (formato libpcap, cabeçalhos Ethernet/IPv4/TCP/UDP sintéticos) para abrir no Wireshark.
- Derrubar cabo ou dispositivo durante a simulação (evento agendado ou clique).
- Vista **Planta**: planta baixa (imagem de fundo ou grade), medição de cabos (90 m permanente + 10 m cordões),
  rack e identificação, conferência pela norma, lista de materiais. Wi-Fi fora (UniFi Design Center).
- **Escalas**: Prédio (LAN), Acesso (ponto de demarcação: ONT/ONU, modem, CPE, conversor de mídia, roteador de borda;
  lado provedor splitter/OLT/POP), Mapa (MAN do provedor como nuvem que abre; WAN: link dedicado, VPN pela Internet,
  MPLS/Metro Ethernet). Qualquer projeto vira **bloco** em outro (LAN real ou genérica: só gateway, hosts e perfil de tráfego).
- Fase 3: CSMA/CD passo a passo, aprendizado do switch passo a passo, VLAN.
- Fase 4: roteamento Dijkstra e vetor de distância passo a passo.
- Fase 5 (2028): BGP com políticas, SDN com tabelas de fluxo.
- Futuro: servidores com serviços (web, DNS, e-mail), sem fio (CSMA/CA).

## 13. Acessibilidade (obrigatório em toda entrega)

- acessibilidade.css/js em todas as páginas (VLibras, pular para conteúdo, modo simples).
- Nada se move sem o usuário pedir; respeitar `prefers-reduced-motion`.
- Tudo operável por teclado; foco visível; `aria-live` para eventos da simulação ("pacote 12 descartado: fila cheia").
- Nunca só cor (forma + texto). Fonte ajustável (zoom 50–150% como em arquitetura_de_computadores). Sem som contínuo.
- Linguagem simples, termos técnicos com dica (title/tooltip) explicando o que é e para que serve.

## Decisões de 19/12 (professora)
- Ícones: estilo do Packet Tracer (reconhecível pelo aluno), desenho próprio; categorias por cor; legíveis em 48 px.
- Planta: modelos realistas e importação de planta real com calibração de escala; eletrocalhas com ocupação; tabela de preços aproximados em js/precos.js atualizada por semestre.
- D06 tem Linux com sudo: práticas com ip netns e tc netem podem complementar a Bancada.

## 14. Acessibilidade visual e sensorial (requisito de todos os lotes)

Painel **Acessibilidade** (botão fixo no cabeçalho, atalho Alt+A). Preferências salvas em localStorage, valem para o usuário, não vão no arquivo `.bancada`.

**Cores e daltonismo**
- Paletas de fluxo selecionáveis: *Padrão*, *Daltonismo* (Okabe-Ito, seguras para deuteranopia, protanopia e tritanopia), *Alto contraste* e *Monocromático* (só tons de cinza, tudo distinto por forma, padrão e rótulo).
- Nunca só cor: cada envio tem forma própria, **padrão de preenchimento/traço** (liso, listrado, pontilhado) e rótulo/número. Estados (ok, perda, fila cheia, colisão) têm ícone e texto além da cor (✓, ✕, ⚠).
- Contraste: texto 4,5:1, elementos de interface e gráficos 3:1 (WCAG AA) nos temas claro, escuro e alto contraste. Conferir por script (razão de contraste das variáveis CSS) nos testes.
- Teste visual: renderizar telas com filtros de simulação de daltonismo e conferir que os envios continuam distinguíveis.

**Texto e leitura**
- Tamanho da fonte 50–150% (já previsto) e da interface inteira; espaçamento de linhas e letras ajustável; opção **fonte de leitura fácil** (pilha de fontes do sistema sem serifa, letras abertas, maior espaçamento; sem baixar fontes externas); sem texto justificado nem tudo em maiúsculas; frases curtas.
- Números sempre com unidade e separador de milhar; unidades mostram também a conta ("10 MB = 80 Mb"); modo Técnico sem fórmulas.
- Rótulos dos dispositivos sempre visíveis (opção de mostrar/ocultar detalhes); tamanho dos ícones, dos pacotes e espessura dos cabos ajustáveis.

**Movimento, brilho e sensibilidade sensorial**
- Nada pisca mais de 3 vezes por segundo (WCAG 2.3.1); sem flashes de tela cheia; "Reduzir movimento" (nada anima sozinho, avança por passos) respeita `prefers-reduced-motion`.
- **Modo calmo**: cores menos saturadas, sem sombras e brilhos, sem sons, sem animações de destaque.
- Sem som por padrão; sons curtos opcionais; nunca contínuos.
- Pausar, passo a passo e recomeçar sempre visíveis.

**Teclado, leitor de tela e motricidade**
- Tudo operável sem mouse: **Adicionar dispositivo e Ligar** por menu/teclado (alternativa ao arrastar), setas movem, Tab percorre, Enter abre o painel; alvos de clique de pelo menos 44 px; arrastar nunca é a única forma.
- Leitor de tela: dispositivos e cabos com `role` e `aria-label` ("Switch 1, 8 portas, ligado ao PC 2 por Cat6 de 30 m, 1 Gb/s"); **Tabela da rede** (lista textual alternativa da topologia e dos envios) e **Registro em texto** do que acontece, em `aria-live` com controle de verbosidade.
- Foco sempre visível (laranja da marca, 3 px, contraste 3:1 contra qualquer fundo).
- Zoom da área de trabalho independente do da página; ajustar à tela; rolagem por teclado.

**Cognitivo (TDAH, TEA, dislexia, discalculia)**
- Modo simples (já existe) esconde opções avançadas; instruções da atividade em passos curtos, sempre visíveis; uma tarefa de cada vez; confirmações antes de apagar; desfazer.
- Mensagens de erro dizem o que aconteceu e o que fazer.

## 15. Painéis redimensionáveis e telas pequenas

- **Paleta (esquerda), painel do item (direita) e rodapé** (atividade e linha do tempo) têm alça de arrastar para mudar o tamanho (mouse e toque) **e** equivalente por teclado: foco na alça + setas (passo de 16 px, Shift = 64 px), Home/End para mínimo/máximo, Enter/Espaço para colapsar e restaurar (`role="separator"`, `aria-orientation`, `aria-valuenow/min/max`, `aria-controls`).
- Cada painel tem botão de **colapsar** (vira uma faixa estreita com ícone e rótulo vertical; clicar ou Enter reabre). A área de trabalho ocupa o espaço liberado. Atalhos: Alt+1 paleta, Alt+2 painel do item, Alt+3 rodapé; Alt+0 restaura tudo.
- Tamanhos mínimo (160 px) e máximo (50% da largura) por painel; duplo clique na alça restaura o padrão.
- **Telas pequenas** (largura < 900 px): painéis começam colapsados; ao abrir um, ele sobrepõe a área de trabalho como gaveta (com botão fechar e Esc); abaixo de 600 px só um painel aberto por vez. O menu superior quebra em linha ou vira botão "Menu". Nada fica cortado e a página não precisa de rolagem horizontal; zoom de 200% continua utilizável (WCAG 1.4.10).
- Preferências (larguras e estado colapsado) salvas em localStorage, por usuário, fora do arquivo `.bancada`. Mudar o tamanho de um painel nunca reinicia nem pausa a simulação; a área SVG se ajusta (ResizeObserver) mantendo o centro da vista.
- Respeita "Reduzir movimento": a abertura/fechamento dos painéis é instantânea.

## 16. IPv4 e ARP (L13)

- Porta: `ip` (texto) e `prefixo` (0–32). Dispositivo: `config.gateway`, `config.modoRota` (`automatico`|`manual`), `config.rotas` `[{rede, prefixo, proximoSalto}]`.
- O motor entra em **modo IP** quando alguma porta tem IP; sem IP, continua o modo anterior (roteador por BFS).
- ARP: pedido em broadcast `ff:ff:ff:ff:ff:ff`, resposta direta, tabela por dispositivo, fila de espera (32), 3 tentativas a cada 1 s. Roteador: MAC por interface `02:bc:01:PP:HH:LL`.
- Roteador: rotas conectadas + manuais + (se não manual) automáticas; escolhe o prefixo mais longo; TTL.
- Motivos de descarte: sem endereço IP, destino sem endereço IP, sem gateway, ARP sem resposta, sem rota.
- API: `tabelaARP`, `tabelaRotas`, `modoIP`; `BC.ip` (conversões, `conferir`), `BC.enderecos.automatico`.

## 17. Projeto de endereçamento (L14)

- `projeto.enderecamento = { sub: [{ nome, hosts, v4: "10.1.2.0/26", v6: "2001:db8:1:1::/64" }] }`.
- Bloco do aluno: `BC.enderecamento.bloco(matricula, atividadeId)` (hash estável; o corretor recalcula). Sem matrícula: 10.0.0.0/24 e 2001:db8::/48.
- Verificação `enderecamento`: o plano confere (formato, rede alinhada, dentro do bloco, tamanho, sem sobreposição, IPv6 /64, IPs e gateways do projeto dentro do plano).
- O motor ainda não encaminha IPv6 (L15).

## 18. DHCP, NAT e SLAAC (L15)

- Host: `config.dhcp` (só pede se não tiver IP fixo). Roteador: `config.servidorDhcp {ativo, inicio, quantidade}` (faixa na rede da interface em que o pedido chegou), `config.nat {ativo, fora: "p1"}`; porta de roteador: `v6` (prefixo /64 anunciado).
- Pacotes `tipo: 'dhcp'` (`dhcpOp`: discover, offer, request, ack; UDP 68/67; 342 B). Pacotes IP agora trazem `portaSrc`/`portaDst`.
- NAT: tradução por fluxo (`tabelaNAT`), porta externa a partir de 1024; resposta usa o IP externo do roteador e é traduzida na volta.
- API: `tabelaNAT(id)`, `tabelaDHCP(id)`. SLAAC: `BC.ip6.slaac(prefixo64, mac)` (apenas exibição).

## 19. pcap e falhas (L16)

- `projeto.falhas = [{ t, alvo: 'cabo'|'dispositivo', id, estado: 'cai'|'volta' }]`. Motivos de perda novos: `cabo caído`, `equipamento desligado`.
- Captura: `criar(proj, { captura: true })`, `capturas()` (tx na saída de cada porta e rx na chegada); `BC.pcap.filtrar/gerar`. Quadros sintéticos (carga zerada), timestamps relativos a t = 0.

## 20. Planta (L17)

- `projeto.planta = { modelo, largura, altura, peDireito, paredes[], portas[], moveis[], fundo: {url, larguraPx, alturaPx, mPorPx}|null, pos: {idDisp: {x,y}}, infra: [{id,tipo:'tomada'|'rack'|'patch',nome,x,y}], cabos: {idCabo: {caminho:[{x,y}], modo:'teto'|'rodape', folga, cordoes, total, permanente}}, seq }`. Unidade: metros.
- Medição: `BC.plantas.comprimento(pontos, {peDireito, modo, folga, cordoes, alturaA, alturaB})`: horizontal + vertical (teto: soma das subidas até o pé-direito) + folga; `conferir` aplica 90 m permanente + 10 m cordões.

## 21. Eletrocalhas, identificação, norma e materiais (L18)

- `planta.calhas = [{id, nome, x1, y1, x2, y2, secao: '100x50'|'200x50'|'300x75'}]`, `planta.norma = 'ambas'|'nbr'|'tia'` (padrão 'ambas': decisão da professora em 30/12/2026, usar as duas normas), `planta.cabos[id].rotulo`.
- Diâmetros usados (mm): cat5e 5,0; cat6 6,0; cat6a 7,5; fibra 3,0. Ocupação máxima recomendada 40%.
- Lista: metros de cabo por tipo (do traçado; sem traçado usa o comprimento da vista Lógica), 2 conectores por cabo (RJ45 ou LC), keystone por ponto, patch panel de 24 portas, caixas de tomada, racks, metros de calha, 2 cordões de manobra por cabo cobre com cordões > 0. Preços em `js/precos.js`.

## 22. Escala Acesso e blocos (L19)

- `meta.escala`: `predio` | `acesso` | `mapa` (L23: existe; categoria 'Mapa e WAN': `man`, `pe`; cabos `link-dedicado`, `metro-ethernet`, `mpls`; `config.vpn {ativo, par, redes[]}` no roteador; comprimento até 4000 km). Tipos novos: `ont`, `modem`, `conversor`, `splitter`, `olt` (comportamento switch) e `lan-generica` (host).
- Roteador: `config.wan {modo: 'dhcp'|'pppoe', porta}`, `config.servidorPppoe {ativo, inicio, quantidade}`, `config.redirecionamentos [{portaExterna, ipInterno, portaInterna}]`. Pacotes `tipo: 'pppoe'` (mesmos `dhcpOp`: discover=PADI, offer=PADO, request=PADR, ack=PADS).
- NAT em cadeia: `natPorFluxo[fluxo]` é uma lista; a resposta traduz o destino passo a passo. Entrada de porta publicada: `tipo: 'redir'`.
- `modelo.inserirBloco(projeto, dx, dy, prefixo)` junta outro projeto (ids e MACs novos).

## TCP opcional: SACK e RED (30/12/2026)
- Envio de arquivo: `sack: true` (ACK leva `sack: [[ini,fim]...]`, até 3 blocos; o emissor reenvia só os buracos).
- Projeto: `projeto.red = {ativo, minTh, maxTh, maxP}` (padrão desligado; 5, 15 e 0,1); vale para filas de switches e roteadores, não para a placa do host.
## Rede sem fio e CSMA/CA (L31, 30/12/2026)
- Dispositivo `ap` (ponto de acesso, comportamento switch). Host com `config.wifi = {ativo, alcance}` (metros, 5 a 100, padrão 30) ganha a porta `w1` (`wifi: true`). `projeto.wifi = {rtscts}`.
- Escala fixa: 6 px = 1 m na vista Lógica (`BC.wifi.PX_POR_M`). A associação é derivada das posições em cada simulação (`BC.wifi.associar`): cada estação liga ao AP mais próximo dentro do alcance dos dois. Taxa por distância: até 40% do alcance 54 Mb/s, até 70% 24, depois 6.
- Motor: cada associação vira um enlace virtual (`enlace.wifi`), com uma porta `rN` criada no AP; o AP é um switch. Meio compartilhado: escuta (DIFS 34 µs), recuo em intervalos de 9 µs com congelamento, quadro, ACK após SIFS (16 µs), janela de contenção 15 a 1023, até 7 retransmissões. Colisão é calculada no receptor (quem ouve dois sinais ao mesmo tempo perde o quadro), o que cria o terminal escondido. RTS/CTS opcional com NAV.
- Eventos: `wifi-tx`, `wifi-ack`, `wifi-cts`, `wifi-nav`, `wifi-perdido`, `wifi-timeout` (e `espera-meio`/`recuo` com `wifi:true`).
- Fora do escopo (segue no UniFi Design Center): projeto de cobertura real, canais e interferência entre células, paredes, roaming, segurança WPA, modo ad hoc.
## Ajustes de laboratório e fila SFQ (L32, 30/12/2026)
- Placa da porta: de 100 kb/s a 10 Gb/s, mais um campo livre em Mb/s (`porta.nic` em b/s, mínimo 1 kb/s). Cabo: `cabo.atraso` (segundos, 0 a 5) somado ao atraso de propagação. Fluxo e rajadas: `tamanhoPacote` (64 a 65535 bytes). Roteador, switch e hub: `modelo.definirPortas(id, n)` (2 a 48; só tira portas livres do fim).
- Rotas: ao cair ou voltar um cabo ou equipamento, as rotas automáticas (menos saltos e OSPF) são recalculadas 0,5 s depois (evento `rotas-reconverge`); BGP reconverge junto. O tráfego em voo usa as rotas antigas nesse intervalo.
- Lista de eventos em CSV: `BC.motor.csvEventos(registro)` (botão nas Medições).
- Fila SFQ: `porta.disc = 'fifo'|'sfq'`. 16 baldes por hash do envio, um pacote de cada balde por rodada; fila cheia descarta do balde mais pesado. Simplificações: conta pacotes (não bytes), sem perturbação do hash.


## Estado das pontas, tipos de cabo e celular (L33)

- **Cada ponta de cabo tem um marcador** (`js/estado-cabo.js`, `BC.estadoCabo`), igual na vista Lógica, Tempo, Planta e no painel: círculo verde (enlace estabelecido), triângulo laranja (ligado, enlace ainda não funcional: o equipamento da outra ponta está desligado), quadrado vermelho (erro: cabo errado ou acima do alcance), triângulo invertido roxo (cabo caído por falha). Sempre cor + forma + texto (tooltip, `aria-label` do dispositivo, painel do cabo, legenda). Cores em `--estado-ok|espera|erro|caido` (conferidas em `testes/contraste.test.js`).
- **Estilo da linha por tipo**: reta = par trançado direto (Cat5e/6/6A); tracejada = crossover; vazada = fibra; grossa com pontos = coaxial; pontilhada = WAN. O rótulo do cabo traz o tipo curto antes da velocidade.
- **Novos tipos**: `cat5e-cruzado` (crossover) e `coaxial` (10 Mb/s, 185 m). O crossover só serve entre equipamentos da mesma classe (host e roteador de um lado, switch e hub do outro); entre classes diferentes é erro: `taxaCabo` devolve 0, o motor descarta com motivo "cabo errado". Cabos diretos funcionam em qualquer par (Auto-MDI/MDI-X). Limite: não há modo "sem Auto-MDI/MDI-X".
- **Ferramenta Cabo**: um clique por ponta; depois da segunda a ferramenta volta para Selecionar (clicar em Cabo de novo liga outro).
- **Celular (< 900 px)**: cabeçalho compacto (Modo, bytes, Tema, Ajuda e Salvo ficam no Menu), vistas em uma linha, ferramentas na base do desenho, laterais de 44 px, rodapé recolhido (a vista Tempo o abre).

### Remover e religar cabos (L34)

- **Apagar um cabo**: selecione a linha do cabo e use o botão Apagar do painel do cabo, a tecla Delete (ou Backspace), ou o botão Apagar do topo (que agora apaga o cabo selecionado, ou o dispositivo se não houver cabo).
- **Religar sem apagar**: no painel do cabo, os campos Ponta A e Ponta B escolhem outro equipamento (`modelo.religarCabo(id, ponta, novoId)`): usa a primeira porta livre, mantém o tipo e recalcula o comprimento pela distância no desenho. Respeita travas da atividade.
- No celular, tocar num cabo abre o painel do item (gaveta) e apagar o fecha.

### Painel do cabo no celular e rótulo (L35)

- O painel do cabo tem **✕** no canto e o botão **Fechar** ao lado de Apagar cabo (desmarcam o cabo e fecham a gaveta no celular). No celular, **tocar fora da gaveta aberta fecha a gaveta** (o toque segue para o desenho).
- O rótulo do cabo traz só a velocidade (o tipo já aparece na linha e no painel), em fonte menor. No celular ele só aparece no cabo selecionado. A área de toque do cabo foi alargada (22 px, 30 px no celular), porque antes o toque contava com o rótulo.

### Botão Simular e velocidade da animação (L36)

- **▶ Simular** (barra de ferramentas, vista Lógica e Tempo): abre a vista Tempo, volta ao zero e toca. Só mexe depois do clique. Sem envios, avisa como criar um.
- No formulário de envio, **▶ Adicionar e simular** cria (ou salva) o envio e já toca.
- Na vista Tempo, **🐢 Mais devagar** e **🐇 Mais rápido** mudam a velocidade em passos de 10× (a partir do Automático também). A animação é a do motor: pacotes andando nos cabos, filas empilhadas nos equipamentos, descarte e "gargalo" marcados, como no NAM.
- Limite: com cabos de 1 Gb/s o pacote dura microssegundos e o Automático toca devagar; para ver "trens" de pacotes use cabos ou placas de 1 a 10 Mb/s (como nos exemplos de NS2) ou aumente a velocidade.

### Instrução visível e Simular no celular (L37)
- Com a ferramenta Envio ou Cabo ativa, uma faixa entre as vistas e o desenho diz o próximo passo ("toque no emissor", "agora toque no receptor") e tem o botão Cancelar. O `#avisos` continua só para leitor de tela.
- Em telas pequenas, a vista Tempo mostra à vista Recomeçar, Tocar/Pausar, Passo, Mais devagar e Mais rápido; o resto fica em "Mais controles".
- Velocidade Automática: se todos os envios são pings, usa pacote de ~100 bytes para calcular; durante o play, quando não há pacote no cabo nem em fila, o tempo salta até logo antes do próximo evento.
