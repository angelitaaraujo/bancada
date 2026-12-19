# Repositório bancada

**Bancada**: simulador de redes didático, com a cara do Packet Tracer. Esta é a **ferramenta do aluno**,
que é pública e publicada no GitHub Pages a partir da raiz da branch `main`. A ferramenta da professora
(Autoria, gabarito, corretor em lote, chave privada) fica no repositório PRIVADO `angelitaaraujo/bancada-professora`.

Disciplinas: Redes (Técnico em Informática integrado, INC0730-2) e Redes de Computadores I (Ciência da
Computação, CCC0734), IFC Campus Videira. Professora: Angelita.

## Leia antes de trabalhar

1. `docs/ESPECIFICACAO.md` explica o que construir e como, com o desenho técnico do motor.
2. `docs/PLANO.md` lista os lotes, com status e critérios de aceite. Trabalhe só no lote indicado e marque o status ao terminar.
3. Especificação para leitura humana (Claude Doc): https://claude.ai/artifact/Kr4ySMsmkBBwin4HaLscWJ

## Regras técnicas

- HTML, CSS e JavaScript puros. Sem build, sem npm, sem framework, sem CDN (exceção: o widget VLibras).
- **Scripts clássicos, não ES modules**: a ferramenta da professora roda por `file://`, onde módulos são bloqueados.
  Use um namespace global `window.BC` e uma IIFE com `'use strict'` por arquivo.
- Todo caminho é relativo. Os exemplos ficam em `js/exemplos.js`, como objetos JS, porque `fetch` de JSON falha em `file://`.
- O motor (`js/motor.js`) não toca no DOM, para poder rodar e ser testado no Node (`node testes/motor.test.js`).
- O projeto é salvo em JSON (`.bancada`). O formato está em `docs/ESPECIFICACAO.md`; mudou o formato, suba `versao`.
- Desempenho: os PCs do laboratório têm 4 GB de RAM. Nada de bibliotecas pesadas; a animação usa `requestAnimationFrame` e um orçamento de tempo por quadro.

## Acessibilidade (obrigatória, turmas com TEA, TDAH, dislexia, discalculia e AEE)

- Todas as páginas carregam `css/acessibilidade.css` e `js/acessibilidade.js` (VLibras, "Ir para o conteúdo" e Modo simples), copiados de `angelitaaraujo/arquitetura_de_computadores`.
- Nada se move sozinho sem a pessoa pedir; sempre há "um passo" e "recomeçar". Respeite `prefers-reduced-motion` e a classe `html.sem-movimento`.
- Teclado completo; foco visível; `aria-live` nas mensagens.
- Nunca dependa só da cor: cada tipo de pacote e cada envio tem forma e rótulo próprios.
- Sem som contínuo; o som sempre pode ser desligado.

## Acessibilidade visual e sensorial (seção 14 da especificação — vale para todo lote)

- Daltonismo: nunca só cor; todo envio/estado tem forma + padrão (liso, listrado, pontilhado) + rótulo; paletas selecionáveis (Padrão, Daltonismo Okabe-Ito, Alto contraste, Monocromático). Cores sempre por variáveis CSS.
- Contraste mínimo 4,5:1 (texto) e 3:1 (interface) nos temas claro, escuro e alto contraste.
- Nada pisca mais de 3 vezes por segundo; modo calmo e reduzir movimento respeitados; sem som por padrão.
- Dispositivos e cabos com `aria-label`; "Tabela da rede" e registro em texto como alternativa ao desenho; **arrastar nunca é a única forma** (menu/teclado equivalente); alvos de 44 px; foco visível.
- Preferências do usuário em localStorage, fora do arquivo `.bancada`.
- Estilo de cada envio/fluxo: `BC.prefs.estiloFluxo(i)` (cor por variável, forma, padrão). Preferências em `js/prefs.js`.
- Rode também `node testes/contraste.test.js` quando mexer em cores.
- Antes de concluir um lote, confira os itens da seção 14 que ele toca.

## Painéis e telas pequenas (seção 15 da especificação)

- Todo painel lateral ou rodapé novo usa o componente de painel redimensionável/colapsável (alça com mouse, toque e teclado; botão colapsar; Alt+1/2/3/0). Não crie painel fixo.
- Em largura < 900 px os painéis começam colapsados e abrem como gaveta; nada cortado, sem rolagem horizontal, zoom 200% utilizável.
- Redimensionar nunca pausa nem reinicia a simulação. Preferências em localStorage.

## Conteúdo e segurança

- Repositório público: **nunca** coloque aqui gabaritos, verificações que valem nota, chaves privadas nem material de avaliação.
- Textos em português do Brasil, frases curtas, termo técnico com explicação ao passar o mouse.
- Ícones próprios em SVG (`js/icones.js`), sem copiar os da Cisco.

## Fluxo de trabalho dos lotes

- Antes de começar: `git pull --rebase origin main`.
- Teste no Chromium headless (Playwright já instalado: `require('playwright')`), sem erros no console, e rode os testes do motor no Node.
- Commit em `main` com mensagem em português, descrevendo o lote, e `git push origin main`.
- Atualize o status do lote em `docs/PLANO.md` no mesmo commit.

## Identidade visual (marca da professora)

- Cores para tela: verde `#315745` (ação principal e títulos), laranja `#e95a22` (destaque, foco, linha do topo), cinza claro `#ececec` (fundo). Estão como variáveis em `css/bancada.css` (`--acento`, `--destaque`, `--bg`); use as variáveis, não cores soltas.
- Tema escuro usa fundo verde bem escuro derivado da marca, com laranja como acento.
- Logo: `img/icone.png` (cabeçalho, favicon em `img/favicon.png`) e `img/logo.png` (rodapé). Sempre sobre fundo branco; não deformar nem recolorir.
- Orientação: não usar laranja como cor de texto pequeno sobre branco (contraste baixo).
