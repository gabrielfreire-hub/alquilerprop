// Utilidades compartidas de extraccion y normalizacion.
import * as cheerio from 'cheerio';

export const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function fetchText(url, { timeout = 12000, retries = 1 } = {}) {
  let lastErr;
  for (let i = 0; i <= retries; i++) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), timeout);
    try {
      const res = await fetch(url, {
        signal: ac.signal,
        headers: {
          'user-agent': UA,
          'accept-language': 'es-AR,es;q=0.9,en;q=0.7',
          accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
        }
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (i < retries) await sleep(1200 * (i + 1));
    } finally {
      clearTimeout(t);
    }
  }
  throw lastErr;
}

export function load(html) {
  return cheerio.load(html);
}

export function clean(s) {
  return String(s || '')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/[\u00a0\t\r\n]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function absUrl(href, base) {
  if (!href) return null;
  try { return new URL(href, base).toString(); } catch { return null; }
}

// "U$S" (ZonaProp) y "US$" (MercadoLibre) conviven; los dos son dolares.
const CURRENCY_USD = /(?:u\$s|us\$|usd|d[oó]lares?|dolares)/i;

export function detectCurrency(text, fallback = 'ARS') {
  if (!text) return fallback;
  return CURRENCY_USD.test(text) ? 'USD' : fallback;
}

/** "USD 600", "u$s 1.200", "$ 450.000", "450000", "1.650.000,50" -> number */
export function parseAmount(text) {
  if (text == null) return null;
  let s = String(text).replace(/[^\d.,]/g, '');
  if (!s) return null;
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  if (lastDot > -1 && lastComma > -1) {
    // el ultimo separador es decimal
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (lastComma > -1) {
    const dec = s.length - lastComma - 1;
    s = dec === 3 ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (lastDot > -1) {
    const dec = s.length - lastDot - 1;
    if (dec === 3 && s.length > 4) s = s.replace(/\./g, '');
    else if (dec === 1 || dec === 2) { /* decimal real */ }
    else s = s.replace(/\./g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

/** Primer importe con simbolo o miles, ignorando numeros sueltos de m2/amb. */
export function firstPrice(text) {
  if (!text) return null;
  const withSym = String(text).match(/((?:u\$s|usd|ars|\$)\s*[\d.,]{4,})/i);
  if (withSym) return parseAmount(withSym[1]);
  const plain = String(text).match(/\b\d{2,3}(?:\.\d{3})+\b/g);
  if (plain) return parseAmount(plain[0]);
  return null;
}

export function parseRooms(text) {
  const t = String(text || '');
  if (/monoambiente|mono ?amb/i.test(t)) return 1;
  // "3 ambientes", "3 amb." y "3 ambs." son las tres formas que usan los portales.
  const m = t.match(/(\d{1,2})\s*amb(?:s|ientes?)?\b/i);
  if (m) return Number(m[1]);
  const d = t.match(/(\d)\s*(?:dorm|dormitorios?)\b/i);
  if (d) return Number(d[1]) + 1;
  return null;
}

export function parseM2(text) {
  const t = String(text || '');
  // "45 m² cubie." (Argenprop) y "60 m2 cubiertos" (ZonaProp).
  const cub = t.match(/(\d{2,4})\s*m(?:2|²|ts)?\s*(?:cubiert|cubie|totales|total)/i);
  if (cub) return Number(cub[1]);
  // El ² no es caracter de palabra: \b despues de "m²" nunca cierra.
  const any = t.match(/(\d{2,4})\s*m(?:2|²|ts)?(?![a-z0-9])/i);
  if (any) return Number(any[1]);
  return null;
}

export function parseDate(text, fallback = today()) {
  const t = String(text || '');
  if (!t) return fallback;
  const iso = t.match(/(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  const dmy = t.match(/(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})/);
  if (dmy) {
    const y = dmy[3].length === 2 ? '20' + dmy[3] : dmy[3];
    return `${y}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  const ago = t.match(/hace\s+(\d+)\s*(d[ií]a|hora|semana|mes)/i);
  if (ago) {
    const n = Number(ago[1]);
    const unit = ago[2].toLowerCase();
    const days = unit.startsWith('hora') ? 0 : unit.startsWith('semana') ? n * 7 : unit.startsWith('mes') ? n * 30 : n;
    const d = new Date(Date.now() - days * 864e5);
    return d.toISOString().slice(0, 10);
  }
  if (/hoy|ayer/i.test(t)) {
    const d = new Date(Date.now() - (/ayer/i.test(t) ? 1 : 0) * 864e5);
    return d.toISOString().slice(0, 10);
  }
  return fallback;
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}

const MONEY = '(?:u\\$s|usd|ars|\\$)\\s*([\\d.,]{4,})';
const ENTRY_RULES = [
  { key: 'total', re: new RegExp('total[^.]{0,40}?(?:ingresar|ingreso|entrar)[^.]{0,60}?' + MONEY, 'i') },
  { key: 'deposito', re: new RegExp('dep[oó]sito[^.]{0,50}?' + MONEY, 'i') },
  { key: 'adelanto', re: new RegExp('(?:adelanto|anticipo)[^.]{0,50}?' + MONEY, 'i') },
  { key: 'honorarios', re: new RegExp('honorarios[^.]{0,50}?' + MONEY, 'i') },
  { key: 'sellado', re: new RegExp('sellado[^.]{0,50}?' + MONEY, 'i') }
];

/**
 * Extrae costo de entrada desde la descripcion.
 * Si el aviso declara "total para ingresar", manda ese valor.
 * Si no, suma deposito/adelanto/honorarios/sellado detectados.
 */
export function parseEntryCost(desc) {
  if (!desc) return { entry_cost: null, entry_notes: null };
  const matches = [];
  for (const rule of ENTRY_RULES) {
    const m = desc.match(rule.re);
    if (m) matches.push({ key: rule.key, value: parseAmount(m[1]), raw: clean(m[0]).slice(0, 90) });
  }
  if (!matches.length) {
    const months = desc.match(/(\d)\s*(?:mes|meses)\s*(?:de\s*)?(?:adelanto|dep[oó]sito|garant[ií]a)/gi);
    if (months) {
      return { entry_cost: null, entry_notes: months.map((x) => clean(x)).join(' + ').slice(0, 110) };
    }
    return { entry_cost: null, entry_notes: null };
  }
  const total = matches.find((m) => m.key === 'total' && m.value);
  const notes = matches.map((m) => m.raw.replace(/\s+/g, ' ')).slice(0, 3).join(' · ');
  if (total) return { entry_cost: total.value, entry_notes: notes };
  const sum = matches.reduce((acc, m) => acc + (m.value || 0), 0);
  return { entry_cost: sum || null, entry_notes: notes };
}

export function slugId(src, url, title) {
  let h = 5381;
  const seed = String(url || title);
  for (let i = 0; i < seed.length; i++) h = ((h << 5) + h + seed.charCodeAt(i)) | 0;
  return src + '-' + Math.abs(h).toString(36);
}
