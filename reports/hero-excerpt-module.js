/* ============================================================
   首页摘抄 hero 呈现模块 — 完整代码（提取自 www/assets/js/app.js）
   说明：以下代码是 app.js 内部 IIFE 的片段，依赖文件顶部的
   $ / $$ / esc / load / save / getExcerpts / LS 等定义。
   三条铁律：读写分离 / Map 去重 / 300ms 防抖（本模块全部满足）。
   交互定稿：点击直接换一条（单段式，无展开状态机），CSS 2 行 line-clamp 截断。
   ============================================================ */

/* ---------- 依赖的公共工具（app.js 顶部，约 L137-140） ---------- */
// 供 heroContent 使用；仅空白归一化，不截断（截断交由 CSS line-clamp）
const normText = (s) => (s || "").replace(/\s+/g, " ").trim();

/* ---------- 首页 hero 摘抄模块（app.js L267-412） ---------- */
let tapLock = false;

// 构建去重后的摘抄池（按 id 去重；cn 先入池、en 后入池覆盖，同 id 仅保留后写入的 en；lang 权威在后）
function buildExcerptPool() {
  const ex = getExcerpts();
  const poolMap = new Map();
  [["cn", ex.cn], ["en", ex.en]].forEach(([lang, arr]) => {
    arr.forEach((x) => {
      if (x.text && x.text.trim() && x.id) poolMap.set(x.id, { ...x, lang });
    });
  });
  return Array.from(poolMap.values());
}

// 读取并校验当前 hero 摘抄索引（不修改索引）
function heroIdx(pool) {
  let idx = load(LS.heroExcerptIdx, 0);
  if (typeof idx !== "number" || isNaN(idx) || idx < 0 || idx >= pool.length) idx = 0;
  return idx;
}

// 只读取当前索引对应的摘抄，不修改索引
function getCurrentExcerpt() {
  const pool = buildExcerptPool();
  if (!pool.length) return null;
  return pool[heroIdx(pool)];
}

// 仅步进索引并返回下一摘抄（无摘抄时返回 null）
function stepExcerptIndex() {
  const pool = buildExcerptPool();
  if (!pool.length) return null;
  const next = (heroIdx(pool) + 1) % pool.length;
  save(LS.heroExcerptIdx, next);
  return pool[next];
}

// 只归一化、不截断、不做 HTML 转义；转义由渲染层 esc() 负责，视觉截断由 .ex-quote 的 line-clamp 负责
const heroContent = (pick) => normText(pick.text);

