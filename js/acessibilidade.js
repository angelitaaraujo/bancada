/* Acessibilidade comum a todas as páginas: VLibras (Libras), "Ir para o conteúdo"
   e "Modo simples". Um arquivo só: novas páginas só precisam carregá-lo no <head>.
   Sem dependências além do widget oficial VLibras (gov.br), carregado de vlibras.gov.br. */
(function () {
  'use strict';
  var root = document.documentElement;
  var KEY_SIMPLES = 'ac-modo-simples';
  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* modo privado */ } }

  /* Aplica o Modo simples antes de desenhar a página (evita "piscar"). */
  if (ler(KEY_SIMPLES) === '1') root.classList.add('modo-simples');

  /* ---------- VLibras (widget oficial do governo federal) ---------- */
  function iniciarVLibras() {
    if (document.querySelector('[vw]')) return;
    var vw = document.createElement('div');
    vw.setAttribute('vw', '');
    vw.className = 'enabled';
    vw.innerHTML =
      '<div vw-access-button class="active"></div>' +
      '<div vw-plugin-wrapper><div class="vw-plugin-top-wrapper"></div></div>';
    document.body.appendChild(vw);
    var s = document.createElement('script');
    s.src = 'https://vlibras.gov.br/app/vlibras-plugin.js';
    s.async = true;
    s.onload = function () {
      try { new window.VLibras.Widget('https://vlibras.gov.br/app'); }
      catch (e) { /* sem rede ou bloqueado: o resto do site segue funcionando */ }
    };
    document.body.appendChild(s);
  }

  /* ---------- Ir para o conteúdo (teclado e leitor de tela) ---------- */
  function criarSalto() {
    var main = document.querySelector('main');
    if (!main || document.querySelector('.skip-link')) return;
    if (!main.id) main.id = 'conteudo-principal';
    main.setAttribute('tabindex', '-1');
    var a = document.createElement('a');
    a.className = 'ac-salto';
    a.href = '#' + main.id;
    a.textContent = 'Ir para o conteúdo';
    a.addEventListener('click', function () { main.focus(); });
    document.body.insertBefore(a, document.body.firstChild);
  }

  /* ---------- Modo simples ---------- */
  function aplicarSimples(lig) {
    root.classList.toggle('modo-simples', lig);
    var b = document.getElementById('btn-modo-simples');
    if (b) {
      b.setAttribute('aria-pressed', lig ? 'true' : 'false');
      b.textContent = lig ? '🧩 Modo simples: ligado' : '🧩 Modo simples';
    }
    gravar(KEY_SIMPLES, lig ? '1' : '0');
    var av = document.getElementById('ac-aviso-simples');
    if (av) av.textContent = lig
      ? 'Modo simples ligado: menos itens na tela, botões maiores e a teoria escondida.'
      : 'Modo simples desligado.';
  }
  function criarBotaoSimples() {
    var grupo = document.querySelector('.control-group');
    if (!grupo) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.id = 'btn-modo-simples';
    b.className = 'btn-icon';
    b.setAttribute('aria-pressed', 'false');
    b.title = 'Mostra só o essencial, com botões maiores';
    b.textContent = '🧩 Modo simples';
    b.addEventListener('click', function () { aplicarSimples(!root.classList.contains('modo-simples')); });
    grupo.appendChild(b);
    var av = document.createElement('div');
    av.id = 'ac-aviso-simples';
    av.className = 'ac-so-leitor';
    av.setAttribute('role', 'status');
    av.setAttribute('aria-live', 'polite');
    document.body.appendChild(av);
    var lig = root.classList.contains('modo-simples');
    b.setAttribute('aria-pressed', lig ? 'true' : 'false');
    if (lig) b.textContent = '🧩 Modo simples: ligado';
  }

  document.addEventListener('DOMContentLoaded', function () {
    criarSalto();
    criarBotaoSimples();
    iniciarVLibras();
  });
})();
