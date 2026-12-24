/* ============================================================
   AI Workbench — Android 返回键/手势 逐级回退逻辑检查
   运行: node verify-back.js
   端口 8078（与 hero 8099 / icons 8077 隔离）
   注: 浏览器环境无 Capacitor App 插件(exitApp 不触发)，故仅验证
       浮层优先关闭 + 子页逐级回退 + 首页不回退且无异常；
       真正"退出应用"需在真机验证 window.Capacitor.Plugins.App
   ============================================================ */
"use strict";
const puppeteer = require("puppeteer-core");
const { DEFAULT_ROOT, startServer } = require("./lib/static-server");

const ROOT = DEFAULT_ROOT;
const PORT = 8078;
const BASE = `http://127.0.0.1:${PORT}/index.html`;
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
let pageErrors = [];
function record(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? "  | " + detail : ""}`);
}

(async () => {
  const srv = await startServer(ROOT, PORT);
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: "new", args: ["--no-sandbox", "--disable-gpu"] });
  const page = await browser.newPage();
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  await page.goto(BASE, { waitUntil: "networkidle0" });
  await sleep(600);

  // B1: 侧边栏打开时，返回键优先关闭侧边栏（不导航）
  await page.evaluate(() => document.querySelector("#nav-toggle").click());
  await sleep(350);
  const sbOpen = await page.evaluate(() => !document.querySelector("#sidebar").hidden);
  await page.evaluate(() => window.APP_NAV_BACK());
  await sleep(350);
  const sbClosed = await page.evaluate(() => document.querySelector("#sidebar").hidden);
  const hashB1 = await page.evaluate(() => location.hash);
  record("B1 侧边栏打开→返回键关闭侧边栏(不导航)", sbOpen && sbClosed && (hashB1 === "" || hashB1 === "#/"),
    `sbOpen=${sbOpen} sbClosed=${sbClosed} hash=${hashB1}`);

  // B2: 子页(摘抄) → 返回键逐级回退到首页
  await page.evaluate(() => { location.hash = "#/excerpts"; });
  await sleep(500);
  const beforeHash = await page.evaluate(() => location.hash);
  const beforeLen = await page.evaluate(() => window.history.length);
  await page.evaluate(() => window.APP_NAV_BACK());
  await sleep(600);
  const afterHash = await page.evaluate(() => location.hash);
  const atHome = afterHash === "" || afterHash === "#/" || afterHash === "#/home";
  record("B2 子页(摘抄)→返回键逐级回退首页", beforeHash.includes("excerpts") && beforeLen >= 2 && atHome,
    `before=${beforeHash} len=${beforeLen} after=${afterHash}`);

  // B3: 首页 → 返回键不回退(走退出分支；浏览器无 AppApi 安全空转，仅验证无异常+不导航)
  const preB3 = await page.evaluate(() => location.hash);
  await page.evaluate(() => window.APP_NAV_BACK());
  await sleep(300);
  const postB3 = await page.evaluate(() => location.hash);
  record("B3 首页→返回键不导航回退(无异常)", postB3 === preB3, `pre=${preB3} post=${postB3}`);

  // B4: 备份弹窗打开时，返回键优先关闭弹窗（不退出/不导航）
  await page.evaluate(() => document.querySelector("#backup-open").click());
  await sleep(350);
  const bmOpen = await page.evaluate(() => !document.querySelector("#backup-modal").hidden);
  await page.evaluate(() => window.APP_NAV_BACK());
  await sleep(350);
  const bmClosed = await page.evaluate(() => document.querySelector("#backup-modal").hidden);
  record("B4 备份弹窗打开→返回键关闭弹窗", bmOpen && bmClosed, `bmOpen=${bmOpen} bmClosed=${bmClosed}`);

  record("PAGE_ERRORS 无白屏", pageErrors.length === 0, `errors=${pageErrors.length} ${pageErrors.slice(0, 2).join(" | ")}`);

  await browser.close();
  srv.close();

  const failed = results.filter((r) => !r.pass);
  console.log(`\n=== 返回键逻辑检查: ${results.length - failed.length}/${results.length} 通过 ===`);
  if (failed.length) { console.log("FAILED: " + failed.map((f) => f.name).join("; ")); process.exit(1); }
  console.log("ALL PASS");
})().catch((e) => { console.error("RUNNER ERROR:", e); process.exit(2); });
