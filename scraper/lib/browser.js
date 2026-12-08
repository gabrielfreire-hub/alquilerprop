// Navegador headless compartido: solo lo usan los portales con WAF que exigen JS
// (ZonaProp, Argenprop, BuscadorProp). El resto sigue con fetch normal.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

let ctxPromise = null;
let closing = null;

async function context() {
  if (!ctxPromise) {
    ctxPromise = (async () => {
      const { chromium } = await import('playwright');
      const browser = await chromium.launch({
        headless: true,
        args: ['--disable-blink-features=AutomationControlled', '--no-sandbox']
      });
      closing = () => browser.close();
      const ctx = await browser.newContext({
        locale: 'es-AR',
        timezoneId: 'America/Argentina/Buenos_Aires',
        userAgent: UA,
        viewport: { width: 1366, height: 900 },
        extraHTTPHeaders: { 'accept-language': 'es-AR,es;q=0.9,en;q=0.6' }
      });
      await ctx.addInitScript(() => {
        Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
      });
      return ctx;
    })();
  }
  return ctxPromise;
}

/**
 * Devuelve el HTML ya renderizado (con el desafío del WAF resuelto).
 * waitFor: selector que marca que la lista de avisos está en el DOM.
 */
export async function renderHtml(url, { waitFor, settle = 900, timeout = 60000 } = {}) {
  const ctx = await context();
  const page = await ctx.newPage();
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout });
    if (waitFor) await page.waitForSelector(waitFor, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(settle);
    // Las tarjetas suelen cargar imágenes por lazy load: un scroll ayuda a que
    // el HTML final venga completo.
    await page.evaluate(() => window.scrollBy(0, 500)).catch(() => {});
    await page.waitForTimeout(350);
    return await page.content();
  } finally {
    await page.close().catch(() => {});
  }
}

export async function closeBrowser() {
  if (closing) { await closing().catch(() => {}); closing = null; ctxPromise = null; }
}
