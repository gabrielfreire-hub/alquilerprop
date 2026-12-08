/* Estado global, filtros, sincronizacion mapa <-> lista y ficha detallada. */
(function (w) {
  'use strict';

  var SRC = w.AP_SOURCE || {};
  var ICON = w.AP_ICON || function () { return ''; };
  var nf = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
  var PAGE = 30;
  var obs = null;

  var st = {
    all: [], meta: {}, view: [], shown: 0, sel: null, bands: [0, 0],
    f: { locs: new Set(), rooms: new Set(), srcs: new Set(), min: null, max: null, sort: 'total' }
  };

  var el = {};
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(v, curr) {
    if (v == null || isNaN(v)) return '—';
    return (curr === 'USD' ? 'U$S ' : '$ ') + nf.format(Math.round(v));
  }
  function roomGroup(r) {
    if (!r) return null;
    var n = parseInt(r, 10);
    if (!n) return null;
    return n >= 4 ? '4' : String(n);
  }
  function median(arr) {
    if (!arr.length) return null;
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var m = a.length >> 1;
    return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2);
  }
  function arsOf(l) {
    if (l.total_ars != null) return l.total_ars;
    if (l.curr === 'USD') return null;
    return l.total_month != null ? l.total_month : l.rent;
  }

  /* ---------- Filtros ---------- */
  function buildChips() {
    var locs = {}, srcs = {}, rooms = {};
    st.all.forEach(function (l) {
      if (l.loc) locs[l.loc] = (locs[l.loc] || 0) + 1;
      if (l.src) srcs[l.src] = (srcs[l.src] || 0) + 1;
      var g = roomGroup(l.rooms);
      if (g) rooms[g] = (rooms[g] || 0) + 1;
    });

    el.locs.innerHTML = Object.keys(locs).sort(function (a, b) { return locs[b] - locs[a]; })
      .map(function (k) {
        return '<button class="chip" type="button" data-loc="' + esc(k) + '" aria-pressed="false">' +
          esc(k) + ' <b>' + locs[k] + '</b></button>';
      }).join('');

    el.rooms.innerHTML = [['1', '1 amb'], ['2', '2 amb'], ['3', '3 amb'], ['4', '4+ amb']]
      .map(function (p) {
        var n = rooms[p[0]] || 0;
        return '<button class="chip" type="button" data-room="' + p[0] + '" aria-pressed="false"' +
          (n ? '' : ' disabled') + '>' + p[1] + ' <b>' + n + '</b></button>';
      }).join('');

    el.srcs.innerHTML = Object.keys(srcs)
      .sort(function (a, b) { return srcs[b] - srcs[a]; })
      .map(function (id) {
        var s = SRC[id] || { name: id, cls: '' };
        return '<button class="chip" type="button" data-src="' + esc(id) + '" aria-pressed="false">' +
          ICON(id, s.cls) + esc(s.name) + ' <b>' + srcs[id] + '</b></button>';
      }).join('');
  }

  function toggleSet(set, key, btn) {
    if (set.has(key)) set.delete(key); else set.add(key);
    btn.setAttribute('aria-pressed', set.has(key) ? 'true' : 'false');
  }

  function bindFilters() {
    el.locs.addEventListener('click', function (e) {
      var b = e.target.closest('[data-loc]');
      if (b) { toggleSet(st.f.locs, b.dataset.loc, b); apply(); }
    });
    el.rooms.addEventListener('click', function (e) {
      var b = e.target.closest('[data-room]');
      if (b) { toggleSet(st.f.rooms, b.dataset.room, b); apply(); }
    });
    el.srcs.addEventListener('click', function (e) {
      var b = e.target.closest('[data-src]');
      if (b) { toggleSet(st.f.srcs, b.dataset.src, b); apply(); }
    });

    var onRange = function () {
      st.f.min = el.min.value ? +el.min.value : null;
      st.f.max = el.max.value ? +el.max.value : null;
      apply();
    };
    el.min.addEventListener('input', onRange);
    el.max.addEventListener('input', onRange);
    el.sort.addEventListener('change', function () { st.f.sort = el.sort.value; apply(); });
    el.reset.addEventListener('click', resetFilters);
    el.emptyReset.addEventListener('click', resetFilters);
  }

  function resetFilters() {
    st.f.locs.clear(); st.f.rooms.clear(); st.f.srcs.clear();
    st.f.min = null; st.f.max = null; st.f.sort = 'total';
    el.min.value = ''; el.max.value = ''; el.sort.value = 'total';
    [el.locs, el.rooms, el.srcs].forEach(function (c) {
      Array.prototype.forEach.call(c.querySelectorAll('.chip'), function (b) {
        b.setAttribute('aria-pressed', 'false');
      });
    });
    apply();
  }

  /* ---------- Datos ---------- */
  function matches(l) {
    var f = st.f;
    if (f.locs.size && !f.locs.has(l.loc)) return false;
    if (f.rooms.size) {
      var g = roomGroup(l.rooms);
      if (!g || !f.rooms.has(g)) return false;
    }
    if (f.srcs.size && !f.srcs.has(l.src)) return false;
    if (f.min != null || f.max != null) {
      var v = arsOf(l);
      if (v == null) return false;
      if (f.min != null && v < f.min) return false;
      if (f.max != null && v > f.max) return false;
    }
    return true;
  }

  function sortView() {
    var s = st.f.sort;
    var big = 1e15;
    st.view.sort(function (a, b) {
      if (s === 'recent') {
        var d = String(b.updated || '').localeCompare(String(a.updated || ''));
        if (d) return d;
      }
      if (s === 'entry') {
        var ae = a.entry_ars != null ? a.entry_ars : big;
        var be = b.entry_ars != null ? b.entry_ars : big;
        if (ae !== be) return ae - be;
      }
      return (arsOf(a) == null ? big : arsOf(a)) - (arsOf(b) == null ? big : arsOf(b));
    });
  }

  /* ---------- Render ---------- */
  function cardHTML(l) {
    var s = SRC[l.src] || { name: l.src, cls: '' };
    var sub = [l.loc, l.rooms ? l.rooms + ' amb' : null, l.m2 ? l.m2 + ' m²' : null]
      .filter(Boolean).join(' · ');
    var img = l.img
      ? '<img src="' + esc(l.img) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">'
      : '';
    var entry = l.entry_cost == null
      ? '<span class="na">Consultar</span>'
      : '<b>' + money(l.entry_cost, l.curr) + '</b>';
    return '<article class="card' + (st.sel === l.id ? ' is-sel' : '') + '" data-id="' + esc(l.id) +
      '" tabindex="0" role="button" aria-label="' + esc(l.title + ' — ' + (l.loc || '')) + '">' +
      '<div class="card-media">' + img + '</div>' +
      '<div class="card-body">' +
      '<div class="card-top"><h3 class="card-title">' + esc(l.title) + '</h3>' +
      '<span class="card-src" title="' + esc(s.name) + '">' + ICON(l.src, s.cls) + '</span></div>' +
      '<p class="card-sub">' + esc(sub) + '</p>' +
      '<p class="card-price"><b>' + money(l.total_month, l.curr) + '</b> /mes' +
      (l.curr === 'USD' ? ' <span class="badge-usd">USD</span> ' : ' ') +
      (l.exp == null ? '<span class="tag">s/ expensas</span>' : '') + '</p>' +
      '<p class="card-entry">Para entrar: ' + entry + '</p>' +
      '</div></article>';
  }

  function renderList() {
    el.cards.innerHTML = st.view.slice(0, st.shown).map(cardHTML).join('');
    el.sentinel.hidden = st.shown >= st.view.length;
  }

  function loadMore() {
    if (st.shown >= st.view.length) { el.sentinel.hidden = true; return; }
    var from = st.shown;
    st.shown = Math.min(st.shown + PAGE, st.view.length);
    el.cards.insertAdjacentHTML('beforeend', st.view.slice(from, st.shown).map(cardHTML).join(''));
    el.sentinel.hidden = st.shown >= st.view.length;
  }

  function renderKpis() {
    var totals = st.view.map(function (l) { return l.total_ars != null ? l.total_ars : (l.curr === 'ARS' ? l.total_month : null); })
      .filter(function (v) { return v != null; });
    var entries = st.view.map(function (l) { return l.entry_ars; }).filter(function (v) { return v != null; });
    el.kCount.textContent = st.view.length;
    el.kMed.textContent = totals.length ? '$ ' + nf.format(median(totals)) : '—';
    el.kEntry.textContent = entries.length ? '$ ' + nf.format(median(entries)) : '—';
  }

  function apply() {
    st.view = st.all.filter(matches);
    sortView();
    st.shown = Math.min(PAGE, st.view.length);
    renderList();
    renderKpis();
    w.APMap.draw(st.view, st.bands);

    var total = st.all.length;
    el.count.textContent = st.view.length === total
      ? total + ' avisos · ' + countLoc(st.view) + ' localidades'
      : st.view.length + ' de ' + total + ' avisos';
    el.empty.hidden = st.view.length > 0;
  }

  function countLoc(items) {
    var m = {};
    items.forEach(function (l) { if (l.loc) m[l.loc] = 1; });
    return Object.keys(m).length;
  }

  /* ---------- Selección y ficha ---------- */
  function ensureShown(id) {
    var idx = st.view.findIndex(function (l) { return l.id === id; });
    if (idx >= 0 && idx >= st.shown) {
      st.shown = Math.min(st.view.length, idx + 1);
      renderList();
    }
  }

  function setSel(id) {
    st.sel = id;
    Array.prototype.forEach.call(el.cards.querySelectorAll('.card'), function (c) {
      c.classList.toggle('is-sel', c.dataset.id === id);
    });
    w.APMap.select(id);
  }

  function scrollCard(id) {
    var c = el.cards.querySelector('.card[data-id="' + CSS.escape(id) + '"]');
    if (c) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function pick(id, fromMap) {
    var l = st.all.filter(function (x) { return x.id === id; })[0];
    if (!l) return;
    if (fromMap) { ensureShown(id); setSel(id); scrollCard(id); }
    else setSel(id);
    openDrawer(l);
  }

  function row(label, value, cls) {
    return '<div class="row' + (cls ? ' ' + cls : '') + '"><span>' + esc(label) + '</span><b>' + value + '</b></div>';
  }

  function openDrawer(l) {
    var s = SRC[l.src] || { name: l.src, cls: '', site: '' };
    var total = l.total_month;
    var usdNote = '';
    if (l.curr === 'USD' && l.total_ars && st.meta.usd_rate) {
      usdNote = '<p class="drawer-note-usd">Equivale a <b>$ ' + nf.format(Math.round(l.total_ars)) +
        '</b> al tipo de cambio de referencia (1 USD = $ ' + nf.format(st.meta.usd_rate) + '). Verificá el valor con la inmobiliaria.</p>';
    }
    var specs = [l.rooms ? l.rooms + ' ambientes' : null, l.m2 ? l.m2 + ' m²' : null,
      l.m2 && l.rooms ? (Math.round(100 * l.m2 / l.rooms) / 100) + ' m²/amb' : null]
      .filter(Boolean).map(function (t) { return '<span class="spec">' + esc(t) + '</span>'; }).join('');

    el.drawerBody.innerHTML =
      (l.img ? '<img class="drawer-hero" src="' + esc(l.img) + '" alt="Foto de ' + esc(l.title) +
        '" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : '') +
      '<div class="drawer-body">' +
      '<p class="drawer-eyebrow">' + ICON(l.src, s.cls) + '<b>' + esc(s.name) + '</b>' +
      '<span class="dot-sep">·</span>' + esc(l.curr || 'ARS') +
      '<span class="dot-sep">·</span>act. ' + esc(l.updated || '—') +
      (l.geo_precision === 'approx' ? '<span class="dot-sep">·</span><span class="approx">ubicación aprox.</span>' : '') +
      '</p>' +
      '<h2 class="drawer-title" id="drawer-title">' + esc(l.title) + '</h2>' +
      '<p class="drawer-loc">' + esc([l.addr, l.loc].filter(Boolean).join(', ')) + '</p>' +
      '<p class="drawer-price"><b>' + money(total, l.curr) + '</b> por mes' +
      (l.curr === 'USD' ? ' <span class="badge-usd">USD</span>' : '') +
      (l.exp == null ? ' <span class="tag">s/ expensas</span>' : '') + '</p>' +
      (specs ? '<div class="specs">' + specs + '</div>' : '') +
      '<div class="costs">' +
      row('Alquiler', l.curr === 'USD' ? money(l.rent, 'USD') : money(l.rent, l.curr)) +
      row('Expensas', l.exp == null ? 's/ expensas' : money(l.exp, l.curr)) +
      row('Alquiler + expensas', money(total, l.curr), 'total') +
      row('Costo de entrada', l.entry_cost == null ? 'Consultar' : money(l.entry_cost, l.curr), 'entry' + (l.entry_cost == null ? ' na-row' : '')) +
      '</div>' +
      usdNote +
      (l.entry_notes ? '<p class="drawer-notes"><b>Para entrar:</b> ' + esc(l.entry_notes) + '</p>' : '') +
      (l.desc && l.desc !== l.title ? '<p class="drawer-desc">' + esc(l.desc) + '</p>' : '') +
      '</div>';

    el.drawerFoot.innerHTML = '<a class="cta" href="' + esc(l.url) + '" target="_blank" rel="noopener nofollow">' +
      ICON(l.src, s.cls) + 'Ver ficha en ' + esc(s.name) +
      '<span class="cta-ext" aria-hidden="true">↗</span></a>';

    el.drawer.setAttribute('aria-hidden', 'false');
    el.scrim.hidden = false;
    document.body.classList.add('drawer-open');
    el.drawerScroll.scrollTop = 0;
    el.drawerClose.focus({ preventScroll: true });
  }

  function closeDrawer() {
    if (el.drawer.getAttribute('aria-hidden') === 'true') return;
    el.drawer.setAttribute('aria-hidden', 'true');
    el.scrim.hidden = true;
    document.body.classList.remove('drawer-open');
    setSel(null);
  }

  /* ---------- Eventos ---------- */
  function bindList() {
    el.cards.addEventListener('click', function (e) {
      var c = e.target.closest('.card');
      if (c) pick(c.dataset.id, false);
    });
    el.cards.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var c = e.target.closest('.card');
      if (!c) return;
      e.preventDefault();
      pick(c.dataset.id, false);
    });
    el.cards.addEventListener('mouseover', function (e) {
      var c = e.target.closest('.card');
      if (c) w.APMap.hover(c.dataset.id, true);
    });
    el.cards.addEventListener('mouseout', function (e) {
      var c = e.target.closest('.card');
      if (c) w.APMap.hover(c.dataset.id, false);
    });

    if ('IntersectionObserver' in w) {
      obs = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) loadMore();
      }, { root: el.listScroll, rootMargin: '320px' });
      obs.observe(el.sentinel);
    } else {
      el.sentinel.hidden = false;
      el.listScroll.addEventListener('scroll', function () {
        if (el.listScroll.scrollTop + el.listScroll.clientHeight > el.cards.offsetHeight - 400) loadMore();
      });
    }
  }

  function bindDrawer() {
    el.drawerClose.addEventListener('click', closeDrawer);
    el.scrim.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeDrawer();
    });
    el.drawer.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = el.drawer.querySelectorAll('a[href], button');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  function bindView() {
    var btns = document.querySelectorAll('.viewswitch button');
    Array.prototype.forEach.call(btns, function (b) {
      b.addEventListener('click', function () {
        document.body.dataset.view = b.dataset.view;
        Array.prototype.forEach.call(btns, function (x) {
          x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
        });
        if (b.dataset.view === 'map') w.APMap.invalidate();
      });
    });
    if (w.matchMedia('(max-width: 900px)').matches) document.body.dataset.view = 'list';

    var t = null;
    w.addEventListener('resize', function () {
      clearTimeout(t);
      t = setTimeout(function () { w.APMap.invalidate(); }, 180);
    });
  }

  /* ---------- Boot ---------- */
  function bounds() {
    var vals = st.all.map(function (l) { return l.total_ars != null ? l.total_ars : (l.curr !== 'USD' ? l.total_month : null); })
      .filter(function (v) { return v != null && v > 0; })
      .sort(function (a, b) { return a - b; });
    if (!vals.length) return [0, 0];
    st.bands = [vals[Math.floor(vals.length / 3)], vals[Math.floor(2 * vals.length / 3)]];
    return st.bands;
  }

  function fail(err) {
    el.count.textContent = 'sin datos';
    el.cards.innerHTML = '<div class="loaderr"><b>No se pudo cargar data/listings.json</b>' +
      'El frontend es estático y lee ese archivo por HTTP. Abrí el proyecto con un servidor local ' +
      '(<code>npm run serve</code> → <code>http://localhost:4173</code>) y recargá. ' +
      'Detalle: <code>' + esc(err && err.message ? err.message : err) + '</code></div>';
  }

  function start(data) {
    var list = Array.isArray(data) ? data : (data.listings || []);
    st.meta = (data && data.meta) || {};
    st.all = list.map(function (l) {
      var total = l.total_month != null ? l.total_month : (l.rent != null ? l.rent + (l.exp || 0) : null);
      return Object.assign({}, l, { total_month: total, curr: l.curr || 'ARS' });
    });

    el.count.textContent = st.all.length + ' avisos';
    if (st.meta.demo) $('demo-note').hidden = false;
    if (st.meta.generated) {
      el.updated.textContent = 'Act. ' + st.meta.generated + (st.meta.usd_rate ? ' · USD ' + nf.format(st.meta.usd_rate) : '');
    }
    buildChips();
    bounds();
    bindList();
    bindDrawer();
    bindView();

    var hasMap = w.APMap.init(pick);
    apply();
    if (hasMap) w.APMap.home();
    $('map-legend').hidden = !hasMap;
    if (hasMap && st.bands[1]) {
      $('leg-1').textContent = '$ ' + nf.format(st.bands[0]);
      $('leg-2').textContent = '$ ' + nf.format(st.bands[1]);
    }
  }

  function boot() {
    el.min = $('f-min'); el.max = $('f-max'); el.sort = $('f-sort');
    el.reset = $('btn-reset'); el.emptyReset = $('empty-reset');
    el.locs = $('chips-loc'); el.rooms = $('chips-rooms'); el.srcs = $('chips-src');
    el.cards = $('cards'); el.sentinel = $('sentinel'); el.empty = $('empty');
    el.count = $('list-count'); el.listScroll = $('list-scroll');
    el.kCount = $('kpi-count'); el.kMed = $('kpi-med'); el.kEntry = $('kpi-entry');
    el.updated = $('kpi-updated');
    el.drawer = $('drawer'); el.drawerBody = $('drawer-body'); el.drawerFoot = $('drawer-foot');
    el.drawerClose = $('drawer-close'); el.drawerScroll = $('drawer-body'); el.scrim = $('scrim');
    bindFilters();

    fetch('data/listings.json', { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(start)
      .catch(fail);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
