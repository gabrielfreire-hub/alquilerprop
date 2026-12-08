export default {
  id: 'remax',
  name: 'RE/MAX',
  base: 'https://www.remax.com.ar',
  url: (page) => `https://www.remax.com.ar/listings/rent?in:operationType=Alquiler&in:place=Zona%20Sur%20GBA&page=${page}`,
  cfg: {
    container: ['[class*="property-card"]', '.card', 'article'],
    link: ['a[href*="/listings/"]', 'a[href*="/propiedad"]', 'a'],
    title: ['h2', 'h3', '[class*="title"]'],
    price: ['[class*="price"]'],
    expensas: ['[class*="expensas"]'],
    img: ['img'],
    loc: ['[class*="address"]', '[class*="location"]'],
    addr: ['[class*="address"]'],
    desc: ['p']
  }
};
