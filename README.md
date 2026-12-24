# AI Workbench · QA 回归与代码审查产物库

一个 localStorage 驱动的「本地优先」单页应用，在一轮迭代中留下的质量档案：**4 套可复跑的 Puppeteer 回归（合计 52 项断言，全绿）**、**1 份全库代码审查报告**、**1 份 hero 模块代码快照**。

本仓库刻意**不含应用源码**：它保存的是"验证手段与结论"。被验证的站点通过 `WB_ROOT` 注入任意一份实现，脚本自带静态服务器，不依赖外部 `http.server` 或已启动的服务。

## 目录结构

```
.
├── tests/
│   ├── lib/
│   │   ├── static-server.js      # 公共静态服务器：MIME 映射 + 路径穿越防护
│   │   └── browser.js            # 公共浏览器启动器：跨平台探测 Edge / Chrome / Chromium
│   ├── verify-hero-finalize.js   # 首页摘抄 hero + 摘抄页搜索 · 29 项断言
│   ├── verify-icons.js           # 图标系统专项 · 11 项断言
│   ├── verify-back.js            # Android 返回键逐级回退 · 5 项断言
│   ├── verify-wr-btn.js          # 周复盘「+ 新增本周」按钮位置与行为 · 7 项断言
│   └── legacy/                   # 早期迭代探测脚本（仅作演进记录，见文末）
├── reports/
│   ├── code-review-report.md     # 全库审查报告（app.js / style.css / index.html）
│   └── hero-excerpt-module.js    # 首页摘抄 hero 模块代码快照
├── screenshots/                  # 运行 verify-wr-btn.js 后生成截图（仓库不预置二进制）
├── LICENSE
├── package.json
└── README.md
```

## 环境要求

| 依赖 | 版本 / 说明 |
|------|-------------|
| Node.js | ≥ 18（脚本用到 `headless: "new"` 与可选链，低版本会报错） |
| puppeteer-core | `^24.0.0`，由 `npm install` 安装；它不下载浏览器，只用你本机已有的内核 |
| 浏览器内核 | Edge / Chrome / Chromium **任一**，默认按平台自动探测，也可用 `WB_BROWSER` 指定 |

## 快速开始

```powershell
npm install

# 被验证站点（含 index.html 的那个 www 目录）
$env:WB_ROOT = "D:\path\to\ai-workbench\www"

node tests/verify-hero-finalize.js     # 单跑一套
npm test                               # 依次跑 4 套现役回归
```

Linux / macOS 把环境变量写作 `export WB_ROOT=/path/to/www`。若内核不在默认位置，再加一条 `WB_BROWSER`（见下）。

## 两个环境变量

| 变量 | 作用 | 默认 |
|------|------|------|
| `WB_ROOT` | 被验证站点的根目录（静态服务器挂载点） | 仓库同级的 `../../www` |
| `WB_BROWSER` | 浏览器可执行文件的绝对路径 | 按平台候选列表探测，命中即用 |

自动探测的候选顺序（Edge 优先，与本次验证环境一致）：

- **Windows**：Edge（x86→x64）→ Chrome（x64→x86）
- **macOS**：Microsoft Edge → Google Chrome → Chromium
- **Linux**：`microsoft-edge` → `google-chrome[-stable]` → `chromium[-browser]` → snap `chromium`

所有候选都不存在时，`lib/browser.js` 会抛错并直接打印三种平台该怎么设置 `WB_BROWSER`，不会静默降级。

## 回归矩阵（本次实测，全部 exit 0）

| 脚本 | npm 脚本 | 覆盖点 | 端口 | 断言 | 结果 |
|------|----------|--------|------|------|------|
| `verify-hero-finalize.js` | `npm run test:hero` | hero 模块 S1–S4：读写分离、Map 去重、300ms 防抖、空池降级、非法索引回退；摘抄页搜索（中文 / 英文 / 跨语言 / 清空恢复 / 不失焦） | 8099 | 29 | **29/29 通过**，页面异常 0 |
| `verify-icons.js` | `npm run test:icons` | topbar / sidebar / tabbar / 设置页 / 摘抄页图标正确性；核心回归「任何 `<svg class="ico">` 不得被误隐藏」 | 8077 | 11 | **11/11 通过**，页面异常 0 |
| `verify-back.js` | `npm run test:back` | Android 返回键逐级回退：浮层优先关闭 → 子页回退 → 首页不导航；无白屏 | 8078 | 5 | **5/5 通过** |
| `verify-wr-btn.js` | `npm run test:week-review` | 按钮存在性、与「返回」同行、右上对齐、不遮挡副标题、位于 h1 之上、点击仍能新增 | 8082 | 7 | **7/7 通过** |

端口两两错开，可并行；每个脚本结束时自行 `srv.close()` 与 `browser.close()`，不留驻留进程。

