// 验证「+ 新增本周」按钮位置修复 + 行为可用
// 端口 8082 (与 hero 8099 / icons 8077 / back 8078 错开)

const path = require("path");
const fs = require("fs");
const puppeteer = require("puppeteer-core");
const { DEFAULT_ROOT, startServer } = require("./lib/static-server");

// 被验证的静态站点根目录：默认仓库同级的 www，WB_ROOT 覆盖
const ROOT = DEFAULT_ROOT;
const PORT = 8082;
const URL = `http://127.0.0.1:${PORT}/index.html#/week-review`;

function record(name, pass, info) {
  const tag = pass ? "PASS" : "FAIL";
  console.log(`[${tag}] ${name}${info ? " :: " + info : ""}`);
  if (!pass) process.exitCode = 1;
}

(async () => {
  const srv = await startServer(ROOT, PORT);
  const browser = await puppeteer.launch({
    executablePath:
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    headless: "new",
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  page.on("console", (m) => {
    // 资源加载失败（被拦截的外部请求 / favicon）属测试环境噪音，不计入页面错误
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) pageErrors.push("[console.error] " + m.text());
  });

  await page.setViewport({ width: 412, height: 900, deviceScaleFactor: 2, isMobile: true });
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await new Promise((r) => setTimeout(r, 600));

  // W1: 按钮存在且可见
  const w1 = await page.evaluate(() => {
    const b = document.querySelector("#wr-new");
    if (!b) return { exists: false };
    const r = b.getBoundingClientRect();
    const cs = getComputedStyle(b);
    return {
      exists: true,
      visible: r.width > 0 && r.height > 0 && cs.display !== "none" && cs.visibility !== "hidden",
      text: b.textContent.trim(),
      rect: { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right },
      pos: cs.position,
    };
  });
  record("W1 #wr-new 存在且可见", w1.exists && w1.visible, `text="${w1.text}" pos=${w1.pos} rect=${JSON.stringify(w1.rect)}`);

  // W2: 按钮与 wk-back 在同一行（topY 差异 < 12px）
  const w2 = await page.evaluate(() => {
    const back = document.querySelector(".wk-back");
    const btn = document.querySelector("#wr-new");
    if (!back || !btn) return { has: false };
    const rb = back.getBoundingClientRect();
    const rN = btn.getBoundingClientRect();
    return {
      has: true,
      backTop: rb.top,
      btnTop: rN.top,
      diff: Math.abs(rb.top - rN.top),
      btnRight: rN.right,
      viewportW: window.innerWidth,
    };
  });
  record("W2 与 wk-back 同一行(top 差<12px)", w2.has && w2.diff < 12, `back.top=${w2.backTop} btn.top=${w2.btnTop} diff=${w2.diff}`);

  // W3: 按钮位于右上(右对齐容器右边缘,gap<24px)
  const w3 = await page.evaluate(() => {
    const btn = document.querySelector("#wr-new");
    if (!btn) return { has: false };
    const r = btn.getBoundingClientRect();
    return { has: true, rightGap: window.innerWidth - r.right };
  });
  record("W3 按钮右对齐(距视口右边缘<24px)", w3.has && w3.rightGap >= 0 && w3.rightGap < 24, `rightGap=${w3.rightGap}`);

  // W4: 不遮挡副标题「!!停止」(.rev-hint 与按钮无重叠)
  const w4 = await page.evaluate(() => {
    const hint = document.querySelector(".rev-hint");
    const btn = document.querySelector("#wr-new");
    if (!hint || !btn) return { has: false };
    const rh = hint.getBoundingClientRect();
    const rb = btn.getBoundingClientRect();
    const overlap = !(rb.right < rh.left || rb.left > rh.right || rb.bottom < rh.top || rb.top > rh.bottom);
    return { has: true, overlap, btnBottom: rb.bottom, hintTop: rh.top };
  });
  record("W4 按钮不遮挡副标题", w4.has && !w4.overlap, `btnBottom=${w4.btnBottom} hintTop=${w4.hintTop}`);

  // W5: 按钮位于 h1 之上(btn.bottom < h1.top)
  const w5 = await page.evaluate(() => {
    const h1 = document.querySelector(".page-head h1");
    const btn = document.querySelector("#wr-new");
    if (!h1 || !btn) return { has: false };
    const rH = h1.getBoundingClientRect();
    const rB = btn.getBoundingClientRect();
    return { has: true, btnBottom: rB.bottom, h1Top: rH.top, above: rB.bottom <= rH.top + 2 };
  });
  record("W5 按钮在 h1 之上(不与标题同行)", w5.has && w5.above, `btn.bottom=${w5.btnBottom} h1.top=${w5.h1Top}`);

  // W6: 点击按钮仍然能触发新增(原事件绑定未失效)
  const w6 = await page.evaluate(() => {
    const btn = document.querySelector("#wr-new");
    if (!btn) return { has: false };
    let hash = location.hash;
    btn.click();
    return { has: true, hashBefore: hash, hashAfter: location.hash };
  });
  // 等待 hash 切换
  await new Promise((r) => setTimeout(r, 400));
  const w6b = await page.evaluate(() => location.hash);
  record("W6 点击按钮跳转 #/week-review/<id>", w6.has && w6b.indexOf("#/week-review/") === 0 && w6b.length > "#/week-review/".length, `hashAfter=${w6b}`);

  // 截图（输出到仓库 screenshots/ 目录）
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await new Promise((r) => setTimeout(r, 500));
  const shotDir = path.join(__dirname, "..", "screenshots");
  fs.mkdirSync(shotDir, { recursive: true });
  await page.screenshot({ path: path.join(shotDir, "wr-fix-after.png"), fullPage: false });

  record("无页面错误", pageErrors.length === 0, pageErrors.join(" | "));

  await browser.close();
  srv.close();
  console.log("\n--- 完成 ---");
})().catch((e) => {
  console.error("FATAL", e);
  process.exit(2);
});
