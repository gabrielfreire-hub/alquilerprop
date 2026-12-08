import { clean, absUrl, firstPrice, detectCurrency, parseAmount, parseRooms, parseM2, parseDate } from '../lib/util.js';

const BASE_PATH = 'https://www.buscadorprop.com.ar/departamentos-duplex-triplex-ph-alquiler-bernal-quilmes';

function parse($, base) {
  const out = [];
  $('.card-prop').each((_, node) => {
    const $n = $(node);
    const href = $n.find('[data-href]').first().attr('data-href') ||
      $n.find('a[href*="/propiedad/"]').first().attr('href');
    const url = absUrl(String(href || '').split('?')[0], base);
    if (!url) return;

    const priceText = clean($n.find('.card-prop__precio__precios__actual').first().text());
    const rent = firstPrice(priceText);
    if (!rent) return;

    // "+ $ 100.000 expensas"
    const expText = clean($n.find('.card-prop__precio-expensas').first().text());
    const expM = expText.match(/([\d.,]{3,})/);
    const exp = expM ? parseAmount(expM[1]) : null;

    // La foto viene como background inline: url(...).
    const styled = $n.find('.card-prop__image__element').first().attr('style') || '';
    const imgM = styled.match(/url\((['"]?)([^'")]+)\1\)/);
    const body = clean($n.text());

    out.push({
      url,
      title: clean($n.find('h2').first().text()) || 'Departamento en alquiler',
      img: imgM ? absUrl(imgM[2], base) : null,
      rent,
      curr: detectCurrency(priceText),
      exp: exp === rent ? null : exp,
      rooms: parseRooms(body),
      m2: parseM2(body),
      loc: clean($n.find('.card-prop__direccion, [class*="direccion"]').first().text()),
      addr: clean($n.find('.card-prop__direccion, [class*="direccion"]').first().text()),
      desc: clean($n.find('.card-prop__txt p').first().text()) || clean($n.find('h2').first().text()),
      updated: parseDate(body)
    });
  });
  return out;
}

export default {
  id: 'buscaprop',
  name: 'BuscadorProp',
  base: 'https://www.buscadorprop.com.ar',
  render: true,
  waitFor: '.card-prop',
  url: (page) => page <= 1 ? BASE_PATH : `${BASE_PATH}-pagina-${page}`,
  parse,
  cfg: {
    container: ['.card-prop'],
    link: ['a[href*="/propiedad/"]'],
    title: ['h2'],
    price: ['.card-prop__precio__precios__actual'],
    expensas: ['.card-prop__precio-expensas'],
    img: ['img'],
    loc: ['[class*="direccion"]'],
    addr: ['[class*="direccion"]'],
    desc: ['.card-prop__txt p']
  }
};
