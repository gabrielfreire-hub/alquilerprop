// Extraccion generica de tarjetas: cada parser solo declara selectores candidatos.
import { clean, absUrl, firstPrice, parseRooms, parseM2, parseDate, detectCurrency, parseAmount } from './util.js';

function pick($n, selectors) {
  for (const sel of [].concat(selectors || [])) {
    const $el = $n.find(sel).first();
    if ($el.length) {
      const t = $el.attr('content') || $el.attr('src') || $el.text();
      if (t && clean(t)) return { el: $el, text: clean(t) };
    }
  }
  return { el: null, text: '' };
}

/**
 * cfg: { container, link, title, price, expensas, img, loc, addr, desc }
 * Todos los campos admiten string | string[].
 */
export function parseCards($, cfg, base) {
  const out = [];
  const seen = new Set();
  const nodes = $(cfg.container).toArray();
  for (const node of nodes) {
    const $n = $(node);
    const href = (cfg.link ? $n.find(cfg.link).first().attr('href') : null) || $n.find('a').first().attr('href');
    const url = absUrl(href, base);
    if (!url || href === '#' || seen.has(url.split('#')[0])) continue;
    seen.add(url.split('#')[0]);
    seen.add(url);

    // El hash de tracking hace que el mismo aviso llegue con URLs distintas.
    const canonical = url.split('#')[0];
    const title = pick($n, cfg.title).text || clean($n.find('h2, h3').first().text());
    if (!title) continue;

    const priceText = pick($n, cfg.price).text;
    const rent = firstPrice(priceText) || firstPrice($n.text());
    if (!rent) continue;

    const expText = pick($n, cfg.expensas).text || clean($n.text());
    // "Expensas: $ 95.000" o "+ $ 95.000 expensas" (MercadoLibre usa el segundo).
    const expM = expText.match(/(?:expensas?|exp\.|expenses)[^\d]{0,16}([\d.,]{3,})/i) ||
      expText.match(/([\d.,]{3,})\s*(?:de\s*)?(?:expensas?|expenses)\b/i);
    const exp = expM && parseAmount(expM[1]) !== rent ? parseAmount(expM[1]) : null;

    const imgEl = pick($n, cfg.img).el;
    const imgRaw = imgEl ? (imgEl.attr('src') || imgEl.attr('data-src') || imgEl.attr('data-lazy-src')) : null;
    // Varios portales entregan http:// y el sitio es https: mixed content bloquea la foto.
    const img = imgRaw ? String(imgRaw).replace(/^http:\/\//i, 'https://') : null;

    const locText = pick($n, cfg.loc).text || clean($n.find('[class*="location"], [class*="ubicacion"]').first().text());
    const addrText = pick($n, cfg.addr).text;
    const desc = pick($n, cfg.desc).text;

    out.push({
      url: canonical,
      title,
      img: absUrl(img, base),
      rent,
      curr: detectCurrency(priceText || $n.text()),
      exp,
      rooms: parseRooms(title) || parseRooms(clean($n.text())),
      m2: parseM2(clean($n.text())),
      loc: locText,
      addr: addrText,
      desc: desc || title,
      updated: parseDate(clean($n.find('time').first().text() || ''))
    });
  }
  return out;
}

/** Fallback universal: JSON-LD schema.org embebido en la pagina. */
export function fromJsonLd($, base) {
  const out = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    let data;
    try { data = JSON.parse($(el).contents().text()); } catch { return; }
    const queue = Array.isArray(data) ? data.slice() : [data];
    while (queue.length) {
      const o = queue.shift();
      if (!o || typeof o !== 'object') continue;
      if (Array.isArray(o['@graph'])) queue.push(...o['@graph']);
      if (Array.isArray(o.itemListElement)) queue.push(...o.itemListElement.map((x) => x.item || x));
      const type = [].concat(o['@type'] || []).join(',');
      if (/Residence|Apartment|House|Product|Offer|RealEstateListing/i.test(type)) {
        const offers = [].concat(o.offers || {})[0] || {};
        const price = offers.price || offers.lowPrice || o.price;
        const rent = price ? parseAmount(price) : null;
        const url = absUrl(o.url || offers.url, base);
        if (rent && url) {
          const addr = o.address || {};
          out.push({
            url,
            title: clean(o.name || o.description || 'Aviso'),
            img: absUrl([].concat(o.image || [])[0], base),
            rent,
            curr: detectCurrency(offers.priceCurrency || ''),
            exp: null,
            rooms: o.numberOfRooms || parseRooms(o.name),
            m2: o.floorSize ? parseAmount(o.floorSize.value || o.floorSize) : parseM2(o.name),
            loc: addr.addressLocality || '',
            addr: [addr.streetAddress].filter(Boolean).join(' '),
            desc: clean(o.description || ''),
            updated: parseDate(o.datePosted || '')
          });
        }
      }
    }
  });
  return out;
}
