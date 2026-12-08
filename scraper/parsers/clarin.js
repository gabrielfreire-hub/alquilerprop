export default {
  id: 'clarin',
  name: 'Clarín Inmuebles',
  base: 'https://clasificados.clarin.com',
  url: (page) => `https://clasificados.clarin.com/inmuebles-alquiler-departamentos-zona-sur/${page > 1 ? 'pagina-' + page + '/' : ''}`,
  cfg: {
    container: ['article', '.aviso', '[class*="aviso"]'],
    link: ['a[href*="/aviso"]', 'h2 a', 'a'],
    title: ['h2', 'h3', '.title'],
    price: ['[class*="price"]', '.precio'],
    expensas: ['[class*="expensas"]'],
    img: ['img'],
    loc: ['[class*="ubicacion"]', '[class*="location"]', '[class*="barrio"]'],
    addr: ['[class*="direccion"]'],
    desc: ['p']
  }
};
