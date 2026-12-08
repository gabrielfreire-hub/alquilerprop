export default {
  id: 'properati',
  name: 'Properati',
  base: 'https://www.properati.com.ar',
  url: (page) => `https://www.properati.com.ar/s/zona-sur/departamento/alquiler${page > 1 ? '?page=' + page : ''}`,
  cfg: {
    container: ['.listing-card', 'article', '[data-qa="listing-card"]'],
    link: ['a[href*="/propiedades/"]', 'h2 a', 'a'],
    title: ['h2', '.listing-card__title'],
    price: ['.listing-card__price', '[class*="price"]'],
    expensas: ['[class*="expensas"]'],
    img: ['img'],
    loc: ['.listing-card__location', '[class*="location"]'],
    addr: ['.listing-card__location'],
    desc: ['p']
  }
};
