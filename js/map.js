/* Leaflet: inicializacion, pins de precio y agrupado simple (>300 pins). */
(function (w) {
  'use strict';

  var map = null, layer = null, group = null;
  var markers = new Map();
  var last = { items: [], bands: [0, 0] };
  var onPick = null, sel = null;
  // OpenStreetMap directo: sin clave, sin registro, sin SDK.
  var TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  var FALLBACK = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
  var HOME = [-34.7206, -58.2546]; // Quilmes centro: eje del corredor sur
  var HOME_ZOOM = 12;
  var ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  var ATTR_FB = ATTR + ' &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>';

  function fmtPin(v, curr) {
    if (v == null || isNaN(v)) return '?';
    var txt;
    if (v >= 1e6) txt = (Math.round(v / 1e5) / 10).toString().replace('.', ',') + ' M';
    else if (v >= 1000) txt = Math.round(v / 1000) + ' k';
    else txt = String(Math.round(v));
    return (curr === 'USD' ? 'US$ ' : '$ ') + txt;
  }

  function bandOf(v) {
    var b = last.bands;
    if (!v || !b[1]) return '';
    return v <= b[0] ? 'low' : (v <= b[1] ? '' : 'high');
  }

  function pin(l, selCls) {
    var v = l.curr === 'USD' ? l.rent : (l.total_month != null ? l.total_month : l.rent);
    return '<div class="pin ' + bandOf(l.total_ars) + (selCls ? ' is-sel' : '') + '">' +
      fmtPin(v, l.curr) + '</div>';
  }

  function init(pick) {
    var L = w.L;
    var host = document.getElementById('map');
    onPick = pick;
    if (!L) {
      host.innerHTML = '<div class="map-fail"><b>Sin conexión al CDN del mapa</b>' +
        '<span>La lista de fichas sigue funcionando. Recargá cuando vuelva la red.</span></div>';
      return false;
    }
    map = L.map(host, { minZoom: 9, maxZoom: 18, zoomControl: false })
      .setView(HOME, HOME_ZOOM);
    L.marker(HOME, {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: 'map-home', html: '<span>Quilmes</span>', iconSize: [0, 0], iconAnchor: [0, 0] })
    }).addTo(map);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    // Si el tile server principal no responde, se cambia solo al espejo liviano.
    var tiles = L.tileLayer(TILES, { maxZoom: 19, attribution: ATTR, crossOrigin: true }).addTo(map);
    var errors = 0, switched = false;
    tiles.on('tileerror', function () {
      if (switched || ++errors < 4) return;
      switched = true;
      map.removeLayer(tiles);
      L.tileLayer(FALLBACK, { maxZoom: 19, subdomains: 'abcd', attribution: ATTR_FB }).addTo(map);
    });
    layer = L.layerGroup().addTo(map);
    map.on('zoomend', function () {
      if (last.items.length) draw(last.items, last.bands);
    });
    return true;
  }

  function clear() {
    markers.clear();
    if (layer) layer.clearLayers();
  }

  function addMarker(L, l, lat, lng, count) {
    var cls = 'pin-wrap' + (sel === l.id ? ' is-sel' : '');
    var html = count > 1
      ? '<div class="pin cluster' + (sel === l.id ? ' is-sel' : '') + '">+' + count + '</div>'
      : pin(l, sel === l.id);
    var m = L.marker([lat, lng], {
      icon: L.divIcon({ className: cls, html: html, iconSize: [0, 0], iconAnchor: [0, 0] }),
      riseOnHover: true,
      keyboard: true,
      title: l.title,
      alt: l.title
    });
    m.on('click', function () { if (onPick) onPick(l.id); });
    m.addTo(layer);
    if (!markers.has(l.id)) markers.set(l.id, []);
    markers.get(l.id).push(m);
  }

  // Agrupado por celdas de pantalla: dos avisos que caen en el mismo recuadro
  // de pixeles se muestran como un pin "+N" en vez de superponerse.
  function draw(items, bands) {
    last = { items: items, bands: bands };
    var L = w.L;
    if (!L || !layer) return;
    clear();
    var z = map.getZoom();
    var cells = Object.create(null);

    items.forEach(function (l) {
      if (l.lat == null || l.lng == null) return;
      var p = map.project([l.lat, l.lng], z);
      var key = Math.round(p.x / 60) + ':' + Math.round(p.y / 30);
      var c = cells[key];
      if (!c) { cells[key] = { lat: l.lat, lng: l.lng, n: 1, l: l, sumLat: l.lat, sumLng: l.lng }; return; }
      c.n++; c.sumLat += l.lat; c.sumLng += l.lng;
      if ((l.total_ars || 0) < (c.l.total_ars || 0)) c.l = l;
    });

    Object.keys(cells).forEach(function (k) {
      var c = cells[k];
      addMarker(L, c.l, c.sumLat / c.n, c.sumLng / c.n, c.n);
    });
  }

  function select(id, pan) {
    sel = id;
    markers.forEach(function (list, key) {
      list.forEach(function (m) {
        var el = m.getElement();
        if (!el) return;
        el.classList.toggle('is-sel', key === id);
        var p = el.querySelector('.pin');
        if (p) p.classList.toggle('is-sel', key === id);
      });
    });
    if (pan && id && markers.has(id)) {
      var m = markers.get(id)[0];
      if (m && map) map.panTo(m.getLatLng(), { animate: true, duration: .4 });
    }
  }

  function hover(id, on) {
    var list = markers.get(id);
    if (!list) return;
    list.forEach(function (m) {
      var el = m.getElement();
      if (el) el.style.zIndex = on ? '800' : '';
    });
  }

  function fit(items) {
    if (!map || !w.L || !items.length) return;
    var pts = items.filter(function (l) { return l.lat != null; }).map(function (l) { return [l.lat, l.lng]; });
    if (!pts.length) return;
    map.fitBounds(pts, { padding: [28, 28], maxZoom: 14 });
  }

  function home() { if (map) map.setView(HOME, HOME_ZOOM); }

  function invalidate() { if (map) map.invalidateSize(); }

  w.APMap = { init: init, draw: draw, select: select, hover: hover, fit: fit, home: home, invalidate: invalidate };
})(window);
