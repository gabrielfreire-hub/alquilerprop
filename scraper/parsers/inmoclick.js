export default {
  id: 'inmoclick',
  name: 'Inmoclick',
  base: 'https://www.inmoclick.com.ar',
  url: (page) => `https://www.inmoclick.com.ar/alquiler/departamento${page > 1 ? '?pagina=' + page : ''}`,
  cfg: {
    container: ['.property-item', '.aviso', 'article', '[class*="property"]'],
    link: ['a[href*="/propiedad"]', 'a[href*="/aviso"]', 'h2 a', 'a'],
    title: ['h2', 'h3', '.title'],
    price: ['.price', '[class*="precio"]', '[class*="price"]'],
    expensas: ['[class*="expensas"]'],
    img: ['img'],
    loc: ['[class*="ubicacion"]', '[class*="location"]'],
    addr: ['[class*="direccion"]'],
    desc: ['.description', 'p']
  }
};
