import { clean, absUrl, parseAmount, firstPrice, detectCurrency, parseRooms, parseM2, parseDate } from '../lib/util.js';

function parse($, base) {
  const out = [];
  $('[data-qa="posting PROPERTY"]').each((_, node) => {
    const $n = $(node);
    const href = $n.attr('data-to-posting') ||
      $n.find('a[href*=".html"]').first().attr('href') ||
      $n.find('a').first().attr('href');
    const url = absUrl(String(href || '').split('?')[0], base);
    if (!url) return;

    const priceText = clean($n.find('[data-qa="POSTING_CARD_PRICE"]').first().text()) ||
      clean($n.find('[class*="price"]').first().text());
    const rent = firstPrice(priceText);
    if (!rent) return;

    // ZonaProp muestra "$ 145.000 Expensas": importe antes de la palabra.
    const expText = clean($n.find('[data-qa="expensas"]').first().text());
    const expM = expText.match(/([\d.,]{3,})/);
    const exp = expM ? parseAmount(expM[1]) : null;

    const feats = clean($n.find('[data-qa="POSTING_CARD_FEATURES"]').first().text());
    const desc = clean($n.find('[data-qa="POSTING_CARD_DESCRIPTION"]').first().text());
    const addr = clean($n.find('[class*="location-address"]').first().text());
    const loc = clean($n.find('[data-qa="POSTING_CARD_LOCATION"]').first().text());
    // En ZonaProp el h2 es el precio: el titulo sale de la primera frase de la descripcion.
    const title = desc ? desc.split(/(?<=\.)\s/)[0].slice(0, 110) : 'Aviso de alquiler';

    out.push({
      url,
      title: title || 'Aviso de alquiler',
      img: absUrl($n.find('img').first().attr('src'), base),
      rent,
      curr: detectCurrency(priceText),
      exp: exp === rent ? null : exp,
      rooms: parseRooms(feats) || parseRooms(title),
      m2: parseM2(feats) || parseM2(clean($n.text())),
      loc,
      addr: addr || loc,
      desc: desc || title,
      updated: parseDate(clean($n.find('[class*="publishing"]').first().text()))
    });
  });
  return out;
}

export default {
  id: 'zonaprop',
  name: 'ZonaProp',
  base: 'https://www.zonaprop.com.ar',
  render: true,
  waitFor: '[data-qa="posting PROPERTY"]',
  url: (page) => page <= 1
    ? 'https://www.zonaprop.com.ar/departamentos-alquiler-quilmes.html'
    : `https://www.zonaprop.com.ar/departamentos-alquiler-quilmes-pagina-${page}.html`,
  parse,
  cfg: {
    container: ['[data-qa="posting PROPERTY"]'],
    link: ['a[href*=".html"]'],
    title: ['h2'],
    price: ['[data-qa="POSTING_CARD_PRICE"]'],
    expensas: ['[data-qa="expensas"]'],
    img: ['img'],
    loc: ['[data-qa="POSTING_CARD_LOCATION"]'],
    addr: ['[class*="location-address"]'],
    desc: ['[data-qa="POSTING_CARD_DESCRIPTION"]']
  }
};
