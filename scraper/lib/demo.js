// Dataset de demostracion determinista: permite validar el frontend sin scraping.
const LOCS = [
  ['Quilmes', -34.7206, -58.2546, 0.012],
  ['Bernal', -34.7080, -58.2820, 0.010],
  ['Wilde', -34.7050, -58.3200, 0.010],
  ['Avellaneda', -34.6625, -58.3650, 0.012],
  ['Lanús', -34.7000, -58.3950, 0.012],
  ['Lomas de Zamora', -34.7600, -58.4030, 0.011],
  ['Banfield', -34.7440, -58.3950, 0.009],
  ['Adrogué', -34.7950, -58.3900, 0.009],
  ['Burzaco', -34.8250, -58.3900, 0.010],
  ['Berazategui', -34.7650, -58.2100, 0.013],
  ['Florencio Varela', -34.8150, -58.2800, 0.014],
  ['Ezpeleta', -34.7500, -58.2900, 0.008],
  ['Temperley', -34.7700, -58.3950, 0.009],
  ['Remedios de Escalada', -34.7350, -58.2000, 0.009],
  ['San Francisco Solano', -34.7750, -58.2600, 0.011]
];
const STREETS = ['Rivadavia', 'Mitre', 'Sarmiento', 'Alsina', 'Belgrano', 'Hipólito Yrigoyen', 'San Martín',
  '9 de Julio', 'Lavalle', 'Brown', 'Urquiza', 'Monteagudo', 'Andrés Baranda', 'Leandro N. Alem'];
const PORTALS = ['zonaprop', 'argenprop', 'ml', 'properati', 'buscaprop', 'remax', 'mudafy', 'inmoclick', 'clarin'];
const NOTES = [
  'Apto crédito. Total para ingresar {ENTRY} (1 mes adelanto + 1 mes depósito + honorarios).',
  'Depósito {DEP} y adelanto {ADV}. Honorarios inmobiliaria a convenir.',
  'Sin expensas. Total para ingresar {ENTRY}. Sellado a cargo del inquilino.',
  'Requiere garantía propietaria. Mes de depósito {DEP} + honorarios 4%.',
  'Se solicita 1 mes de adelanto y garantía de seguro de caución.'
];
const ars = (n) => '$ ' + n.toLocaleString('es-AR');

let seed = 20261208;
function rnd() {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const between = (a, b) => a + rnd() * (b - a);

export function demoListings(count = 54) {
  seed = 20261208;
  const out = [];
  for (let i = 0; i < count; i++) {
    const [loc, lat0, lng0, spread] = LOCS[i % LOCS.length];
    const rooms = 1 + Math.floor(rnd() * 4);
    const m2 = Math.round(rooms * between(22, 32) + between(-6, 10));
    const usd = rnd() < 0.22;
    const rent = usd
      ? Math.round(between(330, 780) / 10) * 10
      : Math.round(between(280000, 980000 + rooms * 90000) / 1000) * 1000;
    const exp = rnd() < 0.16 ? null : Math.round(between(18000, 88000 + rooms * 9000) / 1000) * 1000;
    const total = rent + (exp || 0);
    const hasEntry = rnd() < 0.72;
    const entry = hasEntry ? Math.round((rent + (exp || 0)) * between(2.2, 3.6) / 1000) * 1000 : null;
    const noteTpl = pick(NOTES);
    const notes = noteTpl
      .replace('{ENTRY}', ars(entry || rent))
      .replace('{DEP}', ars(rent))
      .replace('{ADV}', ars(rent));
    const street = pick(STREETS);
    const num = 100 + Math.floor(rnd() * 2400);
    const src = PORTALS[Math.floor(rnd() * PORTALS.length)];
    const title = (rooms === 1 ? 'Monoambiente' : `${rooms} ambientes`) +
      (rnd() < 0.4 ? ' a estrenar' : rnd() < 0.5 ? ' con balcón' : ' con patio') +
      ' en ' + loc;

    out.push({
      id: `${src}-demo${i + 1}`,
      src,
      url: `https://www.${src === 'ml' ? 'mercadolibre.com.ar' : src + '.com.ar'}/demo/${i + 1}`,
      title,
      loc,
      addr: `${street} ${num}`,
      lat: +(lat0 + (rnd() - 0.5) * spread * 2).toFixed(5),
      lng: +(lng0 + (rnd() - 0.5) * spread * 2).toFixed(5),
      geo_precision: 'approx',
      curr: usd ? 'USD' : 'ARS',
      rent,
      exp,
      total_month: total,
      entry_cost: entry,
      entry_notes: hasEntry ? notes : (rnd() < 0.5 ? 'Consultar requisitos con la inmobiliaria.' : null),
      rooms,
      m2,
      img: rnd() < 0.68 ? `https://picsum.photos/seed/ap${i + 1}/560/400` : null,
      updated: new Date(Date.now() - Math.floor(rnd() * 21) * 864e5).toISOString().slice(0, 10),
      desc: `${title}. ${m2} m² totales, ${rooms} ambiente${rooms > 1 ? 's' : ''}, cocina equipada, ` +
        `baño completo${rnd() < 0.5 ? ', balcón al frente' : ', patio'}. ${notes}`
    });
  }
  return out;
}
