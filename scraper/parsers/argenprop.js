import { clean, absUrl, firstPrice, detectCurrency, parseAmount, parseRooms, parseM2, parseDate } from '../lib/util.js';

function parse($, base) {
  const out = [];
  $('.listing__item').each((_, node) => {
    const $n = $(node);
    const href = $n.find('a[href]').first().attr('href');
    const url = absUrl(String(href || '').split('?')[0], base);
    if (!url) return;

    const priceText = clean($n.find('.card__price').first().text());
    const rent = firstPrice(priceText) || Number($n.find('a[href]').attr('montooperacion') || 0) || null;
    if (!rent) return;

    // "+ $184.000 expensas" (importe antes de la palabra). La clase viene en
    // ingles en algunas tandas del sitio (card__expenses).
    const expText = clean($n.find('[class*="expensas"], [class*="expense"]').first().text());
    const expM = expText.match(/([\d.,]{3,})/) || clean($n.text()).match(/([\d.,]{3,})\s*expensas/i);
    const exp = expM ? parseAmount(expM[1]) : null;

    const title = clean($n.find('.card__title').first().text()) || clean($n.find('h2, h3').first().text());
    const addr = clean($n.find('.card__address').first().text());
    const details = clean($n.find('.card__details, [class*="main-details"], [class*="details"]').first().text()) || clean($n.text());

    out.push({
      url,
      title,
      img: absUrl($n.find('img').first().attr('src'), base),
      rent,
      curr: detectCurrency(priceText),
      exp: exp === rent ? null : exp,
      rooms: parseRooms(details) || parseRooms(title),
      m2: parseM2(details) || parseM2(clean($n.text())) || parseM2(title),
      loc: addr,
      addr,
      desc: clean($n.find('.card__description').first().text()) || title,
      updated: parseDate(clean($n.find('[class*="publish"], time').first().text()))
    });
  });
  return out;
}

export default {
  id: 'argenprop',
  name: 'Argenprop',
  base: 'https://www.argenprop.com',
  render: true,
  waitFor: '.listing__item',
  url: (page) => page <= 1
    ? 'https://www.argenprop.com/departamentos/alquiler/partido-de-quilmes'
    : `https://www.argenprop.com/departamentos/alquiler/partido-de-quilmes?pagina-${page}`,
  parse,
  cfg: {
    container: ['.listing__item'],
    link: ['a.card', 'a[href]'],
    title: ['.card__title', 'h2'],
    price: ['.card__price'],
    expensas: ['.card__expensas'],
    img: ['img'],
    loc: ['.card__address'],
    addr: ['.card__address'],
    desc: ['.card__description']
  }
};
