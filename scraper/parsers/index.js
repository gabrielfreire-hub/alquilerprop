import zonaprop from './zonaprop.js';
import argenprop from './argenprop.js';
import ml from './ml.js';
import buscaprop from './buscaprop.js';
import rentola from './rentola.js';

// Portales que hoy devuelven avisos (ZonaProp/Argenprop/BuscadorProp resuelven su
// WAF con navegador headless; ML y Rentola van por HTTP).
// Quedan en scraper/parsers pero fuera del pipeline: properati (401), inmoclick y
// mudafy (404 en los slugs de alquiler), remax (403 en su API), clarin (listado
// dinámico sin HTML de avisos).
export const PARSERS = [zonaprop, argenprop, ml, buscaprop, rentola];

export default PARSERS;
