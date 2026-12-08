// Centroides de la Zona Sur (fallback garantizado) + geocoding Nominatim opcional.
import { sleep, UA } from './util.js';

export const CENTROIDS = {
  'quilmes': [-34.7206, -58.2546],
  'quilmes centro': [-34.7206, -58.2546],
  'bernal': [-34.7080, -58.2820],
  'bernal oeste': [-34.7080, -58.2820],
  'wilde': [-34.7050, -58.3200],
  'avellaneda': [-34.6625, -58.3650],
  'lanus': [-34.7000, -58.3950],
  'lanús': [-34.7000, -58.3950],
  'lomas de zamora': [-34.7600, -58.4030],
  'banfield': [-34.7440, -58.3950],
  'adrogue': [-34.7950, -58.3900],
  'adrogué': [-34.7950, -58.3900],
  'burzaco': [-34.8250, -58.3900],
  'berazategui': [-34.7650, -58.2100],
  'florencio varela': [-34.8150, -58.2800],
  'ezpeleta': [-34.7500, -58.2900],
  'temperley': [-34.7700, -58.3950],
  'remedios de escalada': [-34.7350, -58.2000],
  'san francisco solano': [-34.7750, -58.2600],
  'don bosco': [-34.7000, -58.2950],
  'ranelagh': [-34.7900, -58.2000]
};

export const LOCALIDADES = Object.keys(CENTROIDS).filter((k) => k === k.toLowerCase() && !k.includes(' '))
  .concat(['Lomas de Zamora', 'Florencio Varela', 'Remedios de Escalada', 'San Francisco Solano', 'Don Bosco']);

const norm = (s) => String(s || '').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/\b(centro|oeste|este|norte|sur)\b/g, '')
  .trim();

export function centroid(loc) {
  const n = norm(loc);
  for (const key of Object.keys(CENTROIDS)) {
    if (n && (n === norm(key) || n.includes(norm(key)))) return CENTROIDS[key];
  }
  return [-34.745, -58.32]; // centro del corredor sur
}

export function normalizeLoc(loc) {
  const raw = String(loc || '').trim();
  if (!raw) return null;
  const n = norm(raw);
  const map = {
    'quilmes': 'Quilmes', 'bernal': 'Bernal', 'wilde': 'Wilde', 'avellaneda': 'Avellaneda',
    'lanus': 'Lanús', 'lomas de zamora': 'Lomas de Zamora', 'banfield': 'Banfield',
    'adrogue': 'Adrogué', 'burzaco': 'Burzaco', 'berazategui': 'Berazategui',
    'florencio varela': 'Florencio Varela', 'ezpeleta': 'Ezpeleta', 'temperley': 'Temperley',
    'remedios de escalada': 'Remedios de Escalada', 'san francisco solano': 'San Francisco Solano',
    'don bosco': 'Don Bosco', 'ranelagh': 'Ranelagh'
  };
  // Gana la coincidencia que aparece mas a la derecha: en "Av Los Quilmes 700,
  // Bernal Oeste" la localidad real es Bernal, no Quilmes.
  let best = null, bestAt = -1;
  for (const k of Object.keys(map)) {
    const at = n.lastIndexOf(k);
    if (at > bestAt) { bestAt = at; best = map[k]; }
  }
  return bestAt > -1 ? best : raw;
}

let lastCall = 0;

// "Aristóbulo del Valle 1164, Partido de Quilmes, 1877 Quilmes, Argentina" no lo
// resuelve Nominatim: sacamos codigo postal, "Partido de" y el pais.
function cleanAddr(address) {
  return String(address || '')
    .replace(/\b\d{4}\b/g, ' ')
    .replace(/\bpartido de\b/gi, ' ')
    .replace(/\b(bs\.?\s?as\.?|buenos aires|argentina)\b/gi, ' ')
    .replace(/\s*,\s*(?=,|$)/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,]+|[\s,]+$/g, '');
}

export async function geocode(address, loc) {
  const street = cleanAddr(address);
  const queries = [[street, loc, 'Buenos Aires', 'Argentina'].filter(Boolean).join(', ')];
  // Segundo intento a nivel calle (sin altura) para direcciones que Nominatim
  // no encuentra completas: "Alsina 178" -> "Alsina, Quilmes".
  const streetOnly = street.replace(/\s+\d+\b.*$/, '').trim();
  if (streetOnly && streetOnly !== street) {
    queries.push([streetOnly, loc, 'Buenos Aires', 'Argentina'].filter(Boolean).join(', '));
  }

  for (const q of queries) {
    const wait = Math.max(0, 1100 - (Date.now() - lastCall));
    if (wait) await sleep(wait);
    lastCall = Date.now();
    try {
      const url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=ar&q=' +
        encodeURIComponent(q);
      const res = await fetch(url, { headers: { 'user-agent': 'AlquilaProp/1.0 (indexador alquileres GBA)' } });
      if (!res.ok) continue;
      const data = await res.json();
      if (!Array.isArray(data) || !data.length) continue;
      return { lat: Number(data[0].lat), lng: Number(data[0].lon), geo_precision: 'geocoded' };
    } catch { /* siguiente intento */ }
  }
  return null;
}

export function withFallbackGeo(l) {
  if (l.lat != null && l.lng != null) return l;
  const [lat, lng] = centroid(l.loc);
  return { ...l, lat, lng, geo_precision: 'approx' };
}

export { UA };
