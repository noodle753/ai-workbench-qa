// 验证「+ 新增本周」按钮位置修复 + 行为可用
// 端口 8082 (与 hero 8099 / icons 8077 / back 8078 错开)

const path = require("path");
const fs = require("fs");
const { launch } = require("./lib/browser");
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
  const browser = await launch();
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

  // W2: 与「返回」同一行（top 差 < 12px）
  const w2 = await page.evaluate(() => {
    const b = document.querySelector("#wr-new");
    const back = document.querySelector(".wk-back, #wk-back, .wk-nav .back");
    if (!b || !back) return { ok: false };
    const rb = b.getBoundingClientRect();
    const rr = back.getBoundingClientRect();
    return { ok: true, btnTop: rb.top, backTop: rr.top, diff: Math.abs(rb.top - rr.top) };
  });
  record("W2 与 wk-back 同一行(top 差<12px)", w2.ok && w2.diff < 12, `back.top=${w2.backTop} btn.top=${w2.btnTop} diff=${w2.diff}`);

  // W3: 右上对齐（右边缘距视口右侧 < 24px）
  const w3 = await page.evaluate(() => {
    const b = document.querySelector("#wr-new");
    const rb = b.getBoundingClientRect();
    return { right: rb.right, vw: window.innerWidth, gap: window.innerWidth - rb.right };
  });
  record("W3 按钮右对齐(距视口右边缘<24px)", w3.gap < 24, `rightGap=${w3.gap}`);

  // W4/W5: 不遮挡副标题、不与 h1 同行
  const w4 = await page.evaluate(() => {
    const b = document.querySelector("#wr-new");
    const hint = document.querySelector(".wk-hint, .page-sub, .wk-sub");
    const h1 = document.querySelector("h1");
    const rb = b.getBoundingClientRect();
    return {
      btnBottom: rb.bottom,
      hintTop: hint ? hint.getBoundingClientRect().top : null,
      h1Top: h1 ? h1.getBoundingClientRect().top : null,
    };
  });
  record("W4 按钮不遮挡副标题", w4.hintTop === null || w4.btnBottom <= w4.hintTop, `btnBottom=${w4.btnBottom} hintTop=${w4.hintTop}`);
  record("W5 按钮在 h1 之上(不与标题同行)", w4.h1Top === null || w4.btnBottom <= w4.h1Top, `btn.bottom=${w4.btnBottom} h1.top=${w4.h1Top}`);

  // W6: 点击仍能新增（跳转到 #/week-review/<id>）
  const before = await page.evaluate(() => location.hash);
  await page.evaluate(() => document.querySelector("#wr-new").click());
  await new Promise((r) => setTimeout(r, 700));
  const after = await page.evaluate(() => location.hash);
  const created = after !== before && after.startsWith("#/week-review/");
  record("W6 点击按钮跳转 #/week-review/<id>", created, `hashAfter=${after}`);

  // W7: 全程无页面错误
  record("无页面错误", pageErrors.length === 0, pageErrors.join(" | "));

  // 截图留档：写入仓库内 screenshots/（可用 WB_SHOT_DIR 覆盖）
  const shotDir = process.env.WB_SHOT_DIR || path.join(__dirname, "..", "screenshots");
  fs.mkdirSync(shotDir, { recursive: true });
  const shotPath = path.join(shotDir, "wr-fix-after.png");
  await page.screenshot({ path: shotPath });
  console.log("screenshot:", shotPath);

  await browser.close();
  srv.close();
  console.log("\n--- 完成 ---");
})().catch((e) => {
  console.error("SCRIPT ERROR", e);
  process.exit(2);
});
