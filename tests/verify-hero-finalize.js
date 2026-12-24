/* ============================================================
   AI Workbench — hero 摘抄模块 + 摘抄页搜索 独立回归验证（QA 严过关）
   运行: node verify-hero-finalize.js
   依赖: puppeteer-core + Edge headless（内嵌 lib/static-server.js，端口 8099）
   ============================================================ */
"use strict";
const puppeteer = require("puppeteer-core");
const assert = require("assert");
const { DEFAULT_ROOT, startServer } = require("./lib/static-server");

const ROOT = DEFAULT_ROOT;
const PORT = 8099;
const BASE = `http://127.0.0.1:${PORT}/index.html`;
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
let pageErrors = []; // 未捕获 JS 异常（白屏判定依据）
let consoleErrors = []; // console.error（含资源失败，仅记录）

function record(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? "  | " + detail : ""}`);
}

/* ---------------- 测试数据 ---------------- */
// cn 3 条 + en 1 条，其中 cn/en 各一条同 id "share-1"
const EX_NORMAL = JSON.stringify({
  cn: [
    { id: "share-1", text: "中文摘抄第一句：保持专注", ts: 1700000000000, reflections: [] },
    { id: "cn-only-2", text: "第二句中文：读书使人进步", ts: 1700000001000, reflections: [{ id: "r1", ts: 1700000001000, text: "多读多想" }] },
    { id: "cn-only-3", text: "第三句中文：知行合一", ts: 1700000002000, reflections: [] }
  ],
  en: [
    { id: "share-1", text: "Shared English sentence about focus.", ts: 1700000003000, reflections: [{ id: "r2", ts: 1700000003000, text: "Stay sharp and focused" }] }
  ]
});
// 长文本（单段、无换行，必然溢出 2 行）
const EX_LONG = JSON.stringify({
  cn: [
    { id: "long-1", text: "这是一句非常非常长的中文摘抄，用来验证首页 hero 的 CSS 两行截断逻辑是否真正生效，内容应当被 line-clamp 限制在最多两行高度以内，任何超过两行的部分都会被 overflow hidden 隐藏掉，不会撑开布局，也不会出现第三行文字，整个卡片保持整齐美观。", ts: 1700000000000, reflections: [] }
  ],
  en: []
});

(async () => {
  const srv = await startServer(ROOT, PORT);
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: true,
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"]
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 900, height: 1100 });
  page.on("pageerror", (e) => pageErrors.push(String(e && e.message || e)));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  /* ---------- 工具 ---------- */
  const errSnap = () => pageErrors.length;
  const newErr = (before) => pageErrors.slice(before);

  // 用给定原始 localStorage 值启动首页（home）
  async function seed(excerptsRaw, idxRaw) {
    await page.goto(BASE, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#app .view", { timeout: 8000 });
    await page.evaluate(([ex, ix]) => {
      localStorage.clear();
      localStorage.setItem("wb_excerpts", ex);
      if (ix !== undefined) localStorage.setItem("wb_hero_excerpt_idx", ix);
    }, [excerptsRaw, idxRaw]);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("#app .view", { timeout: 8000 });
  }

  const lsGet = (k) => page.evaluate((kk) => localStorage.getItem(kk), k);
  const heroState = () => page.evaluate(() => {
    const q = document.querySelector("#hero-ex .ex-quote");
    const t = document.querySelector("#hero-ex .ex-quote-text");
    const h1 = document.querySelector(".hero h1");
    return {
      hasHero: !!document.querySelector("#hero-ex"),
      hasQuote: !!q,
      id: q ? q.dataset.id : null,
      lang: q ? q.dataset.lang : null,
      text: t ? t.textContent : null,
      greet: h1 ? h1.textContent : null
    };
  });
  const clickHero = () => page.evaluate(() => { const el = document.getElementById("hero-ex"); if (el) el.click(); });
  const goExcerpts = async () => {
    await page.evaluate(() => { location.hash = "#/excerpts"; });
    await page.waitForSelector("#ex-search", { timeout: 8000 });
  };
  const goHome = async () => {
    await page.evaluate(() => { location.hash = "#/"; });
    await page.waitForSelector("#app .view", { timeout: 8000 });
  };
  // 设置搜索词（等价输入，触发 input 事件）
  const setSearch = (kw) => page.$eval("#ex-search", (el, v) => {
    el.value = v;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, kw);
  const listState = () => page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll("#ex-list-card .ex-card"));
    return {
      count: cards.length,
      ids: cards.map((c) => c.dataset.id),
      empty: document.querySelector("#ex-list-card .empty-hint") ? document.querySelector("#ex-list-card .empty-hint").textContent : null,
      inputVal: document.querySelector("#ex-search") ? document.querySelector("#ex-search").value : null,
      activeId: document.activeElement ? document.activeElement.id : null
    };
  });

  /* ============================================================
     H: hero 模块回归
     ============================================================ */
  try {
    // H1 刷新不跳格（两次 reload idx 不变）
    await seed(EX_NORMAL, "1");
    let s = await heroState();
    let idx = await lsGet("wb_hero_excerpt_idx");
    record("H1 刷新不跳格（首次）", s.id === "cn-only-2" && idx === "1", `id=${s.id} idx=${idx}`);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("#app .view", { timeout: 8000 });
    s = await heroState(); idx = await lsGet("wb_hero_excerpt_idx");
    record("H1 刷新不跳格（reload#1）", s.id === "cn-only-2" && idx === "1", `id=${s.id} idx=${idx}`);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("#app .view", { timeout: 8000 });
    s = await heroState(); idx = await lsGet("wb_hero_excerpt_idx");
    record("H1 刷新不跳格（reload#2）", s.id === "cn-only-2" && idx === "1", `id=${s.id} idx=${idx}`);

    // H2 点击换一条（idx+1）
    await seed(EX_NORMAL, "1");
    await clickHero(); await sleep(60);
    s = await heroState(); idx = await lsGet("wb_hero_excerpt_idx");
    record("H2 点击换一条", s.id === "cn-only-3" && idx === "2", `id=${s.id} idx=${idx}`);

    // H3 5 连点防抖（同一 tick 内 5 次点击只前进一格）
    await seed(EX_NORMAL, "0");
    await page.evaluate(() => { const el = document.getElementById("hero-ex"); for (let i = 0; i < 5; i++) el.click(); });
    await sleep(60);
    s = await heroState(); idx = await lsGet("wb_hero_excerpt_idx");
    record("H3 5连点防抖（只前进一格）", s.id === "cn-only-2" && idx === "1", `id=${s.id} idx=${idx}`);
    await sleep(400); // 等 tapLock 释放
    await clickHero(); await sleep(60);
    s = await heroState(); idx = await lsGet("wb_hero_excerpt_idx");
    record("H3 防抖释放后可再点", s.id === "cn-only-3" && idx === "2", `id=${s.id} idx=${idx}`);

    // H4 cn/en 同 id 去重（池中仅 en 那条，data-lang=en）
    await seed(EX_NORMAL, "0");
    s = await heroState();
    const seen = [s.id];
    record("H4 去重：首个为 en 同 id 条目", s.id === "share-1" && s.lang === "en" && /Shared English/.test(s.text || ""), `id=${s.id} lang=${s.lang}`);
    // 轮转测试：每次点击间隔需超过 tapLock 300ms，否则被防抖拦截（属预期行为）
    await clickHero(); await sleep(400); seen.push((await heroState()).id);
    await clickHero(); await sleep(400); seen.push((await heroState()).id);
    await clickHero(); await sleep(400); seen.push((await heroState()).id);
    const cnTwinAppeared = seen.some((id) => id !== "share-1" && id !== "cn-only-2" && id !== "cn-only-3");
    record("H4 去重：轮转仅含 3 个 id（无 cn 同 id 条目）", !cnTwinAppeared && JSON.stringify(seen.slice(0, 3)) === JSON.stringify(["share-1", "cn-only-2", "cn-only-3"]) && seen[3] === "share-1", `seen=${JSON.stringify(seen)}`);

    // H5 长文本 CSS 2 行截断
    await seed(EX_LONG, "0");
    const clamp = await page.evaluate(() => {
      const el = document.querySelector("#hero-ex .ex-quote");
      if (!el) return null;
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight);
      return { ch: el.clientHeight, lh, max2: lh * 2 + 1, textLen: (el.textContent || "").length };
    });
    record("H5 长文本 2 行截断", !!clamp && clamp.textLen > 100 && clamp.ch <= clamp.max2, `clientHeight=${clamp && clamp.ch} max2=${clamp && clamp.max2} textLen=${clamp && clamp.textLen}`);

    // H6 损坏数据 "{}" → 不白屏 + 降级问候
    let b = errSnap();
    await seed("{}", undefined);
    s = await heroState();
    record("H6 损坏数据 {} 降级问候", s.hasHero === false && !!s.greet && s.greet.trim().length > 0, `hasHero=${s.hasHero} greet=${s.greet}`);
    record("H6 损坏数据 {} 无 PAGE_ERRORS", newErr(b).length === 0, newErr(b).join("; "));

    // H7 损坏数据 {"cn":null,"en":null} → 不白屏 + 降级问候
    b = errSnap();
    await seed('{"cn":null,"en":null}', undefined);
    s = await heroState();
    record("H7 损坏数据 null 降级问候", s.hasHero === false && !!s.greet && s.greet.trim().length > 0, `hasHero=${s.hasHero} greet=${s.greet}`);
    record("H7 损坏数据 null 无 PAGE_ERRORS", newErr(b).length === 0, newErr(b).join("; "));

    // H8 索引越界：999 / -1 / "abc" → 回退 0 正常显示
    await seed(EX_NORMAL, "999");
    s = await heroState();
    record("H8 索引 999 回退 0", s.id === "share-1", `id=${s.id}`);
    await seed(EX_NORMAL, "-1");
    s = await heroState();
    record("H8 索引 -1 回退 0", s.id === "share-1", `id=${s.id}`);
    await seed(EX_NORMAL, '"abc"');
    s = await heroState();
    record("H8 索引 abc 回退 0", s.id === "share-1", `id=${s.id}`);
  } catch (e) {
    record("H 组（hero 回归）执行异常", false, String(e && e.stack || e));
  }

  /* ============================================================
     S: 摘抄页搜索
     ============================================================ */
  try {
    await seed(EX_NORMAL, "0");
    await goExcerpts();

    // S1 命中原文
    await setSearch("读书");
    let st = await listState();
    record("S1 命中原文", st.count === 1 && st.ids[0] === "cn-only-2", `count=${st.count} ids=${JSON.stringify(st.ids)}`);

    // S2 命中感悟
    await setSearch("多读多想");
    st = await listState();
    record("S2 命中感悟", st.count === 1 && st.ids[0] === "cn-only-2", `count=${st.count} ids=${JSON.stringify(st.ids)}`);

    // S3 大小写不敏感（en tab，小写匹配大写原文）
    await page.click('.ex-tab[data-lang="en"]');
    await page.waitForSelector("#ex-search");
    await setSearch("shared");
    st = await listState();
    record("S3 大小写不敏感（原文）", st.count === 1 && st.ids[0] === "share-1", `count=${st.count} ids=${JSON.stringify(st.ids)}`);
    await setSearch("STAY SHARP");
    st = await listState();
    record("S3 大小写不敏感（感悟）", st.count === 1 && st.ids[0] === "share-1", `count=${st.count} ids=${JSON.stringify(st.ids)}`);

    // S4 首尾空格
    await setSearch("  shared  ");
    st = await listState();
    record("S4 首尾空格忽略", st.count === 1 && st.ids[0] === "share-1", `count=${st.count} ids=${JSON.stringify(st.ids)}`);

    // S5 无匹配空态
    await setSearch("zzzz不存在的词xyz");
    st = await listState();
    record("S5 无匹配空态文案", !!st.empty && st.empty.indexOf("没有找到与「zzzz不存在的词xyz」匹配的摘抄") >= 0, `empty=${st.empty}`);

    // S6 清空恢复全部
    await setSearch("");
    st = await listState();
    record("S6 清空恢复全部", st.count === 1 && st.ids[0] === "share-1", `count=${st.count}`); // en 仅 1 条

    // S7 切换语言保留搜索词 + 跨语言过滤
    await page.click('.ex-tab[data-lang="cn"]');
    await page.waitForSelector("#ex-search");
    await setSearch("专注");
    st = await listState();
    record("S7 cn 过滤命中", st.count === 1 && st.ids[0] === "share-1", `count=${st.count} ids=${JSON.stringify(st.ids)}`);
    await page.click('.ex-tab[data-lang="en"]');
    await page.waitForSelector("#ex-search");
    st = await listState();
    record("S7 切 en 保留搜索词+跨语言过滤", st.inputVal === "专注" && st.count === 0 && !!st.empty && st.empty.indexOf("没有找到与「专注」匹配的摘抄") >= 0, `inputVal=${st.inputVal} count=${st.count} empty=${st.empty}`);
    await setSearch("SHARED");
    st = await listState();
    record("S7 en 新词过滤", st.count === 1 && st.ids[0] === "share-1", `count=${st.count} ids=${JSON.stringify(st.ids)}`);
    await page.click('.ex-tab[data-lang="cn"]');
    await page.waitForSelector("#ex-search");
    st = await listState();
    record("S7 切回 cn 保留搜索词", st.inputVal === "SHARED" && st.count === 0 && !!st.empty, `inputVal=${st.inputVal} count=${st.count}`);

    // S8 离开再返回 → 搜索词清空
    await setSearch("读书");
    await goHome();
    await goExcerpts();
    st = await listState();
    record("S8 离开再返回搜索词清空", st.inputVal === "" && st.count === 3 && st.ids.includes("cn-only-2"), `inputVal=${st.inputVal} count=${st.count}`);

    // S9 输入过程中输入框不失焦（真实打字；先切到 en tab 使 "focus" 命中英文条目）
    await page.click('.ex-tab[data-lang="en"]');
    await page.waitForSelector("#ex-search");
    await page.click("#ex-search");
    await page.type("#ex-search", "focus"); // en 原文含 focus，命中英文条目
    st = await listState();
    record("S9 输入不失焦 + 实时过滤", st.activeId === "ex-search" && st.count === 1 && st.ids[0] === "share-1", `activeId=${st.activeId} count=${st.count}`);
  } catch (e) {
    record("S 组（搜索）执行异常", false, String(e && e.stack || e));
  }

  /* ---------------- 汇总 ---------------- */
  const pass = results.filter((r) => r.pass).length;
  const fail = results.filter((r) => !r.pass).length;
  console.log("\n==================================================");
  console.log(`SUMMARY: total=${results.length} pass=${pass} fail=${fail}`);
  console.log(`PAGE_ERRORS total: ${pageErrors.length}`);
  if (pageErrors.length) console.log(pageErrors.join("\n"));
  await browser.close();
  srv.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error("FATAL", e);
  process.exit(2);
});
