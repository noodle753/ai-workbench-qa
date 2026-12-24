/* ============================================================
   首页摘抄 hero 呈现 — 精简后回归验证脚本
   QA 复核: 自动化回归
   验证对象: www/assets/js/app.js (normText / buildExcerptPool / heroContent / renderHome)
   运行: node verify-hero-simplify.js
   ============================================================ */
const puppeteer = require("puppeteer-core");
const { DEFAULT_ROOT, startServer } = require("../lib/static-server");

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 8080;
const URL = "http://localhost:8080/";

/* ---------- 测试侧独立实现的期望逻辑（与 app.js 逐字对比过） ---------- */
const norm = (s) => (s || "").replace(/\s+/g, " ").trim();
const trunc = (raw, max = 40) => (raw.length > max ? raw.slice(0, max) + "…" : raw);

/* ---------- 测试数据：cn 3 条 + en 1 条，其中 cn[2].id === en[0].id === "share-1" ----------
   原始 4 条 → 去重后 pool 应为 3 条: [c1, c2, share-1(EN 覆盖 cn)] */
const CN = [
  { id: "c1", text: "这是一个很长很长的中文摘抄句子，用来验证首页 hero 在默认状态下会被截断为两行并且点击之后可以展开显示完整内容，不会出现重复显示的问题。", ts: 1700000000000, reflections: [] },
  { id: "c2", text: "第二条中文摘抄，中等长度，用于验证切换。", ts: 1700000000001, reflections: [] },
  { id: "share-1", text: "中文共享版本：这条会被英文同 id 覆盖，仅用于去重验证。", ts: 1700000000002, reflections: [] }
];
const EN = [
  { id: "share-1", text: "EN shared override: this English item shares the same id as a Chinese one, the pool must keep only this one after dedup.", ts: 1700000000003, reflections: [] }
];
const EX = { cn: CN, en: EN };