function renderHome() {
  const tk = todayKey();
  const notes = getNotes()[tk] || {};
  const studyToday = getStudy()[tk] || {};
  const goals = getStudyGoals();
  const totalGoals = goals.length;
  const doneGoals = goals.filter((g) => studyToday[g.id]).length;
  const newsToday = getNews()[tk] || (window.WB_NEWS_BRIEFS && window.WB_NEWS_BRIEFS[tk]);

  const tfHome = trainingFor(tk);
  const ckHome = getCheckin()[tk] || [];
  const totalHome = tfHome.day.rest ? 0 : (tfHome.day.items || []).length;
  const doneHome = totalHome ? ckHome.filter((i) => i < totalHome).length : 0;
  const ex = getExcerpts();
  const exTotal = ex.cn.length + ex.en.length;
  // 「今日打卡」聚合：学习打卡 + 健身（不再含英语）
  const ckBits = [`${doneGoals}/${totalGoals} 学习`];
  if (totalHome > 0) ckBits.push(`${doneHome}/${totalHome} 健身`);
  else ckBits.push("健身休");
  const ckDesc = ckBits.join(" · ");
  const ckDone = totalGoals > 0 && doneGoals === totalGoals && (totalHome === 0 || doneHome === totalHome);

  // 4 条聚合提醒（每日复盘 / 今日新闻 / 今日打卡 / 摘抄），与上方 4 个快捷入口对齐
  const rows = [
    { route: "review", icon: ICONS.review, title: "每日复盘", desc: notes.note ? "今日笔记已记录" : "今日尚未写复盘笔记", state: notes.note ? "已完成" : "待完成", ok: !!notes.note },
    { route: "news", icon: ICONS.news, title: "今日新闻", desc: newsToday ? "今日研究简报已生成" : "今日简报未生成", state: newsToday ? "已生成" : "待生成", ok: !!newsToday },
    { route: "study", icon: ICONS.checkin, title: "今日打卡", desc: ckDesc, state: ckDone ? "全部完成" : (doneGoals > 0 || doneHome > 0 ? "进行中" : "待打卡"), ok: ckDone },
    { route: "excerpts", icon: ICONS.excerpt, title: "摘抄", desc: exTotal ? `共 ${exTotal} 条（中文 ${ex.cn.length} · 英文 ${ex.en.length}）` : "还没有摘抄", state: exTotal ? "已积累" : "空白", ok: false }
  ];

  const d = new Date();
  const hr = d.getHours();
  const greet = hr < 5 ? "夜深了，先收个尾，注意休息" : hr < 11 ? "早上好，新的一天开始了" : hr < 14 ? "中午好，别忘了吃饭" : hr < 18 ? "下午好，保持节奏" : hr < 22 ? "晚上好，今天过得如何" : "夜深了，简单复盘一下吧";

  // hero：摘抄句展示，CSS 2 行 line-clamp 截断；点击直接换一条（tapLock 300ms 防抖）。
  // 摘抄为空时降级为时间问候。初始化只读取当前摘抄，不步进索引——避免刷新就跳格（读写分离）。
  const pick = getCurrentExcerpt();
  let heroHtml;
  if (pick) {
    const raw = heroContent(pick);
    heroHtml = `<section class="hero compact excerpt-hero" id="hero-ex" role="button" tabindex="0" aria-label="换一条摘抄">
      <div class="date">${esc(fmtFull(d))}</div>
      <div class="ex-quote" data-id="${esc(pick.id)}" data-lang="${pick.lang}"><span class="ex-quote-text">${esc(raw)}</span></div>
    </section>`;
  } else {
    heroHtml = `<section class="hero compact">
      <div class="date">${esc(fmtFull(d))}</div>
      <h1>${esc(greet)}</h1>
    </section>`;
  }

  const reminder = `
    <section class="card">
      <div class="page-head" style="margin-bottom:14px">
        <div class="eyebrow">Daily Reminder</div>
        <h1 style="font-size:24px">今日进度提醒</h1>
      </div>
      <div class="reminder">
        ${rows.map((r) => `
          <a class="reminder-row" href="#/${r.route}">
            <span class="reminder-ico">${r.icon}</span>
            <span class="reminder-body"><strong>${r.title}</strong><span>${esc(r.desc)}</span></span>
            <span class="state chip ${r.ok ? "good" : "warn"}">${r.state}</span>
          </a>`).join("")}
      </div>
    </section>`;

  app().innerHTML = `<div class="view">${heroHtml}${reminder}</div>`;

  // hero 交互：点击直接换一条，tapLock 300ms 防抖；CSS 2 行 line-clamp 截断由样式负责，无展开状态机
  const heroEl = $("#hero-ex");
  if (heroEl) {
    const onTap = () => {
      if (tapLock) return;            // 防抖：300ms 内只执行一次
      tapLock = true;
      setTimeout(() => { tapLock = false; }, 300);

      const q = heroEl.querySelector(".ex-quote");
      const t = heroEl.querySelector(".ex-quote-text");
      if (!q || !t) return;
      const np = stepExcerptIndex(); // 步进并直接拿下一摘抄（仅在点击时步进，初始化不走此路径）
      if (np) {
        const raw = heroContent(np);
        q.dataset.id = np.id; q.dataset.lang = np.lang;
        if (t.textContent !== raw) t.textContent = raw;
        q.classList.remove("flash"); void q.offsetWidth; q.classList.add("flash");
      }
    };
    heroEl.addEventListener("click", onTap);
    heroEl.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTap(); } });
  }
}
