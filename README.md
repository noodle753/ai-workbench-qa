# AI Workbench · QA 回归与代码审查产物

一个本地优先（localStorage 驱动）的「AI 工作台」单页应用在一轮迭代中的质量产物归档：**4 套 Puppeteer 回归脚本（全绿）**、**1 份全库代码审查报告**、**1 份模块代码快照**、**1 张修复后截图**。

> 本仓库由一次会话工作目录整理后公开，已做脱敏：删除本机绝对路径与个人标识（页面头像字母已替换为中性标识），被验证站点的位置改为通过环境变量 `WB_ROOT` 注入。

## 目录结构

```
.
├── tests/
│   ├── lib/static-server.js   # 公共静态服务器（临时挂载被验证站点，含路径穿越防护）
│   ├── verify-hero-finalize.js  # 首页摘抄 hero + 摘抄页搜索 · 29 项断言
│   ├── verify-icons.js          # 图标系统专项 · 11 项断言
│   ├── verify-back.js           # Android 返回键逐级回退 · 5 项断言
│   ├── verify-wr-btn.js         # 周复盘「+ 新增本周」按钮位置与行为 · 7 项断言
│   └── legacy/                  # 早期迭代探测脚本（仅作演进记录，见文末）
├── reports/
│   ├── code-review-report.md    # 全库审查报告（app.js / style.css / index.html）
│   └── hero-excerpt-module.js   # 首页摘抄 hero 模块代码快照
├── screenshots/                 # 截图输出目录（脚本运行后生成，不预置二进制文件）
├── package.json
└── README.md
```

## 快速开始

脚本用 `puppeteer-core` 驱动**本机已安装的 Edge**（headless），并内嵌静态服务器托管被验证站点，因此不需要额外起 `http.server`。

```powershell
npm install                      # 安装 puppeteer-core

# 指向被验证站点的 www 目录（默认取仓库同级的 ./www）
$env:WB_ROOT = "D:\path\to\ai-workbench\www"

node tests/verify-hero-finalize.js
```

Linux / macOS 对应写作 `export WB_ROOT=/path/to/www`。若 Edge 不在默认路径，改写脚本顶部的 `EDGE` 常量即可。

## 回归结果（本次实测）

| 脚本 | 覆盖点 | 端口 | 结果 |
|------|--------|------|------|
| `verify-hero-finalize.js` | hero 模块 S1–S4 架构：读写分离、Map 去重、300ms 防抖、空池降级、非法索引回退；摘抄页搜索（中文/英文/跨语言/清空恢复/不失焦） | 8099 | **29/29 通过**，0 页面异常 |
| `verify-icons.js` | topbar / sidebar / tabbar / 设置页 / 摘抄页图标正确性；核心回归「任何 `<svg class="ico">` 不得被误隐藏」 | 8077 | **11/11 通过**，0 页面异常 |
| `verify-back.js` | Android 返回键逐级回退：浮层优先关闭 → 子页回退 → 首页不回退 | 8078 | **5/5 通过**，0 页面异常 |
| `verify-wr-btn.js` | 按钮存在性、与「返回」同行、右上对齐、不遮挡副标题、位于 h1 之上、点击仍能新增 | 8082 | **7/7 通过** |

端口各自错开，可并行运行；每个脚本结束时自行 `close()` 服务器，不驻留进程。

## 报告与截图

- **`reports/code-review-report.md`**：一轮全库审查，口径为「不改变原有功能与行为，仅精简和统一」。共 29 处修改、约净减 108 行：删除死 CSS（英语模块遗留约 70 行）、提取 6 个公共函数（`heroIdx` / `truncate` / `starsStr` / `downloadBlob` / `enterDelMode` / `exitDelMode`）、消除 3 处冗余防御、复用 `weekRange`、修复 `--font-serif` → `--font-display` 等 4 处不一致。
- **`reports/hero-excerpt-module.js`**：hero 模块定稿代码快照，注明三条铁律（读写分离 / Map 去重 / 300ms 防抖）与交互定稿（点击直接换一条 + CSS 两行 `line-clamp`，单段式无展开状态机）。
- **`screenshots/wr-fix-after.png`**：周复盘页修复后截图，验证「+ 新增本周」由 `absolute` 错位改为 flex 行右上对齐，与左侧「返回」同一行。运行 `verify-wr-btn.js` 会在 `screenshots/` 下重新生成本图。

## 本次迭代改动总览

1. **首页摘抄 hero 模块**：S1–S4 架构落地 + 摘抄页搜索（QA 29/29）
2. **摘抄 tab 图标**：文档图标 → 钢笔尖，并修复 `excerpt` / `excerpts` key 不匹配
3. **侧边栏「数据备份与恢复」**：齿轮 → 文件夹图标（topbar / 侧边栏 / 设置页三处统一）
4. **topbar 备份按钮空白**：修复 `.ico { display:none }` 误隐藏
5. **Android 返回键**：`@capacitor/app` 的 `backButton` 事件实现逐级回退
6. **周复盘「+ 新增本周」按钮**：`absolute` 错位 → flex 行右上对齐

## legacy/ 早期探测脚本

`check-hero.js`、`test-hero.js`、`verify-fix.js`、`verify-hero-simplify.js` 是 hero 模块演进早期的探测与自检脚本，保留用于还原当时的调试路径：

- `check-hero.js` / `test-hero.js`：打印 hero 的 DOM、计数与计算样式（`test-hero.js` 会向 `screenshots/` 输出截图）
- `verify-fix.js`：验证「刷新不跳格」与点击切换的早期行为
- `verify-hero-simplify.js`：固化的是**第一版「首击展开、再击切换」交互**；当前版本已确定为「点击直接换一条 + CSS 截断」，因此该脚本对现版本会报预期性失败，结论以 `verify-hero-finalize.js` 为准

它们依赖同一套 `lib/static-server.js`，端口为 8770 / 8080，运行方式与上面一致。

## 说明

- 仓库只包含测试、报告与截图，**不含**应用源码本身；脚本通过 `WB_ROOT` 指向任意一份被验证站点。
- 截图为修复前后对比中的「修复后」一帧；拍摄时页面头像字母已替换为中性标识，去除个人痕迹。
