// Deduplicacion: mismo inmueble publicado en varios portales.
import { createHash } from 'node:crypto';

const digits = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function fingerprint(l) {
  const street = digits(l.addr).replace(/\d+$/, '').replace(/[^a-z]/g, '').slice(0, 18);
  const price = l.curr === 'USD' ? 'usd' + Math.round((l.rent || 0) / 25) * 25 : Math.round((l.total_month || l.rent || 0) / 25000) * 25;
  const m2 = l.m2 ? Math.round(l.m2 / 5) * 5 : 'na';
  const key = [digits(l.loc), m2, price, street].join('|');
  return createHash('sha1').update(key).digest('hex').slice(0, 10);
}

/**
 * Marca grupos. No borra avisos: sinaliza `dup_group` y deja el mejor
 * (con imagen y costo de entrada) como `dup_primary`, para que la UI pueda
 * avisar "tambien en otro portal" sin perder ofertas.
 */
export function markDuplicates(list) {
  const groups = new Map();
  for (const l of list) {
    const h = fingerprint(l);
    l.dup_group = h;
    if (!groups.has(h)) groups.set(h, []);
    groups.get(h).push(l);
  }
  let dupCount = 0;
  for (const [, items] of groups) {
    if (items.length < 2) continue;
    dupCount += items.length - 1;
    items.sort((a, b) => score(b) - score(a));
    items.forEach((l, i) => {
      l.dup_count = items.length;
      l.dup_primary = i === 0;
      if (i > 0) l.dup_of = items[0].id;
    });
  }
  return { list, dupCount, groups: groups.size };
}

function score(l) {
  let s = 0;
  if (l.img) s += 2;
  if (l.entry_cost != null) s += 2;
  if (l.exp != null) s += 1;
  if (l.m2) s += 1;
  return s;
}
