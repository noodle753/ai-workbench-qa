const puppeteer = require('puppeteer-core');
const { DEFAULT_ROOT, startServer } = require('../lib/static-server');

const PORT = 8770;
const HOME = `http://127.0.0.1:${PORT}/index.html#/home`;

(async () => {
  const srv = await startServer(DEFAULT_ROOT, PORT);
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.message));
  await page.goto(HOME, { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 1000));

  // 1. Show hero HTML structure
  const heroHTML = await page.evaluate(() => {
    const hero = document.querySelector('#hero-ex');
    return hero ? hero.outerHTML : 'NO HERO';
  });
  console.log('=== HERO HTML ===');
  console.log(heroHTML);

  // 2. Count all ex-quote elements
  const counts = await page.evaluate(() => {
    return {
      exQuote: document.querySelectorAll('.ex-quote').length,
      exQuoteText: document.querySelectorAll('.ex-quote-text').length,
      heroEx: document.querySelectorAll('#hero-ex').length,
      heroCompact: document.querySelectorAll('.hero.compact').length
    };
  });
  console.log('=== COUNTS ===', counts);

  // 3. Get computed CSS of .ex-quote and .ex-quote-text
  const computed = await page.evaluate(() => {
    const q = document.querySelector('.ex-quote');
    const t = document.querySelector('.ex-quote-text');
    if (!q || !t) return 'NO EL';
    const cs1 = getComputedStyle(q);
    const cs2 = getComputedStyle(t);
    return {
      exQuote: { fontSize: cs1.fontSize, color: cs1.color, display: cs1.display, classes: q.className, html: q.outerHTML },
      exQuoteText: { fontSize: cs2.fontSize, color: cs2.color, text: t.textContent }
    };
  });
  console.log('=== COMPUTED ===');
  console.log(JSON.stringify(computed, null, 2));

  await browser.close();
  srv.close();
})();
