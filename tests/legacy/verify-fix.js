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

  await page.evaluateOnNewDocument(() => {
    const excerpts = {
      cn: [
        { id: 'r1', text: '暮色苍茫看劲松，乱云飞渡仍从容', ts: 1723500000000, reflections: [] },
        { id: 'r2', text: 'Stay Hungry, Stay Foolish.', ts: 1723500001000, reflections: [] },
        { id: 'r3', text: '千里之行，始于足下', ts: 1723500002000, reflections: [] }
      ],
      en: []
    };
    localStorage.setItem('wb_excerpts', JSON.stringify(excerpts));
    localStorage.setItem('wb_migrated_excerpt_refs_v1', 'true');
    localStorage.setItem('wb_hero_excerpt_idx', '0');
  });

  // 第一次加载
  await page.goto(HOME, { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 1000));

  const r1 = await page.evaluate(() => {
    const t = document.querySelector('.ex-quote-text');
    const idx = localStorage.getItem('wb_hero_excerpt_idx');
    return { text: t?.textContent, idx };
  });
  console.log('加载1:', r1);

  // 刷新（不点击）
  await page.reload({ waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 1000));

  const r2 = await page.evaluate(() => {
    const t = document.querySelector('.ex-quote-text');
    const idx = localStorage.getItem('wb_hero_excerpt_idx');
    return { text: t?.textContent, idx };
  });
  console.log('刷新1:', r2);

  // 再刷新
  await page.reload({ waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 1000));

  const r3 = await page.evaluate(() => {
    const t = document.querySelector('.ex-quote-text');
    const idx = localStorage.getItem('wb_hero_excerpt_idx');
    return { text: t?.textContent, idx };
  });
  console.log('刷新2:', r3);

  // 再刷新
  await page.reload({ waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 1000));

  const r4 = await page.evaluate(() => {
    const t = document.querySelector('.ex-quote-text');
    const idx = localStorage.getItem('wb_hero_excerpt_idx');
    return { text: t?.textContent, idx };
  });
  console.log('刷新3:', r4);

  // 测试点击切换：点击展开 → 点击换下一条
  await page.click('#hero-ex');
  await new Promise(r => setTimeout(r, 400));
  const r5 = await page.evaluate(() => {
    const t = document.querySelector('.ex-quote-text');
    const idx = localStorage.getItem('wb_hero_excerpt_idx');
    const q = document.querySelector('.ex-quote');
    return { text: t?.textContent, idx, expanded: q?.classList.contains('expanded') };
  });
  console.log('点击展开:', r5);

  await page.click('#hero-ex');
  await new Promise(r => setTimeout(r, 400));
  const r6 = await page.evaluate(() => {
    const t = document.querySelector('.ex-quote-text');
    const idx = localStorage.getItem('wb_hero_excerpt_idx');
    const q = document.querySelector('.ex-quote');
    return { text: t?.textContent, idx, expanded: q?.classList.contains('expanded') };
  });
  console.log('点击切换:', r6);

  // 快速连点5次（防抖测试）
  for (let i = 0; i < 5; i++) {
    await page.click('#hero-ex').catch(() => {});
    await new Promise(r => setTimeout(r, 50));
  }
  await new Promise(r => setTimeout(r, 500));
  const r7 = await page.evaluate(() => {
    const t = document.querySelector('.ex-quote-text');
    const idx = localStorage.getItem('wb_hero_excerpt_idx');
    return { text: t?.textContent, idx };
  });
  console.log('快速连点5次后:', r7);

  await browser.close();
  srv.close();
})();