const results = [];
function check(name, cond, detail) {
  results.push({ name, pass: !!cond, detail: detail || "" });
  console.log((cond ? "PASS" : "FAIL") + " | " + name + (cond ? "" : " | " + detail));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = await startServer(DEFAULT_ROOT, PORT);
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"]
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });

  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    // 资源加载失败（被拦截的外部请求/favicon）是测试环境的预期噪音，不计入 JS 错误
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource"))
      pageErrors.push("console.error: " + m.text());
  });

  // 阻断外部资源（Google Fonts / 云端新闻），保证测试快速、确定
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    const u = req.url();
    if (!u.startsWith("http://localhost:8080")) req.abort();
    else req.continue();
  });

  async function waitHero() {
    await page.waitForFunction(
      () => !!document.querySelector("#hero-ex") || !!document.querySelector(".hero.compact h1"),
      { timeout: 15000 }
    );
    await sleep(120); // 等 loadRemoteNews 的 onload 二次 render 完成（本地兜底不触发，稳妥起见等一拍）
  }

  async function seedAndLoad(excerpts, idx) {
    await page.goto(URL, { waitUntil: "domcontentloaded" });
    await page.evaluate(({ ex, ix }) => {
      localStorage.clear();
      localStorage.setItem("wb_excerpts", JSON.stringify(ex));
      localStorage.setItem("wb_hero_excerpt_idx", JSON.stringify(ix));
    }, { ex: excerpts, ix: idx });
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitHero();
  }

  async function heroState() {
    return page.evaluate(() => {
      const hero = document.querySelector("#hero-ex");
      if (!hero) {
        const greet = document.querySelector(".hero.compact h1");
        return { heroExists: false, greet: greet ? greet.textContent : null };
      }
      const q = hero.querySelector(".ex-quote");
      const t = hero.querySelector(".ex-quote-text");
      return {
        heroExists: true,
        id: q ? q.dataset.id : null,
        lang: q ? q.dataset.lang : null,
        full: q ? q.dataset.full : null,
        shown: t ? t.textContent : null,
        expanded: q ? q.classList.contains("expanded") : false,
        quoteCount: document.querySelectorAll("#hero-ex .ex-quote").length,
        textCount: document.querySelectorAll("#hero-ex .ex-quote-text").length
      };
    });
  }
  const storedIdx = () => page.evaluate(() => JSON.parse(localStorage.getItem("wb_hero_excerpt_idx") ?? "null"));
  const clickHero = () => page.evaluate(() => document.querySelector("#hero-ex").click());
  const rapidClicks = (n) =>
    page.evaluate((c) => { const el = document.querySelector("#hero-ex"); for (let i = 0; i < c; i++) el.click(); }, n);

  /* ============ T2 刷新不跳格 ============ */
  console.log("\n===== T2 刷新不跳格 =====");
  await seedAndLoad(EX, 0);
  let st = await heroState();
  check("T2a 初次渲染显示 idx=0 指向的 c1", st.heroExists && st.id === "c1", JSON.stringify(st));
  check("T2a 初始化后 idx 仍为 0（未被步进）", (await storedIdx()) === 0);
  await page.reload({ waitUntil: "domcontentloaded" });
  await waitHero();
  st = await heroState();
  check("T2b reload 后显示仍为 c1", st.heroExists && st.id === "c1", JSON.stringify(st));
  check("T2b reload 后 idx 仍为 0（刷新不跳格）", (await storedIdx()) === 0);

  /* ============ T3 首击展开 ============ */
  console.log("\n===== T3 首击展开 =====");
  await seedAndLoad(EX, 0);
  st = await heroState();
  const expTrunc0 = trunc(norm(CN[0].text));
  check("T3a 默认显示截断文本（40字+…）", st.shown === expTrunc0, `shown=${JSON.stringify(st.shown)} expected=${JSON.stringify(expTrunc0)}`);
  check("T3a data-full 为归一化全文", st.full === norm(CN[0].text), `full=${JSON.stringify(st.full)}`);
  await clickHero();
  st = await heroState();
  check("T3b 首击展开为完整全文", st.expanded && st.shown === norm(CN[0].text), `shown=${JSON.stringify(st.shown)}`);
  check("T3c 首击展开后 idx 不变（未步进）", (await storedIdx()) === 0, `idx=${await storedIdx()}`);
  check("T3d 展开后 DOM 仅一个摘抄文本节点（无重复视觉）", st.textCount === 1 && st.quoteCount === 1);
  await sleep(350); // 等防抖 300ms 解锁，否则第二次点击会被 tapLock 拦下（设计如此）

  /* ============ T4 二击切换 ============ */
  console.log("\n===== T4 二击切换 =====");
  // 从展开状态再点一次 → 切换
  await clickHero();
  st = await heroState();
  const expTrunc1 = trunc(norm(CN[1].text));
  check("T4a 二击切换至下一条 c2", st.id === "c2", `id=${st.id}`);
  check("T4b 二击后 idx 前进 1（=1）", (await storedIdx()) === 1, `idx=${await storedIdx()}`);
  check("T4c 切换后回到折叠态并显示截断", !st.expanded && st.shown === expTrunc1, `shown=${JSON.stringify(st.shown)} expected=${JSON.stringify(expTrunc1)}`);
  check("T4d 切换后 data-full 更新为 c2 全文", st.full === norm(CN[1].text));

  /* ============ T5 防抖连点（5 次快速点击只执行一次） ============ */
  console.log("\n===== T5 防抖连点 =====");
  await seedAndLoad(EX, 1); // 从 c2 开始
  await rapidClicks(5);
  await sleep(400); // 等 300ms 解锁窗口过去
  st = await heroState();
  check("T5a 5连点后只执行第一次（展开），idx 仍为 1", st.expanded && st.id === "c2" && (await storedIdx()) === 1, JSON.stringify({ ...st, idx: await storedIdx() }));
  // 验证 300ms 后锁已释放，点击可正常切换
  await clickHero();
  st = await heroState();
  check("T5b 300ms 后点击正常切换至 share-1，idx=2", st.id === "share-1" && (await storedIdx()) === 2, JSON.stringify({ ...st, idx: await storedIdx() }));

  /* ============ T6 去重 + 无同 id 连续（历史 bug 场景） ============ */
  console.log("\n===== T6 去重验证 =====");
  await seedAndLoad(EX, 2); // 从 share-1 开始
  const seq = [];
  let s0 = await heroState();
  seq.push(s0.id);
  check("T6a 起点为 share-1（en 覆盖后的唯一一条）", s0.lang === "en" && s0.full === norm(EN[0].text), JSON.stringify(s0));
  // 完整走一个周期：展开+切换 ×3（每次点击间等 300ms 防抖窗口过去，模拟真实用户节奏）
  for (let i = 0; i < 3; i++) {
    await clickHero(); // 展开
    await sleep(350);
    await clickHero(); // 切换
    await sleep(350);
    const s = await heroState();
    seq.push(s.id);
  }
  // seq 应为 [share-1, c1, c2, share-1]
  check("T6b 一个完整周期仅出现 3 个不同 id（去重后 pool=3）", new Set(seq).size === 3, seq.join(" -> "));
  check("T6c 周期内无相邻重复 id（历史 bug 不复现）", seq.every((id, i) => i === 0 || id !== seq[i - 1]), seq.join(" -> "));
  check("T6d 每步切换恰好前进一格（无跳格/无回退）", seq.join(",") === "share-1,c1,c2,share-1", seq.join(" -> "));
  // 任意时刻 DOM 都只有 1 个文本节点
  const last = await heroState();
  check("T6e 切换过程中无重复文本节点", last.textCount === 1 && last.quoteCount === 1, JSON.stringify(last));

  /* ============ T7 边界：空池 → 时间问候降级 ============ */
  console.log("\n===== T7 空池降级 =====");
  await seedAndLoad({ cn: [], en: [] }, 0);
  st = await heroState();
  check("T7 摘抄池为空 → 降级为时间问候且无 hero", !st.heroExists && !!st.greet, JSON.stringify(st));

  /* ============ T8 边界：非法 idx 回退 0 ============ */
  console.log("\n===== T8 非法 idx =====");
  await seedAndLoad(EX, -1);
  st = await heroState();
  check("T8a idx=-1 → 显示回退 pool[0]=c1", st.id === "c1", JSON.stringify(st));
  await seedAndLoad(EX, "abc");
  st = await heroState();
  check("T8b idx=\"abc\"（字符串）→ 显示回退 pool[0]=c1", st.id === "c1", JSON.stringify(st));
  await seedAndLoad(EX, 99);
  st = await heroState();
  check("T8c idx=99（超界）→ 显示回退 pool[0]=c1", st.id === "c1", JSON.stringify(st));

  /* ============ T9 边界：空文本条目不进 pool ============ */
  console.log("\n===== T9 空文本过滤 =====");
  const EX9 = { cn: [{ id: "blank", text: "   ", ts: 1, reflections: [] }, ...CN], en: EN };
  await seedAndLoad(EX9, 0);
  st = await heroState();
  check("T9 空白文本条目被过滤，pool[0] 仍为 c1", st.heroExists && st.id === "c1", JSON.stringify(st));

  /* ============ 汇总 ============ */
  const fails = results.filter((r) => !r.pass);
  console.log("\n========================================");
  console.log(`TOTAL: ${results.length} | PASS: ${results.length - fails.length} | FAIL: ${fails.length}`);
  if (fails.length) {
    console.log("--- FAILED ---");
    fails.forEach((f) => console.log(`  ${f.name}: ${f.detail}`));
  }
  console.log(`PAGE_ERRORS: ${pageErrors.length}`);
  pageErrors.forEach((e) => console.log("  " + e));

  await browser.close();
  srv.close();
  process.exit(fails.length || pageErrors.length ? 1 : 0);
})().catch((e) => { console.error("SCRIPT_ERROR", e); process.exit(2); });
