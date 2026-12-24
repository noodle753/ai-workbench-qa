const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer-core');
const { DEFAULT_ROOT, startServer } = require('../lib/static-server');

const PORT = 8770;
const HOME = `http://127.0.0.1:${PORT}/index.html#/home`;
const SHOT_DIR = path.join(__dirname, '..', '..', 'screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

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

  // Inject test data BEFORE page load
  await page.evaluateOnNewDocument(() => {
    const excerpts = {
      cn: [
        { id: 't1', text: '暮色苍茫看劲松，乱云飞渡仍从容', ts: Date.now(), reflections: [] },
        { id: 't2', text: 'Stay Hungry, Stay Foolish.', ts: Date.now(), reflections: [] },
        { id: 't3', text: '千里之行，始于足下', ts: Date.now(), reflections: [] }
      ],
      en: []
    };
    localStorage.setItem('wb_excerpts', JSON.stringify(excerpts));
    localStorage.setItem('wb_migrated_excerpt_refs_v1', 'true');
    localStorage.setItem('wb_migrated_english_v1', 'true');
  });

  await page.goto(HOME, { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 1500));

  // Take screenshot
  await page.screenshot({ path: path.join(SHOT_DIR, 'hero-initial.png'), fullPage: false });
  console.log('Screenshot 1 saved: hero-initial.png');

  // Show hero HTML
  const heroHTML = await page.evaluate(() => {
    const hero = document.querySelector('#hero-ex');
    return hero ? hero.outerHTML : 'NO HERO';
  });
  console.log('=== HERO HTML (initial) ===');
  console.log(heroHTML);

  // Count ex-quote elements
  const counts = await page.evaluate(() => ({
    exQuote: document.querySelectorAll('.ex-quote').length,
    exQuoteText: document.querySelectorAll('.ex-quote-text').length,
    heroEx: document.querySelectorAll('#hero-ex').length
  }));
  console.log('=== COUNTS (initial) ===', counts);

  // Now click the hero (simulate user click)
  await page.click('#hero-ex');
  await new Promise(r => setTimeout(r, 600));

  await page.screenshot({ path: path.join(SHOT_DIR, 'hero-after-click.png'), fullPage: false });
  console.log('Screenshot 2 saved: hero-after-click.png');

  const heroAfterClick = await page.evaluate(() => {
    const hero = document.querySelector('#hero-ex');
    return hero ? hero.outerHTML : 'NO HERO';
  });
  console.log('=== HERO HTML (after click) ===');
  console.log(heroAfterClick);

  const counts2 = await page.evaluate(() => ({
    exQuote: document.querySelectorAll('.ex-quote').length,
    exQuoteText: document.querySelectorAll('.ex-quote-text').length
  }));
  console.log('=== COUNTS (after click) ===', counts2);

  await browser.close();
  srv.close();
})();
