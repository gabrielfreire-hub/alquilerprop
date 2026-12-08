export default {
  id: 'mudafy',
  name: 'Mudafy',
  base: 'https://mudafy.com.ar',
  url: (page) => `https://mudafy.com.ar/alquiler${page > 1 ? '?page=' + page : ''}`,
  cfg: {
    container: ['[data-testid="property-card"]', 'article', '[class*="card"]'],
    link: ['a[href*="/propiedad"]', 'a[href*="/inmueble"]', 'a'],
    title: ['h2', 'h3', '[data-testid="property-title"]'],
    price: ['[data-testid="property-price"]', '[class*="price"]'],
    expensas: ['[class*="expensas"]'],
    img: ['img'],
    loc: ['[class*="location"]', '[class*="address"]'],
    addr: ['[class*="address"]'],
    desc: ['p']
  },
  // Mudafy publica mayormente CABA; el filtro de localidad descarta el resto.
  allowOutside: false
};