## 报告与快照

- **`reports/code-review-report.md`** — 一轮全库审查，口径是「不改变原有功能与行为，仅精简和统一」。共 29 处修改、约净减 108 行：删死 CSS（英语模块遗留约 70 行）、提取 6 个公共函数（`heroIdx` / `truncate` / `starsStr` / `downloadBlob` / `enterDelMode` / `exitDelMode`）、消除 3 处冗余防御、复用 `weekRange`、修正 `--font-serif` → `--font-display` 等 4 处不一致。
- **`reports/hero-excerpt-module.js`** — hero 模块定稿快照，写明三条铁律（读写分离 / Map 去重 / 300ms 防抖）与交互定稿（点击直接换一条，CSS 两行 `line-clamp` 截断，无展开状态机）。

## 截图

`screenshots/` 目录不预置二进制文件，`verify-wr-btn.js` 运行时会写入 `wr-fix-after.png`。这张图要证明的是：周复盘页「+ 新增本周」按钮由 `absolute` 错位改为 flex 行内右上对齐，与左侧「返回」处于同一行、且不遮挡副标题。

> 之所以不随仓库分发：本次归档的手机截图含用户真实界面数据（头像、昵称等）。需要留档时在本地跑一次脚本，或把已脱敏的截图手动放进 `screenshots/`（目录与命名脚本已对齐）。

## legacy/ 早期探测脚本

`check-hero.js`、`test-hero.js`、`verify-fix.js`、`verify-hero-simplify.js` 是 hero 模块演进早期的探测与自检脚本，保留用于还原当时的调试路径：

| 脚本 | 当时用途 | 对当前版本 |
|------|---------|-----------|
| `check-hero.js` | 打印 hero 的 DOM、元素计数与计算样式 | 可运行，无种子数据时输出 `NO HERO`（预期） |
| `test-hero.js` | 注入 3 条摘抄后截取「初始 / 点击后」两帧 | 可运行，向 `screenshots/` 输出 `hero-initial.png`、`hero-after-click.png` |
| `verify-fix.js` | 验证「刷新不跳格」与点击切换 | 可运行，输出各轮 `idx` 与文本 |
| `verify-hero-simplify.js` | 固化**第一版**「首击展开、再击切换」交互 | **会报预期性失败**：现版本已改为「点击直接换一条 + CSS 截断」，结论以 `verify-hero-finalize.js` 为准 |

它们同样走 `lib/static-server.js` 与 `lib/browser.js`，端口 8770 / 8080。

## 这轮迭代修了什么（6 项）

1. **首页摘抄 hero 模块**：S1–S4 架构落地 + 摘抄页搜索（29/29）
2. **摘抄 tab 图标**：文档图标 → 钢笔尖，并修掉 `excerpt` / `excerpts` key 不匹配
3. **侧边栏「数据备份与恢复」**：齿轮 → 文件夹图标（topbar / 侧边栏 / 设置页三处统一）
4. **topbar 备份按钮空白**：修掉 `.ico { display: none }` 误隐藏
5. **Android 返回键**：`@capacitor/app` 的 `backButton` 事件实现逐级回退
6. **周复盘「+ 新增本周」按钮**：`absolute` 错位 → flex 行右上对齐

## 故障排查

| 现象 | 原因 | 处理 |
|------|------|------|
| `未找到可用的 Edge / Chrome / Chromium` | 内核不在内置候选路径 | 设置 `WB_BROWSER` 指向可执行文件 |
| `Cannot find module 'puppeteer-core'` | 未安装 / 未在项目内解析 | `npm install`，或把已装目录挂到 `NODE_PATH` |
| `EADDRINUSE` | 端口被上一轮残留进程占用 | 结束残留 `node` 进程，或改脚本顶部 `PORT` |
| 元素全部 `null`、页面空白 | `WB_ROOT` 没指向含 `index.html` 的 `www` | 打印 `WB_ROOT` 确认目录与文件存在 |
| `legacy/verify-hero-simplify.js` 大面积 FAIL | 该脚本固化的是一版已废弃交互 | 属预期，改用 `verify-hero-finalize.js` |

## 脱敏与隐私

本仓库由一次会话工作目录整理后公开，整理时移除或替换了：

- 所有本机绝对路径（原先硬编码在被验证站点目录与截图输出路径里）→ 改为 `WB_ROOT` / 仓库内相对路径
- 文案与报告中的个人标识（姓氏字样、署名）→ 改为中性标识「AI Workbench」「自动化回归」
- 截图中的头像字母 → 重绘为中性标识（该图现已不随仓库分发，见「截图」）

仓库内不含邮箱、手机号、令牌、住址等任何可定位到个人的信息，也不含被验证站点的源码。

## License

[MIT](LICENSE)
