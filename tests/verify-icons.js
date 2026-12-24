/* ============================================================
   AI Workbench — 图标系统专项检查（puppeteer-core + Edge headless）
   运行: node verify-icons.js
   端口 8077（与 hero 测试 8099 隔离）
   覆盖: topbar/sidebar/tabbar/设置页/摘抄页 图标正确性 + 周复盘纯文字
         + 核心回归: 任何 <svg class="ico"> 不带 sun/moon/auto 变体 => 误隐藏
   ============================================================ */
"use strict";
const puppeteer = require("puppeteer-core");
const { DEFAULT_ROOT, startServer } = require("./lib/static-server");

const ROOT = DEFAULT_ROOT;
const PORT = 8077;
const BASE = `http://127.0.0.1:${PORT}/index.html`;
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
let pageErrors = [];
function record(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? "  | " + detail : ""}`);
}
const norm = (s) => (s || "").replace(/\s+/g, "");
const EXCERPT_D = norm("M9 4L12 14L15 4");
const FOLDER_D = norm("M3 7a1 1 0 0 1 1-1h5l2 2h8a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7z");
const HOME_D = norm("M4 11 12 4l8 7");

(async () => {
  const srv = await startServer(ROOT, PORT);
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: "new", args: ["--no-sandbox", "--disable-gpu"] });
  const page = await browser.newPage();
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  await page.goto(BASE, { waitUntil: "networkidle0" });
  await sleep(500);

  // 诊断: tabbar 实际包含哪些 route
  const tabRoutes = await page.evaluate(() =>
    [...document.querySelectorAll(".tabbar a[data-route]")].map((a) => a.dataset.route));
  console.log("INFO  tabbar routes =", JSON.stringify(tabRoutes));

  // H1+H2: topbar #backup-open
  const top = await page.evaluate(() => {
    const b = document.querySelector("#backup-open");
    if (!b) return { found: false };
    const svg = b.querySelector("svg");
    if (!svg) return { found: true, svg: false };
    const cs = getComputedStyle(svg);
    return { found: true, svg: true, display: cs.display, w: svg.getBoundingClientRect().width,
      h: svg.getBoundingClientRect().height, paths: [...svg.querySelectorAll("path")].map((p) => p.getAttribute("d")) };
  });
  record("H1 topbar #backup-open svg 渲染(非隐藏/有尺寸)", top.svg && top.display !== "none" && top.w > 0 && top.h > 0,
    `display=${top.display || "-"} w=${top.w || 0} h=${top.h || 0}`);
  record("H2 topbar svg = folder 图标", !!(top.paths && top.paths.some((d) => norm(d).includes(FOLDER_D))),
    `paths=${JSON.stringify(top.paths)}`);

  // H3+H4: tabbar 摘抄（若 tabbar 含 excerpts 才检查）
  const tb = await page.evaluate(() => {
    const a = document.querySelector('.tabbar a[data-route="excerpts"]');
    if (!a) return { found: false };
    const svg = a.querySelector("svg");
    if (!svg) return { found: true, svg: false };
    const cs = getComputedStyle(svg);
    return { found: true, svg: true, display: cs.display, paths: [...svg.querySelectorAll("path")].map((p) => p.getAttribute("d")) };
  });
  if (!tb.found) {
    record("H3 tabbar 摘抄图标(未固定于 tabbar,跳过)", true, "tabbar 不含 excerpts 项");
  } else {
    record("H3 tabbar 摘抄图标渲染", tb.svg && tb.display !== "none", `display=${tb.display}`);
    const isEx = tb.paths && tb.paths.some((d) => norm(d).includes(EXCERPT_D));
    const isHome = tb.paths && tb.paths.some((d) => norm(d).includes(HOME_D));
    record("H4 tabbar 摘抄=笔尖(非首页房子)", !!(isEx && !isHome), `isExcerpt=${isEx} isHome=${isHome}`);
  }

  // H5: sidebar #sb-backup folder
  const sb = await page.evaluate(() => {
    const b = document.querySelector("#sb-backup");
    if (!b) return { found: false };
    const svg = b.querySelector("svg");
    if (!svg) return { found: true, svg: false };
    return { found: true, svg: true, paths: [...svg.querySelectorAll("path")].map((p) => p.getAttribute("d")) };
  });
  record("H5 sidebar #sb-backup = folder 图标", !!(sb.svg && sb.paths.some((d) => norm(d).includes(FOLDER_D))),
    `paths=${JSON.stringify(sb.paths)}`);

  // H6 见下方（需先导航到每日复盘页 #/review）

  // H7 核心回归: 任何 svg.ico 不带 sun/moon/auto 变体 => 误隐藏
  const stray = await page.evaluate(() =>
    [...document.querySelectorAll("svg.ico")].filter((s) =>
      !s.classList.contains("ico-sun") && !s.classList.contains("ico-moon") && !s.classList.contains("ico-auto")).length);
  record("H7 无残留 svg.ico 误隐藏(核心回归)", stray === 0, `stray.ico=${stray}`);

  // H8: 主题切换按钮 3 变体 / 1 显示
  const th = await page.evaluate(() => {
    const t = document.querySelector("#theme-toggle");
    if (!t) return { found: false };
    const svgs = [...t.querySelectorAll("svg")];
    return { found: true, count: svgs.length, visible: svgs.filter((s) => getComputedStyle(s).display !== "none").length };
  });
  record("H8 主题切换按钮 3 变体/1 显示", th.found && th.count === 3 && th.visible === 1, `count=${th.count} visible=${th.visible}`);

  // H6: 周复盘 .wk-btn 纯文字(无 svg) —— 位于每日复盘页 (#/review)
  await page.evaluate(() => { location.hash = "#/review"; });
  await sleep(400);
  const wk = await page.evaluate(() => {
    const b = document.querySelector(".wk-btn");
    return { found: !!b, hasSvg: !!(b && b.querySelector("svg")) };
  });
  record("H6 周复盘按钮无图标(纯文字)", wk.found && !wk.hasSvg, `found=${wk.found} hasSvg=${wk.hasSvg}`);

  // H9: 设置页 #st-backup folder
  await page.evaluate(() => { location.hash = "#/settings"; });
  await sleep(400);
  const st = await page.evaluate(() => {
    const b = document.querySelector("#st-backup");
    if (!b) return { found: false };
    const svg = b.querySelector("svg");
    if (!svg) return { found: true, svg: false };
    return { found: true, svg: true, paths: [...svg.querySelectorAll("path")].map((p) => p.getAttribute("d")) };
  });
  record("H9 设置页 #st-backup = folder 图标", !!(st.svg && st.paths.some((d) => norm(d).includes(FOLDER_D))),
    `paths=${JSON.stringify(st.paths)}`);

  // H10: 摘抄页 .ex-tab-ico 笔尖
  await page.evaluate(() => { location.hash = "#/excerpts"; });
  await sleep(400);
  const exTab = await page.evaluate(() => {
    const el = document.querySelector(".ex-tab-ico");
    if (!el) return { found: false };
    const svg = el.querySelector("svg");
    if (!svg) return { found: true, svg: false };
    return { found: true, svg: true, paths: [...svg.querySelectorAll("path")].map((p) => p.getAttribute("d")) };
  });
  record("H10 摘抄页 .ex-tab-ico = 笔尖图标", !!(exTab.svg && exTab.paths.some((d) => norm(d).includes(EXCERPT_D))),
    `paths=${JSON.stringify(exTab.paths)}`);

  record("PAGE_ERRORS 无白屏", pageErrors.length === 0, `errors=${pageErrors.length} ${pageErrors.slice(0, 3).join(" | ")}`);

  await browser.close();
  srv.close();

  const failed = results.filter((r) => !r.pass);
  console.log(`\n=== 图标检查: ${results.length - failed.length}/${results.length} 通过 ===`);
  if (failed.length) { console.log("FAILED: " + failed.map((f) => f.name).join("; ")); process.exit(1); }
  console.log("ALL PASS");
})().catch((e) => { console.error("RUNNER ERROR:", e); process.exit(2); });
