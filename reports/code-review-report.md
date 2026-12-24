# 代码库全面审查报告

> 审查范围：`app.js` / `style.css` / `index.html`
> 审查维度：重复代码 / 冗余逻辑 / 累赘实现 / 一致性
> 原则：不改变原有功能与行为，仅精简和统一

---

## 一、删除死代码（CSS ~70 行）

### 1.1 删除英语模块遗留 CSS（已删除模块的所有样式）

| 位置 | 删除内容 | 原因 |
|------|---------|------|
| `style.css` 原 431-464 | `.eb-row` `.eb-pill` `.sentence-bar` `.compare` `.wrong` `.correct` `.kp-list` `.kp` `.lg-dot` `.sent-en` `.sent-cn` `.word-list` `.kw` | 英语模块已从代码中彻底移除，这些类名在 JS 中无任何引用 |
| `style.css` 原 476-498 | `.study-flow` `.study-prompt` `.study-input` `.study-ok` `.study-bad` `.keys` `.key-btn`（含 `:hover` `.done` `.filled` `.due` `.active`） `@keyframes pulseWarn` | 艾宾浩斯复习键盘 UI 的全部样式，英语模块删除后无引用 |
| `style.css` 原 563-569 | `.group-tabs` `.grp-tab` `.grp-count` | 英语 25 键分组目录样式，无引用 |
| `style.css` 原 412 | `.cal-cell .dot-eng` | 日历英语打卡圆点，JS 中无 `dot-eng` 类名输出 |

**保留的"英语"命名类**：`.eng-edit` `.word-row` `.w-del` `.w-en` `.w-cn` `.lbl-in` — 这些被健身计划编辑器复用（`renderFitEditor()` 中使用），仅添加注释说明用途变更。

### 1.2 删除无效属性

| 位置 | 修改前 | 修改后 | 原因 |
|------|--------|--------|------|
| `app.js` 行 433 | `<button ... aria="next" aria-label="下个月">` | `<button ... aria-label="下个月">` | `aria="next"` 不是有效的 ARIA 属性 |

---

## 二、消除重复代码（提取公共函数）

### 2.1 `heroIdx(pool)` — 提取索引校验逻辑

**修改前**（`getCurrentExcerpt` 和 `stepExcerptIndex` 各有一份）：
```js
// getCurrentExcerpt 中
let idx = load(LS.heroExcerptIdx, 0);
if (typeof idx !== "number" || isNaN(idx) || idx < 0 || idx >= pool.length) idx = 0;

// stepExcerptIndex 中（完全相同）
let idx = load(LS.heroExcerptIdx, 0);
if (typeof idx !== "number" || isNaN(idx) || idx < 0 || idx >= pool.length) idx = 0;
```

**修改后**（提取为公共函数）：
```js
function heroIdx(pool) {
  let idx = load(LS.heroExcerptIdx, 0);
  if (typeof idx !== "number" || isNaN(idx) || idx < 0 || idx >= pool.length) idx = 0;
  return idx;
}
// getCurrentExcerpt: return pool[heroIdx(pool)];
// stepExcerptIndex: save(LS.heroExcerptIdx, (heroIdx(pool) + 1) % pool.length);
```

**原因**：两处完全相同的 3 行校验逻辑，合并后消除维护风险（改一处忘改另一处）。

### 2.2 `truncate(raw, max)` — 提取文本截断逻辑

**修改前**（`renderHome` 初始渲染和点击切换各一份）：
```js
// 初始渲染
const MAX = 40;
const needCut = raw.length > MAX;
const showText = needCut ? raw.slice(0, MAX) + "…" : raw;

// 点击切换
const MAX = 40;
const showText = raw.length > MAX ? raw.slice(0, MAX) + "…" : raw;
```

**修改后**：
```js
const truncate = (raw, max = 40) => raw.length > max ? raw.slice(0, max) + "…" : raw;
// 两处均改为: const showText = truncate(raw);
```

**原因**：同一截断逻辑出现两次，且写法不一致（一个用 `needCut` 变量，一个用内联三元），统一后更简洁。

