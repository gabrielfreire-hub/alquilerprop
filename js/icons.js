/* SVGs inline + metadatos de las 9 plataformas. Sin dependencias. */
(function (w) {
  'use strict';

  var P = {
    zonaprop: '<path d="M3 10.6 12 3.5l9 7.1V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    argenprop: '<path d="M3.5 21V7.5L12 3l8.5 4.5V21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 21v-6h8v6M8 10.5h8" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    ml: '<path d="M4.5 8.5h15l-1.3 9.2a2 2 0 0 1-2 1.8H7.8a2 2 0 0 1-2-1.8z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    buscaprop: '<circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.4 15.4 21 21M7.5 11.5l3-4 3 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    properati: '<path d="M12 2.6 21.4 12 12 21.4 2.6 12z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.6 12h6.8M12 8.6v6.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    inmoclick: '<path d="M7 3v6.5a5 5 0 0 0 10 0V3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 14.5V21M8.5 18h7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    remax: '<path d="M12 3c3.9 0 6.5 2.7 6.5 6.2 0 4.3-4.4 6.4-4.4 9.8h-4.2c0-3.4-4.4-5.5-4.4-9.8C5.5 5.7 8.1 3 12 3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.9 21h4.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    mudafy: '<path d="M3.5 8.2 12 3.6l8.5 4.6v7.6L12 20.4l-8.5-4.6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.5 8.2 12 12.8l8.5-4.6M12 12.8v7.6" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    clarin: '<path d="M4 4.5h12.5a3.5 3.5 0 0 1 3.5 3.5v11.5H7.5A3.5 3.5 0 0 1 4 16z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7.5 8.5h9M7.5 12h9M7.5 15.5h5.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    rentola: '<path d="M3.5 11 12 4l8.5 7v9h-17z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.5 14.5l2 2 3.5-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
  };

  var SOURCES = [
    { id: 'zonaprop', name: 'ZonaProp', cls: 'src-zonaprop', site: 'zonaprop.com.ar' },
    { id: 'argenprop', name: 'Argenprop', cls: 'src-argenprop', site: 'argenprop.com' },
    { id: 'ml', name: 'MercadoLibre', cls: 'src-ml', site: 'mercadolibre.com.ar' },
    { id: 'buscaprop', name: 'BuscadorProp', cls: 'src-buscaprop', site: 'buscadorprop.com.ar' },
    { id: 'properati', name: 'Properati', cls: 'src-properati', site: 'properati.com.ar' },
    { id: 'inmoclick', name: 'Inmoclick', cls: 'src-inmoclick', site: 'inmoclick.com.ar' },
    { id: 'remax', name: 'RE/MAX', cls: 'src-remax', site: 'remax.com.ar' },
    { id: 'mudafy', name: 'Mudafy', cls: 'src-mudafy', site: 'mudafy.com.ar' },
    { id: 'clarin', name: 'Clarín Inmuebles', cls: 'src-clarin', site: 'clasificados.clarin.com' },
    { id: 'rentola', name: 'Rentola', cls: 'src-rentola', site: 'rentola.ar' }
  ];

  var byId = {};
  SOURCES.forEach(function (s) { byId[s.id] = s; });

  function icon(id, cls) {
    var d = P[id] || '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/>';
    return '<span class="ic ' + (cls || '') + '" aria-hidden="true">' +
      '<svg viewBox="0 0 24 24" focusable="false">' + d + '</svg></span>';
  }

  w.AP_SOURCES = SOURCES;
  w.AP_SOURCE = byId;
  w.AP_ICON = icon;
})(window);
