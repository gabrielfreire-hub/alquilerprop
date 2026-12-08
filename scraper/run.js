#!/usr/bin/env node
/**
 * Pipeline de extraccion -> normalizacion -> dedupe -> geocoding -> data/listings.json
 *
 *   node scraper/run.js                 # scraping real de los 9 portales
 *   node scraper/run.js --demo          # dataset de demostracion (offline)
 *   node scraper/run.js --pages=3       # 3 paginas por portal
 *   node scraper/run.js --only=zonaprop,ml
 *   node scraper/run.js --geo           # Nominatim para avisos sin lat/lng
 *
 * Nota: los selectores de cada portal viven en scraper/parsers/*.js y se
 * mantienen por separado; si un portal cambia el HTML, ese parser deja de
 * devolver avisos y el resto del pipeline sigue funcionando.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PARSERS } from './parsers/index.js';
import { fetchText, load, today, sleep, clean } from './lib/util.js';
import { normalize } from './lib/normalize.js';
import { withFallbackGeo, geocode, normalizeLoc } from './lib/geo.js';
import { markDuplicates } from './lib/dedupe.js';
import { demoListings } from './lib/demo.js';
import { parseCards, fromJsonLd } from './lib/extract.js';
import { renderHtml, closeBrowser } from './lib/browser.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(ROOT, 'data', 'listings.json');

const REGION = new Set(['Quilmes', 'Bernal', 'Wilde', 'Avellaneda', 'Lanús', 'Lomas de Zamora', 'Banfield',
  'Adrogué', 'Burzaco', 'Berazategui', 'Florencio Varela', 'Ezpeleta', 'Temperley',
  'Remedios de Escalada', 'San Francisco Solano', 'Don Bosco', 'Ranelagh']);

function args() {
  const a = process.argv.slice(2);
  const has = (f) => a.some((x) => x === f || x.startsWith(f + '='));
  const val = (f, d) => {
    const hit = a.find((x) => x.startsWith(f + '='));
    return hit ? hit.split('=').slice(1).join('=') : d;
  };
  return {
    demo: has('--demo'),
    geo: has('--geo'),
    pages: Math.max(1, Number(val('--pages', 1)) || 1),
    only: (val('--only', '') || '').split(',').map((s) => s.trim()).filter(Boolean),
    rate: Number(val('--rate', process.env.USD_RATE || 1250)) || 1250,
    out: val('--out', OUT),
    retry: Math.max(0, Number(val('--retry', 0)) || 0),      // segundos entre reintentos
    attempts: Math.max(1, Number(val('--attempts', 1)) || 1), // intentos por pagina
    min: Math.max(0, Number(val('--min', 0)) || 0),          // no sobrescribir si hay menos avisos
    geoOnly: has('--geo-only')                               // solo re-geocodifica el JSON existente
  };
}

// MercadoLibre (y otros) devuelven una pagina de captcha con HTTP 200.
function isBlocked($, html) {
  const title = ($('title').text() || '').toLowerCase();
  return /seguridad|security check|access denied|just a moment|un momento|verificaci/.test(title) ||
    /abuse-captcha|browser-assessment\/s\/assessment|cf-browser-verification/.test(html);
}

async function fetchPage(p, url, cfg) {
  let lastErr;
  for (let attempt = 1; attempt <= cfg.attempts; attempt++) {
    try {
      const html = p.render
        ? await renderHtml(url, { waitFor: p.waitFor, timeout: 60000 })
        : await fetchText(url, { timeout: 12000, retries: 0 });
      const $ = load(html);
      if (isBlocked($, html)) throw new Error('bloqueo anti-bot (captcha)');
      return $;
    } catch (err) {
      lastErr = err;
      if (attempt < cfg.attempts) {
        log(`  … ${err.message} · reintento ${attempt}/${cfg.attempts - 1} en ${cfg.retry}s`);
        await sleep(cfg.retry * 1000);
      }
    }
  }
  throw lastErr;
}

const log = (...m) => console.log(...m);

function inRegion(loc) {
  return loc && REGION.has(loc);
}

function polish(l) {
  if (l.lat != null) l.lat = Math.round(l.lat * 1e5) / 1e5;
  if (l.lng != null) l.lng = Math.round(l.lng * 1e5) / 1e5;
  return l;
}

async function scrape(cfg) {
  const parsers = PARSERS.filter((p) => !cfg.only.length || cfg.only.includes(p.id));
  const all = [];
  const report = [];

  for (const p of parsers) {
    let found = 0;
    for (let page = 1; page <= cfg.pages; page++) {
      const url = p.url(page);
      try {
        const $ = await fetchPage(p, url, cfg);
        const raw = p.parse ? p.parse($, url) : [...parseCards($, p.cfg, url), ...fromJsonLd($, url)];
        for (const r of raw) {
          const l = normalize(r, p, { rate: cfg.rate, today: today() });
          if (!l) continue;
          if (!p.allowOutside && !inRegion(l.loc)) continue;
          all.push(polish(l));
          found++;
        }
      } catch (err) {
        log(`  ! ${p.id} p${page}: ${err.message}`);
      }
      await sleep(700 + Math.random() * 500);
    }
    report.push({ id: p.id, name: p.name, found });
    log(`  ${p.name.padEnd(18)} ${found} avisos`);
  }
  return { all, report };
}

function demo(cfg) {
  const report = [];
  const all = demoListings(54).map((l) => polish(l));
  for (const l of all) {
    l.total_ars = l.curr === 'USD' ? Math.round(l.total_month * cfg.rate) : l.total_month;
    l.entry_ars = l.entry_cost ? Math.round(l.entry_cost * (l.curr === 'USD' ? cfg.rate : 1)) : null;
    l.entry_notes = l.entry_notes ? clean(l.entry_notes) : null;
  }
  const bySrc = {};
  all.forEach((l) => { bySrc[l.src] = (bySrc[l.src] || 0) + 1; });
  for (const p of PARSERS) report.push({ id: p.id, name: p.name, found: bySrc[p.id] || 0 });
  return { all, report };
}

// Re-geocodifica data/listings.json sin volver a bajar los portales.
async function geoOnly(cfg) {
  const raw = JSON.parse(await fs.readFile(cfg.out, 'utf8'));
  const list = raw.listings || raw;
  const geo = await geocodeMissing(list, { geo: true });
  const approx = list.filter((l) => l.geo_precision === 'approx').length;
  const payload = raw.meta
    ? { ...raw, meta: { ...raw.meta, approx_geo: approx } }
    : { listings: list };
  const json = JSON.stringify(payload);
  await fs.writeFile(cfg.out, json, 'utf8');
  log(`Geo: ${list.length - approx} exactas / ${approx} aproximadas (${geo.geocoded} nuevas)`);
  log(`${cfg.out} — ${(Buffer.byteLength(json) / 1024).toFixed(1)} kB\n`);
}

async function geocodeMissing(list, cfg) {
  if (!cfg.geo) return { list, geocoded: 0 };
  let geocoded = 0;
  for (const l of list) {
    if (l.geo_precision === 'geocoded' && l.lat != null) continue;
    const hit = await geocode(l.addr, l.loc);
    if (hit) { l.lat = hit.lat; l.lng = hit.lng; l.geo_precision = 'geocoded'; geocoded++; }
  }
  return { list, geocoded };
}

async function main() {
  const cfg = args();
  log(`\nAlquilaProp · pipeline ${cfg.demo ? 'DEMO' : 'real'} · ${cfg.pages} pag/portal · USD ${cfg.rate}\n`);

  if (cfg.geoOnly) return geoOnly(cfg);

  const { all, report } = cfg.demo ? demo(cfg) : await scrape(cfg);
  if (!all.length) {
    log('\nNingun portal devolvio avisos. Causas habituales: WAF/anti-bot, cambio de HTML o selectores.');
    log('No se sobrescribio data/listings.json. Probar: node scraper/run.js --demo\n');
    process.exitCode = 1;
    return;
  }

  // Geo garantizado: centroide del barrio cuando no hay coordenadas.
  let list = all.map((l) => withFallbackGeo(l));
  const geo = await geocodeMissing(list, cfg);
  list = geo.list;
  const approx = list.filter((l) => l.geo_precision === 'approx').length;

  if (cfg.min && list.length < cfg.min) {
    log(`\nSolo ${list.length} avisos (minimo ${cfg.min}): no se sobrescribio ${cfg.out}`);
    log('Suele pasar cuando un portal bloquea a mitad de la corrida. Reintentar mas tarde.\n');
    process.exitCode = 1;
    return;
  }

  const dedupe = markDuplicates(list);
  list.sort((a, b) => (b.updated || '').localeCompare(a.updated || '') || a.total_ars - b.total_ars);

  const sources = report
    .map((r) => ({ id: r.id, count: list.filter((l) => l.src === r.id).length }))
    .filter((r) => r.count > 0);

  const payload = {
    meta: {
      generated: today(),
      demo: cfg.demo,
      usd_rate: cfg.rate,
      count: list.length,
      approx_geo: approx,
      dupes: dedupe.dupCount,
      sources
    },
    listings: list.map(strip)
  };

  await closeBrowser();
  await fs.mkdir(path.dirname(cfg.out), { recursive: true });
  const json = JSON.stringify(payload);
  await fs.writeFile(cfg.out, json, 'utf8');

  const kb = (Buffer.byteLength(json) / 1024).toFixed(1);
  log(`\nOK · ${list.length} avisos · ${sources.length} portales · ${dedupe.dupCount} duplicados marcados`);
  log(`Geo: ${list.length - approx} exactas / ${approx} aproximadas${cfg.geo ? ` (${geo.geocoded} via Nominatim)` : ''}`);
  for (const s of sources) log(`  ${String(s.count).padStart(4)}  ${s.id}`);
  log(`\n${cfg.out} — ${kb} kB\n`);
}

// Recorta claves vacias para no inflar el JSON.
function strip(l) {
  const out = {};
  for (const k of Object.keys(l)) {
    const v = l[k];
    if (v === null || v === undefined || v === '') continue;
    out[k] = v;
  }
  return out;
}

main()
  .catch((err) => {
    console.error('Fallo el pipeline:', err);
    process.exitCode = 1;
  })
  .finally(() => closeBrowser());
