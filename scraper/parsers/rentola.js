import { clean, absUrl, parseAmount, detectCurrency, parseRooms, parseM2 } from '../lib/util.js';

// Rentola no publica una ficha por portal de origen en la tarjeta, pero el texto
// trae todo: "2 habitaciones departamento de 48m² <dirección> $500.000 / mes".
function parse($, base) {
  const out = [];
  const seen = new Set();

  $('[data-testid="propertyTileHorizontal"], [data-testid="propertyTileVertical"]').each((_, node) => {
    const $n = $(node);
    const href = $n.find('a[href^="/listings/"]').first().attr('href');
    const url = absUrl(String(href || '').split('?')[0], base);
    if (!url || seen.has(url)) return;
    seen.add(url);

    const text = clean($n.text());
    const priceM = text.match(/(US\$|U\$S|\$)\s*([\d.,]+)\s*\/\s*mes/i);
    if (!priceM) return;
    const rent = parseAmount(priceM[2]);
    if (!rent) return;
    // Rentola muestra "$ 400" para alquileres en dolares: ningun alquiler en
    // pesos de la zona baja de 50.000, asi que el simbolo solo no alcanza.
    const curr = /US\$|U\$S/i.test(priceM[1]) || rent < 50000 ? 'USD' : 'ARS';

    const expM = text.match(/([\d.,]{3,})\s*(?:de\s*)?expensas/i) || text.match(/expensas[^\d]{0,12}([\d.,]{3,})/i);
    const hab = text.match(/(\d+)\s*habitaci[oó]n/i);
    const studio = /estudio|monoambiente/i.test(text);
    const rooms = hab ? Number(hab[1]) + 1 : (studio ? 1 : null);

    const addr = text
      .replace(/^.*?m²\s*/i, '')
      .replace(/\s*(?:US\$|U\$S|\$)\s*[\d.,]+\s*\/\s*mes.*$/i, '')
      .replace(/^[-\s]+/, '')
      .trim();

    out.push({
      url,
      title: text.match(/departamento de\s*[\d.,]+\s*m²/i)
        ? `Departamento de ${text.match(/departamento de\s*([\d.,]+)\s*m²/i)[1]} m²`
        : 'Departamento en alquiler',
      img: absUrl($n.find('img').first().attr('src'), base),
      rent,
      curr,
      exp: expM && parseAmount(expM[1]) !== rent ? parseAmount(expM[1]) : null,
      rooms,
      m2: parseM2(text),
      loc: addr,
      addr,
      desc: text.slice(0, 240),
      updated: null
    });
  });
  return out;
}

export default {
  id: 'rentola',
  name: 'Rentola',
  base: 'https://rentola.ar',
  url: (page) => page <= 1
    ? 'https://rentola.ar/alquiler/departamento/quilmes'
    : `https://rentola.ar/alquiler/departamento/quilmes?page=${page}`,
  parse,
  cfg: {
    container: ['[data-testid="propertyTileHorizontal"]'],
    link: ['a[href^="/listings/"]'],
    title: ['h2'],
    price: ['[data-testid="price"]'],
    expensas: ['[class*="expensas"]'],
    img: ['img'],
    loc: ['[class*="address"]'],
    addr: ['[class*="address"]'],
    desc: ['p']
  }
};