### 2.3 `starsStr(rating)` — 提取星级字符串

**修改前**（`renderBooks` 卡片和 `exportWeek` 摘要各一份）：
```js
// renderBooks 中
const stars = "★".repeat(rating) + "☆".repeat(5 - rating);

// exportWeek 中
const stars = "★".repeat(b.rating || 0) + "☆".repeat(5 - (b.rating || 0));
```

**修改后**：
```js
const starsStr = (rating) => "★".repeat(rating) + "☆".repeat(5 - rating);
// 两处均改为: starsStr(rating) / starsStr(b.rating || 0)
```

**原因**：相同的星级渲染逻辑，统一为单一来源。

### 2.4 `downloadBlob(fname, text)` — 提取 Blob 下载逻辑

**修改前**（`downloadOrSave` 和 `shareLastExport` 各一份）：
```js
// downloadOrSave 中（3 行）
const blob = new Blob([text], { type: "application/json" });
const url = URL.createObjectURL(blob);
const a = document.createElement("a"); a.href = url; a.download = fname;
document.body.appendChild(a); a.click(); document.body.removeChild(a);
setTimeout(() => URL.revokeObjectURL(url), 1000);

// shareLastExport 中（完全相同的 5 行）
const blob = new Blob([text], { type: "application/json" });
const url = URL.createObjectURL(blob);
const a = document.createElement("a"); a.href = url; a.download = fname;
document.body.appendChild(a); a.click(); document.body.removeChild(a);
setTimeout(() => URL.revokeObjectURL(url), 1000);
```

**修改后**：
```js
function downloadBlob(fname, text) {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = fname;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
// 两处均改为: downloadBlob(fname, text);
```

**原因**：完全相同的 5 行 Blob 下载代码出现两次，提取为公共函数。

### 2.5 `enterDelMode()` / `exitDelMode()` — 提取删除模式切换

**修改前**（`openBook` 和 `openSkill` 各两份，共 4 处）：
```js
// openBook 中
$("#bk-del").onclick = () => { const v = $("#app .view"); if (v) v.classList.add("delmode"); };
$("#bk-del-cancel").onclick = () => { const v = $("#app .view"); if (v) v.classList.remove("delmode"); };

// openSkill 中（完全相同）
$("#sk-del").onclick = () => { const v = $("#app .view"); if (v) v.classList.add("delmode"); };
$("#sk-del-cancel").onclick = () => { const v = $("#app .view"); if (v) v.classList.remove("delmode"); };
```

**修改后**：
```js
const enterDelMode = () => { const v = $("#app .view"); if (v) v.classList.add("delmode"); };
const exitDelMode = () => { const v = $("#app .view"); if (v) v.classList.remove("delmode"); };
// openBook: $("#bk-del").onclick = enterDelMode; $("#bk-del-cancel").onclick = exitDelMode;
// openSkill: $("#sk-del").onclick = enterDelMode; $("#sk-del-cancel").onclick = exitDelMode;
```

**原因**：4 处完全相同的 DOM 操作，提取后可直接作为 onclick 回调引用。

### 2.6 `dateForDowInWeek` 复用 `weekRange`

**修改前**（两处独立计算"周一"日期）：
```js
// dateForDowInWeek 中
const cur = d.getDay();
const toMon = (cur === 0 ? -6 : 1 - cur);
const monday = new Date(d); monday.setDate(d.getDate() + toMon);

// weekRange 中
const cur = d.getDay();
const toMon = (cur === 0 ? -6 : 1 - cur);
const mon = new Date(d); mon.setDate(d.getDate() + toMon);
```

**修改后**：
```js
function dateForDowInWeek(refKey, dow) {
  const wk = weekRange(refKey);  // 复用已有函数
  const target = new Date(wk.start);
  target.setDate(wk.start.getDate() + (dow === 0 ? 6 : dow - 1));
  return target;
}
```

**原因**：`weekRange()` 已封装了"计算包含某日期的周一"逻辑，`dateForDowInWeek` 重复实现了同一计算。

