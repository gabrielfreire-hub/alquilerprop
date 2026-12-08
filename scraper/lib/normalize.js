// Normalizacion de un aviso crudo al schema de listings.json.
import { clean, parseEntryCost, parseRooms, parseM2, parseDate } from './util.js';
import { normalizeLoc } from './geo.js';

const trim = (s, n) => {
  const t = clean(s);
  return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t;
};

export function normalize(raw, source, { rate = 1250, today } = {}) {
  if (!raw || !raw.url || !raw.rent) return null;
  const curr = raw.curr === 'USD' ? 'USD' : 'ARS';
  const rent = Math.round(raw.rent);
  const exp = raw.exp ? Math.round(raw.exp) : null;
  const total = rent + (exp || 0);
  const entry = parseEntryCost(raw.desc || '');
  const loc = normalizeLoc(raw.loc) || normalizeLoc(raw.title) || 'Zona Sur';
  const conv = curr === 'USD' ? rate : 1;

  const listing = {
    id: `${source.id}-${shortHash(raw.url)}`,
    src: source.id,
    url: String(raw.url).split('#')[0],
    title: trim(raw.title || 'Aviso de alquiler', 120),
    loc,
    addr: raw.addr ? trim(raw.addr, 90) : null,
    lat: raw.lat != null ? Number(raw.lat) : null,
    lng: raw.lng != null ? Number(raw.lng) : null,
    curr,
    rent,
    exp,
    total_month: total,
    entry_cost: entry.entry_cost,
    entry_notes: entry.entry_notes ? trim(entry.entry_notes, 150) : null,
    rooms: raw.rooms || parseRooms(raw.title) || null,
    m2: raw.m2 || parseM2(raw.title) || null,
    img: raw.img ? String(raw.img).replace(/^http:\/\//i, 'https://') : null,
    updated: parseDate(raw.updated, today),
    desc: raw.desc ? trim(raw.desc, 700) : null,
    total_ars: Math.round(total * conv),
    entry_ars: entry.entry_cost ? Math.round(entry.entry_cost * conv) : null
  };

  if (listing.entry_cost == null && listing.entry_notes) {
    // Sin monto pero con meses declarados: la UI muestra "Consultar" + la nota.
    listing.entry_partial = true;
  }
  return listing;
}

function shortHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).slice(0, 7);
}
