/* ============================================================
   公共浏览器启动器：给测试脚本复用同一套 Chromium 系内核定位逻辑
   定位顺序：
     1. 环境变量 WB_BROWSER（显式指定可执行文件，跨平台最稳）
     2. 当前平台常见安装路径（Edge / Chrome / Chromium，按数组顺序取第一个存在的）
   找不到时抛错并给出可执行的修复指引，不静默回退。
   依赖 puppeteer-core：调 launch() 时才 require，避免清单检查时报模块缺失。
   ============================================================ */
"use strict";
const fs = require("fs");

// 各平台常见路径，命中即用；顺序 = 优先级（Edge 优先，与本次验证环境一致）
const CANDIDATES = {
  win32: [
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe"
  ],
  darwin: [
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium"
  ],
  linux: [
    "/usr/bin/microsoft-edge",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/snap/bin/chromium"
  ]
};

// 默认启动参数：容器 / CI 里没有 sandbox 与 GPU，关掉更稳
const DEFAULT_ARGS = ["--no-sandbox", "--disable-dev-shm-usage"];

function resolveExecutable() {
  const fromEnv = process.env.WB_BROWSER;
  if (fromEnv) {
    if (!fs.existsSync(fromEnv)) {
      throw new Error(`WB_BROWSER 指向的文件不存在: ${fromEnv}`);
    }
    return fromEnv;
  }
  const list = CANDIDATES[process.platform] || [];
  for (const p of list) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(
    "未找到可用的 Edge / Chrome / Chromium。\n" +
    "  请显式指定内核路径，例如：\n" +
    "    Windows : $env:WB_BROWSER = 'C:/Program Files/Google/Chrome/Application/chrome.exe'\n" +
    "    macOS   : export WB_BROWSER='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'\n" +
    "    Linux   : export WB_BROWSER=/usr/bin/google-chrome\n" +
    `  当前平台: ${process.platform}（已尝试: ${list.length ? list.join(", ") : "无内置候选路径"}）`
  );
}

/** 启动一个 headless Chromium 系浏览器；opts 透传给 puppeteer.launch，args 与默认参数合并 */
async function launch(opts = {}) {
  const puppeteer = require("puppeteer-core");
  const args = [...DEFAULT_ARGS, ...(opts.args || [])];
  return puppeteer.launch({
    executablePath: resolveExecutable(),
    headless: "new",
    ...opts,
    args
  });
}

module.exports = { launch, resolveExecutable, CANDIDATES, DEFAULT_ARGS };
