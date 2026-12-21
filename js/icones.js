/* Ícones próprios em SVG (viewBox 48x48), no estilo geral dos simuladores de rede:
   silhuetas simples, contorno escuro e cor por categoria. Não copiam os da Cisco. */
(function (raiz) {
  'use strict';
  var BC = raiz.BC = raiz.BC || {};
  var C = '#1f2a37';          /* contorno */
  var AZ = '#5b9bd5', AZ2 = '#cfe3f5', CZ = '#9aa5b1', LAR = '#f0a04b', VD = '#4caf7a';
  function st(f) { return ' fill="' + f + '" stroke="' + C + '" stroke-width="2" stroke-linejoin="round"'; }
  var corpo = {
    pc: '<rect x="4" y="6" width="26" height="20" rx="2"' + st(AZ2) + '/><rect x="8" y="10" width="18" height="12" rx="1"' + st(AZ) + '/><rect x="14" y="26" width="6" height="4"' + st(CZ) + '/><rect x="9" y="30" width="16" height="3" rx="1"' + st(CZ) + '/><rect x="33" y="10" width="11" height="26" rx="2"' + st(CZ) + '/><circle cx="38.5" cy="16" r="1.5" fill="' + C + '"/><rect x="35" y="24" width="7" height="2" fill="' + C + '"/>',
    notebook: '<path d="M10 10h28a2 2 0 0 1 2 2v18H8V12a2 2 0 0 1 2-2z"' + st(AZ2) + '/><rect x="12" y="13" width="24" height="14" rx="1"' + st(AZ) + '/><path d="M3 32h42l-3 7H6z"' + st(CZ) + '/>',
    servidor: '<rect x="8" y="5" width="32" height="11" rx="2"' + st(CZ) + '/><rect x="8" y="18" width="32" height="11" rx="2"' + st(CZ) + '/><rect x="8" y="31" width="32" height="11" rx="2"' + st(CZ) + '/><circle cx="14" cy="10.5" r="1.8" fill="' + VD + '"/><circle cx="14" cy="23.5" r="1.8" fill="' + VD + '"/><circle cx="14" cy="36.5" r="1.8" fill="' + VD + '"/><path d="M22 10.5h13M22 23.5h13M22 36.5h13" stroke="' + C + '" stroke-width="2"/>',
    impressora: '<path d="M14 6h20v10H14z"' + st('#fff') + '/><rect x="5" y="16" width="38" height="16" rx="3"' + st(CZ) + '/><rect x="12" y="26" width="24" height="15"' + st('#fff') + '/><path d="M16 31h16M16 35h12" stroke="' + C + '" stroke-width="2"/><circle cx="37" cy="21" r="1.8" fill="' + VD + '"/>',
    tv: '<rect x="3" y="6" width="42" height="28" rx="2"' + st(C) + '/><rect x="6" y="9" width="36" height="22" rx="1"' + st(AZ) + '/><path d="M18 40h12M24 34v6" stroke="' + C + '" stroke-width="3" stroke-linecap="round"/><path d="M14 24l6-7 5 5 4-4 5 6z" fill="' + AZ2 + '"/>',
    voip: '<path d="M8 34V20a4 4 0 0 1 4-4h24a4 4 0 0 1 4 4v14a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z"' + st(CZ) + '/><path d="M6 14c4-6 32-6 36 0v3H6z"' + st(C) + '/><rect x="14" y="21" width="20" height="5" rx="1"' + st(AZ2) + '/><circle cx="16" cy="31" r="1.6" fill="' + C + '"/><circle cx="24" cy="31" r="1.6" fill="' + C + '"/><circle cx="32" cy="31" r="1.6" fill="' + C + '"/>',
    celular: '<rect x="14" y="3" width="20" height="42" rx="4"' + st(C) + '/><rect x="17" y="8" width="14" height="28" rx="1"' + st(AZ) + '/><circle cx="24" cy="41" r="1.8" fill="' + CZ + '"/>',
    hub: '<rect x="3" y="14" width="42" height="20" rx="3"' + st(LAR) + '/><rect x="8" y="26" width="5" height="5"' + st('#fff') + '/><rect x="16" y="26" width="5" height="5"' + st('#fff') + '/><rect x="24" y="26" width="5" height="5"' + st('#fff') + '/><rect x="32" y="26" width="5" height="5"' + st('#fff') + '/><path d="M9 20h30" stroke="' + C + '" stroke-width="2"/>',
    switch: '<rect x="3" y="14" width="42" height="20" rx="3"' + st(VD) + '/><rect x="8" y="26" width="5" height="5"' + st('#fff') + '/><rect x="16" y="26" width="5" height="5"' + st('#fff') + '/><rect x="24" y="26" width="5" height="5"' + st('#fff') + '/><rect x="32" y="26" width="5" height="5"' + st('#fff') + '/><path d="M9 22h14M19 19l4 3-4 3M39 22H25M29 19l-4 3 4 3" fill="none" stroke="' + C + '" stroke-width="1.8" stroke-linejoin="round"/>',
    roteador: '<circle cx="24" cy="24" r="19"' + st(AZ) + '/><path d="M24 9v30M9 24h30" stroke="#fff" stroke-width="3"/><path d="M19 13l5-5 5 5M19 35l5 5 5-5M13 19l-5 5 5 5M35 19l5 5-5 5" fill="none" stroke="' + C + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>',
    'roteador-domestico': '<rect x="4" y="26" width="40" height="14" rx="3"' + st(AZ) + '/><circle cx="12" cy="33" r="1.8" fill="' + VD + '"/><circle cx="18" cy="33" r="1.8" fill="' + LAR + '"/><path d="M14 26L10 8M34 26l4-18" stroke="' + C + '" stroke-width="3" stroke-linecap="round"/><path d="M20 20c2.5-3 5.5-3 8 0M16 15c5.5-6 10.5-6 16 0" fill="none" stroke="' + C + '" stroke-width="2" stroke-linecap="round"/><circle cx="24" cy="23" r="1.6" fill="' + C + '"/>',
    ont: '<rect x="6" y="14" width="36" height="22" rx="4"' + st('#fff') + '/><circle cx="14" cy="25" r="3" fill="' + VD + '"/><circle cx="22" cy="25" r="3" fill="' + LAR + '"/><path d="M30 25c0-5 8-5 8 0s-8 5-8 0z" fill="none" stroke="' + C + '" stroke-width="2"/><path d="M42 25h4" stroke="' + AZ + '" stroke-width="3"/>',
    modem: '<rect x="6" y="18" width="36" height="18" rx="3"' + st(CZ) + '/><path d="M12 18c0-8 8-8 8-8M36 18c0-8-8-8-8-8" fill="none" stroke="' + C + '" stroke-width="2"/><circle cx="14" cy="27" r="2.2" fill="' + VD + '"/><circle cx="21" cy="27" r="2.2" fill="' + LAR + '"/>',
    conversor: '<rect x="4" y="18" width="40" height="14" rx="3"' + st(AZ2) + '/><path d="M10 25h10M28 25h10M33 21l5 4-5 4" fill="none" stroke="' + C + '" stroke-width="2.4" stroke-linecap="round"/><circle cx="17" cy="25" r="3"' + st(LAR) + '/>',
    splitter: '<path d="M4 24h14M18 24l24-12M18 24h24M18 24l24 12" fill="none" stroke="' + C + '" stroke-width="3" stroke-linecap="round"/><circle cx="18" cy="24" r="5"' + st(LAR) + '/>',
    olt: '<rect x="6" y="6" width="36" height="36" rx="3"' + st(AZ) + '/><rect x="10" y="11" width="28" height="5"' + st('#fff') + '/><rect x="10" y="20" width="28" height="5"' + st('#fff') + '/><rect x="10" y="29" width="28" height="5"' + st('#fff') + '/><circle cx="34" cy="14" r="1.5" fill="' + VD + '"/><circle cx="34" cy="23" r="1.5" fill="' + VD + '"/>',
    man: '<ellipse cx="24" cy="26" rx="20" ry="14"' + st('#fff') + '/><circle cx="12" cy="26" r="3.5"' + st(VD) + '/><circle cx="24" cy="17" r="3.5"' + st(VD) + '/><circle cx="36" cy="26" r="3.5"' + st(VD) + '/><circle cx="24" cy="35" r="3.5"' + st(VD) + '/><path d="M14 24l8-5M26 19l8 5M34 28l-8 5M22 33l-8-5" stroke="' + C + '" stroke-width="2"/>',
    pe: '<circle cx="24" cy="24" r="19"' + st(LAR) + '/><path d="M24 9v30M9 24h30" stroke="#fff" stroke-width="3"/><path d="M24 9l-4 5h8zM24 39l-4-5h8zM9 24l5-4v8zM39 24l-5-4v8z" fill="#fff"/>',
    'lan-generica': '<path d="M14 36a8 8 0 0 1-1-16 10 10 0 0 1 19-2 8 8 0 0 1 4 18z"' + st(AZ2) + '/><rect x="14" y="22" width="8" height="6" rx="1"' + st(AZ) + '/><rect x="26" y="22" width="8" height="6" rx="1"' + st(AZ) + '/><path d="M18 28v4M30 28v4M18 32h12" stroke="' + C + '" stroke-width="2"/>'
  };
  function svg(id, tamanho) {
    var t = tamanho || 48;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="' + t + '" height="' + t + '" aria-hidden="true" focusable="false">' + (corpo[id] || '<rect x="6" y="6" width="36" height="36" rx="4"' + st(CZ) + '/>') + '</svg>';
  }
  BC.icones = { svg: svg, ids: Object.keys(corpo), corpo: corpo };
  if (typeof module !== 'undefined' && module.exports) module.exports = BC;
})(typeof window !== 'undefined' ? window : globalThis);