---

## 三、消除冗余逻辑

### 3.1 移除 `buildExcerptPool` 中多余的 `Array.isArray` 检查

**修改前**：
```js
(Array.isArray(ex.cn) ? ex.cn : []).forEach(...)
(Array.isArray(ex.en) ? ex.en : []).forEach(...)
```

**修改后**：
```js
ex.cn.forEach(...)
ex.en.forEach(...)
```

**原因**：`getExcerpts()` 的默认值是 `{ cn: [], en: [] }`，`load()` 在解析失败时也返回此默认值，`cn` 和 `en` 始终是数组，防御性检查冗余。

### 3.2 移除 `renderHome` 中多余的 `Array.isArray` 检查

**修改前**：
```js
const exTotal = (Array.isArray(ex.cn) ? ex.cn.length : 0) + (Array.isArray(ex.en) ? ex.en.length : 0);
```

**修改后**：
```js
const exTotal = ex.cn.length + ex.en.length;
```

**原因**：同上，`getExcerpts()` 保证返回数组。

### 3.3 移除 `renderExcerpts` 中多余的 `Array.isArray` 检查

**修改前**：
```js
const list = (Array.isArray(data[exLang]) ? data[exLang] : []);
```

**修改后**：
```js
const list = data[exLang] || [];
```

**原因**：同上，简化防御性代码。

---

## 四、修复不一致

### 4.1 CSS `--font-serif` → `--font-display`

| 位置 | 修改前 | 修改后 | 原因 |
|------|--------|--------|------|
| `style.css` 行 161 | `font-family: var(--font-serif);` | `font-family: var(--font-display);` | `--font-serif` 未在 `:root` 中定义，应为 `--font-display`（与 `h1-h4` 一致） |

### 4.2 CSS `.fit-item` 规则合并

**修改前**（两处分散定义）：
```css
/* 健身区域 */
.fit-item { display: flex; gap: 14px; ... border: 1px solid var(--line); }

/* 健身：编辑按钮 + 条目打卡区域 */
.fit-item { cursor: pointer; }
```

**修改后**（合并为一处）：
```css
.fit-item { display: flex; gap: 14px; ... border: 1px solid var(--line); cursor: pointer; }
```

**原因**：同一选择器在两处定义，合并提高可维护性。

### 4.3 `index.html` meta description 更新

**修改前**：
```html
<meta name="description" content="每日复盘、健身、英语学习、科技经济金融新闻简报与学习计划打卡" />
```

**修改后**：
```html
<meta name="description" content="每日复盘、健身、摘抄、读后感、学习打卡与新闻简报" />
```

**原因**：英语模块已删除，描述需反映当前功能。

### 4.4 `app.js` 顶部注释更新

**修改前**：
```js
// 路由 / 状态(localStorage) / 六大视图 / 日历 / 句子比对 / 艾宾浩斯 / 新闻简报
```

**修改后**：
```js
// 路由 / 状态(localStorage) / 视图渲染 / 日历 / 新闻简报 / 摘抄 / 周复盘
```

**原因**：原注释引用已删除的"句子比对""艾宾浩斯"功能，且视图数量不止六个。

---

## 五、汇总

| 类别 | 修改数 | 净减行数(约) |
|------|--------|-------------|
| 删除死 CSS | 14 条规则 + 1 个 keyframe | ~70 行 |
| 提取公共函数 | 6 个（heroIdx / truncate / starsStr / downloadBlob / enterDelMode / exitDelMode） | ~30 行 |
| 消除冗余逻辑 | 3 处 Array.isArray 简化 | ~5 行 |
| 复用已有函数 | 1 处（dateForDowInWeek 复用 weekRange） | ~3 行 |
| 修复不一致 | 4 处（--font-serif / .fit-item 合并 / meta description / 顶部注释） | 0 行（修正性改动） |
| 删除无效属性 | 1 处（aria="next"） | 0 行 |
| **合计** | **29 处修改** | **~108 行净减** |
