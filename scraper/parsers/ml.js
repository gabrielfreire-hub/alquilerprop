import { clean, absUrl, parseAmount, parseRooms, parseM2 } from '../lib/util.js';

const canon = (u) => (u ? u.split('#')[0] : u);

// En las tarjetas de ML el importe suele ir ANTES de la palabra
// ("+ $ 95.000 expensas"), y a veces despues ("Expensas: $ 95.000").
const EXP_AFTER = /(?:expensas?|exp\.|expenses)[^\d]{0,20}([\d.,]{3,})/i;
const EXP_BEFORE = /([\d.,]{3,})\s*(?:de\s*)?(?:expensas?|expenses)\b/i;
// Con simbolo de moneda alcanza con dos digitos: "US$ 90 expensas".
const EXP_SYMBOL = /(?:u\$s|us\$|ars|\$)\s*([\d.,]{1,7})\s*(?:de\s*)?(?:expensas?|expenses)\b/i;

function findExpensas(text, rent) {
  if (!text) return null;
  for (const re of [EXP_SYMBOL, EXP_AFTER, EXP_BEFORE]) {
    const m = text.match(re);
    if (!m) continue;
    const v = parseAmount(m[1]);
    if (v && v !== rent) return v;
  }
  return null;
}

// El buscador de ML hoy renderiza tarjetas .poly-card con un solo enlace
// (el titulo) y precios en .andes-money-amount.
function parse($, base) {
  const out = [];
  const seen = new Set();

  $('.poly-card').each((_, node) => {
    const $n = $(node);
    const href = $n.find('a.poly-component__title').first().attr('href') ||
      $n.find('a[href*="MLA-"]').first().attr('href') ||
      $n.find('a[href]').first().attr('href');
    const url = canon(absUrl(href, base));
    if (!url || seen.has(url)) return;
    seen.add(url);

    const title = clean($n.find('.poly-component__title').first().text());
    if (!title) return;
    // El buscador de alquiler a veces devuelve avisos de venta.
    if (/\ben venta\b/i.test(title)) return;

    const priceBox = $n.find('.poly-component__price, .poly-price__current').first();
    const priceText = clean((priceBox.length ? priceBox : $n).text());
    // El simbolo de moneda vive en su propio span: si no se lee, un alquiler
    // en USD ("US$ 1.200") se guarda como ARS 1.200.
    const currSymbol = clean($n.find('.andes-money-amount__currency-symbol').first().text());
    const money = priceText.match(/(?:u\$s|us\$|usd|\$)\s*[\d.,]{3,}/i);
    const rent = money ? parseAmount(money[0]) : null;
    if (!rent) return;
    // Solo manda el simbolo del propio precio: el texto libre de la tarjeta
    // menciona dolares por otros motivos (expensas, "acepta US$", cuotas).
    const isUsd = /(?:u\$s|us\$|usd|d[oó]lar)/i.test(currSymbol);

    // Bloque dedicado ("$ 95.000 expensas") o el texto completo de la tarjeta.
    const expEl = clean($n.find('[class*="expensas"], [class*="expenses"]').first().text());
    let exp = findExpensas(expEl, rent) ||
      findExpensas(priceText, rent) ||
      findExpensas(clean($n.text()), rent);

    // Ultimo recurso: dos importes en el bloque de precio (alquiler + expensas),
    // siempre que el segundo sea notoriamente menor y no sea una cuota.
    if (!exp) {
      const amounts = $n.find('.poly-component__price .andes-money-amount').toArray()
        .map((el) => parseAmount(clean($(el).text())))
        .filter(Boolean);
      if (amounts.length === 2 && amounts[1] < amounts[0] * 0.6 &&
        !/cuota|financiaci|anticipo/i.test(clean($n.text()))) exp = amounts[1];
    }

    const attrs = clean($n.find('.poly-attributes_list, .poly-attributes, [class*="attributes"]').text());
    const specs = attrs || clean($n.text());
    const locText = clean($n.find('.poly-component__location').first().text());

    out.push({
      url,
      title,
      img: absUrl($n.find('img').first().attr('src'), base),
      rent,
      curr: isUsd ? 'USD' : 'ARS',
      exp,
      rooms: parseRooms(title) || parseRooms(specs),
      m2: parseM2(title) || parseM2(specs),
      loc: locText,
      addr: locText,
      desc: title,
      updated: null
    });
  });
  return out;
}

export default {
  id: 'ml',
  name: 'MercadoLibre',
  base: 'https://inmuebles.mercadolibre.com.ar',
  url: (page) => page <= 1
    ? 'https://inmuebles.mercadolibre.com.ar/departamentos/alquiler/zona-sur-gba/'
    : `https://inmuebles.mercadolibre.com.ar/departamentos/alquiler/zona-sur-gba/_Desde_${(page - 1) * 48 + 1}_NoIndex_True`,
  parse,
  cfg: {
    container: ['.poly-card', 'li.ui-search-layout__item'],
    link: ['a.poly-component__title', 'a.ui-search-link', 'a'],
    title: ['.poly-component__title', '.ui-search-item__title', 'h2'],
    price: ['.poly-component__price', '.poly-price__current', '.andes-money-amount'],
    expensas: ['[class*="expensas"]'],
    img: ['img'],
    loc: ['.poly-component__location', '.ui-search-item__location'],
    addr: ['.poly-component__location'],
    desc: ['.poly-component__title']
  }
};
