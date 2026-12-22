// ============================================================
//  工作台：90 天檢核、工作節奏、KPI 定義卡、資本門警戒、詞彙與例外、4 張表單
//  資料只寫入這台裝置瀏覽器的 localStorage；本檔沒有任何對外連線。
//  計算公式在 rules.js。
// ============================================================
(function () {
"use strict";
const R = window.RULES, KEY = "htsp-it-notes-work-v1", APP = "htsp-it-notes";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const MAXLEN = 2000, MAXROW = 500, MAXDOC = 100;

window.WORK_TABS = [
  { k: "today", t: "今天", d: "" },
  { k: "plan", t: "90 天檢核", d: "30／60／90 天要完成的事，填起算日就算出期限" },
  { k: "rhythm", t: "工作節奏", d: "每週自檢、每月對帳、每季檢討，逐期打勾" },
  { k: "kpi", t: "KPI 定義卡", d: "分子、分母、排除條件與截止日，自動算達成率" },
  { k: "budget", t: "資本門警戒", d: "28% 亮黃燈、超過 30% 亮紅燈，可先試算再採購" },
  { k: "terms", t: "詞彙與例外", d: "登記通用詞彙，以及還沒有人決定的例外" },
  { k: "forms", t: "4 張表單", d: "需求分流、小步驗證、AI 上線前檢核、月度成效" },
  { k: "data", t: "備份", d: "" }
];

/* ============================== 欄位定義 ============================== */
const F = (k, t, o = {}) => ({ k, t, ...o });
const opt = (...a) => a.map(x => Array.isArray(x) ? x : [x, x]);
const SCOPES = opt("", ["S1", "S1 優化工作條件"], ["S2", "S2 人才培訓"], ["S3", "S3 智慧醫療"], ["S4", "S4 社會責任與永續"]);
const KPI = [
  F("name", "KPI 名稱", { w: 2 }), F("scope", "計畫範疇", { o: SCOPES }), F("cls", "指標類型", { o: opt("", ["MOP", "MOP 執行量"], ["MOE", "MOE 真實成效"]) }),
  F("numer", "分子怎麼算", { area: 1, w: 2 }), F("denom", "分母怎麼算", { area: 1, w: 2 }),
  F("excl", "排除條件", { area: 1, w: 2 }), F("cutoff", "統計截止日", { type: "date" }), F("unit", "單位"),
  F("direction", "目標方向", { o: opt(["up", "越高越好"], ["down", "越低越好"]) }), F("baseline", "基準線", { n: 1 }), F("target", "目標值", { n: 1 }), F("actual", "本期實績", { n: 1 }),
  F("period", "期別", { ph: "例：2027-Q1" }), F("owner", "負責單位", { ph: "填單位，不填人名" }), F("source", "資料來源", { ph: "例：社區組月報匯出檔" }),
  F("pub", "是否對外公開", { o: opt("", "是", "否", "待確認") }), F("status", "驗算狀態", { o: opt(["pending", "待驗算"], ["accepted", "已驗算"]) }), F("note", "干擾因子與備註", { area: 1, w: 2 })
];
const BUD = [F("item", "項目", { w: 2 }), F("kind", "類別", { o: opt("資本門", "經常門") }), F("amt", "金額（元）", { n: 1 }), F("st", "狀態", { o: opt("規劃中", "已簽核", "已支用") })];
const TERM = [
  F("zh", "詞"), F("ctx", "用在哪個情境", { o: opt("", "社區活動", "臨床追蹤", "計畫管考", "跨情境共用") }), F("def", "定義", { area: 1, w: 2 }),
  F("not", "不等於", { w: 2, ph: "例：收案不等於篩檢完成" }), F("owner", "由誰確認", { ph: "填單位或職稱" }), F("st", "狀態", { o: opt("草稿", "已確認") })
];
const CASE = [
  F("what", "發生了什麼", { area: 1, w: 2 }), F("term", "影響哪個詞或 KPI"), F("owner", "由誰決定", { ph: "填單位或職稱" }),
  F("rule", "決定後的規則", { area: 1, w: 2 }), F("due", "希望決定的日期", { type: "date" }), F("st", "狀態", { o: opt("未決", "已決定") })
];
const LISTS = { kpis: { f: KPI, name: "KPI 定義卡", head: x => x.name || "未命名 KPI" }, terms: { f: TERM, name: "詞彙", head: x => x.zh || "未命名詞彙" }, cases: { f: CASE, name: "例外案例", head: x => x.what || "未填寫的例外" }, budget: { f: BUD, name: "經費明細" } };

const ST = opt("未檢", "合格", "不合格", "不適用");
const FORMS = {
  f1: { t: "需求分流判斷表", d: "先分清楚：固定程式、固定流程、AI 輔助，還是人來決定。", land: 1,
    rows: [F("need", "需求名稱"), F("pain", "痛點與頻率", { area: 1 }), F("fixed", "規則固定嗎", { o: opt("", "是", "否") }), F("pii", "含個資嗎", { o: opt("", "否", "是", "視情況") }),
      F("route", "分流結果", { o: opt("", ["Function", "Function 固定程式"], ["Workflow", "Workflow 固定流程"], ["AI", "AI 輔助（附出處）"], ["Human", "人決定"]) }), F("tech", "建議元件"), F("check", "人工覆核點", { area: 1 })],
    sample: [
      { need: "資本門佔比計算", pain: "每月人工核對，容易算錯", fixed: "是", pii: "否", route: "Function", tech: "SQL／Python", check: "每月結帳時由承辦確認" },
      { need: "每週逾期填報提醒", pain: "逐一私訊各科室", fixed: "是", pii: "否", route: "Workflow", tech: "排程腳本＋通知", check: "只提醒、不改資料" },
      { need: "核定計畫書條文快查", pain: "找一項指標的出處很花時間", fixed: "否", pii: "否", route: "AI", tech: "附出處文件檢索（擴充版）", check: "逐字核對引用原文" },
      { need: "臨床診斷、經費流用", pain: "高風險決策", fixed: "否", pii: "視情況", route: "Human", tech: "只提供彙總參考表", check: "由權責人員簽核" }] },
  f2: { t: "小步驗證檢核與驗收表", d: "開始前確認四件事，結束時由第一線同仁實測，再決定要不要繼續。",
    fields: [F("need", "驗證的需求", { w: 2 }), F("unit", "參與單位"), F("goal", "唯一的量化目標", { w: 2, ph: "例：單次報表整理時間" }), F("from", "現況值", { n: 1 }), F("to", "目標值", { n: 1 }), F("real", "實測值", { n: 1 })],
    checks: [["開始前：任一項沒過就延後", [
      ["a1", "資料使用範圍與保密約定已確認"], ["a2", "已備妥核准使用、以代號取代姓名的樣本，或完整格式的模擬資料"], ["a3", "一位能拍板的單位代表同意參與開始與驗收"], ["a4", "只鎖定一個量化目標"]]],
    ["結束時：由第一線同仁實測", [
      ["b1", "第一線使用者（非工程師、非廠商）親自完成一輪操作"], ["b2", "達到量化目標，而且沒有增加重複登打"], ["b3", "個資檢查與權限隔離測試都通過"]]]],
    tail: [F("verdict", "驗收結果", { o: opt("", "進入試營運（Go）", "限期修正後再測（Refactor）", "停止並封存紀錄（No-Go）") }), F("vdate", "決定日期", { type: "date" }), F("why", "理由與下一步", { area: 1, w: 2 })],
    sample: { need: "社區篩檢月報自動彙整（範例）", unit: "社區組", goal: "單次報表整理時間（分鐘）", from: "120", to: "30", real: "45", a1: "Y", a2: "Y", a3: "Y", a4: "Y", b1: "Y", b2: "", b3: "Y", verdict: "限期修正後再測（Refactor）", why: "還差 15 分鐘，卡在欄位名稱不一致；先和社區組統一欄位再測一次。" } },
  f3: { t: "生成式 AI 上線前檢核表", d: "前 6 項是依衛福部指引精神整理的自訂檢核，不是指引原文；後 4 項是技術與維運檢核。",
    fields: [F("tool", "工具名稱與版本", { w: 2 }), F("use", "用途與使用單位", { w: 2 }), F("risk", "是否涉及臨床判斷或病人溝通", { o: opt("", "否", "是") }), F("rdate", "檢核日期", { type: "date" })],
    status: [
      ["c1", "輸入的資料都經過核准", "資料已分級，輸入欄位有白名單"], ["c2", "AI 回覆標示不是診斷", "畫面標示「僅供輔助，不是醫療診斷」"],
      ["c3", "引用的內容都查證過", "每個答案附出處與頁碼，抽查原文"], ["c4", "有 AI 參與就說明", "AI 產出有標示；對民眾互動時主動揭露"],
      ["c5", "發布前有人工審核", "寫入資料或對外發布前要有人確認"], ["c6", "由專業人員負最終責任", "留下覆核者職稱與時間紀錄"],
      ["d1", "壞資料反向測試", "錯誤格式確實被拒收"], ["d2", "標準題庫評測", "通過事先訂好的門檻，誘答題會拒答"],
      ["d3", "個資輔助掃描", "掃描沒有命中，並由人抽查；掃描認不出姓名與檢驗值"], ["d4", "版本紀錄與降版演練", "能退回上一版，文件已更新"]],
    tail: [F("result", "放行結果", { o: opt("", "放行", "修正後再檢", "不放行") }), F("note", "未通過項目與改善期限", { area: 1, w: 2 })] },
  f4: { t: "月度成效評估表", d: "執行量與真實成效分開看，先寫干擾因子，再提處置建議。", land: 1,
    fields: [F("month", "評估月份", { type: "month" }), F("snap", "資料快照代號", { ph: "例：snap-2027-03-31" }), F("by", "抽樣驗算人（填職稱）")],
    rows: [F("item", "項目"), F("cls", "類型", { o: opt("", "MOP", "MOE", "治理") }), F("direction", "方向", { o: opt(["up", "越高越好"], ["down", "越低越好"]) }), F("baseline", "基準線", { n: 1 }), F("target", "本月目標", { n: 1 }), F("actual", "本月實績", { n: 1 }),
      F("conf", "干擾因子", { area: 1 }), F("active", "週使用率 %", { n: 1 }), F("act", "處置建議", { o: opt("", "續推", "追根因", "限期修正", "替代方案", "停止") })],
    tail: [F("whys", "關鍵異常的根因，以及已經補上的防線", { area: 1, w: 2 }), F("ask", "需要主管決定的選項與風險", { area: 1, w: 2 })],
    sample: [
      { item: "單次報表整理時間（分鐘）", cls: "MOE", direction: "down", baseline: "120", target: "30", actual: "45", conf: "本月表單欄位減少 3 個，不全是自動化的效果", active: "80", act: "續推" },
      { item: "工具教學場次", cls: "MOP", direction: "up", baseline: "", target: "4", actual: "4", conf: "", active: "", act: "續推" },
      { item: "有效收案達標率（%）", cls: "MOE", direction: "up", baseline: "", target: "70", actual: "60", conf: "3 月有一人轉院結案", active: "", act: "追根因" }] }
};
const formFields = f => [...(f.fields || []), ...(f.tail || []), ...(f.checks || []).flatMap(c => c[1].map(([k, t]) => F(k, t, { bool: 1 }))), ...(f.status || []).flatMap(([k, t]) => [F(k, t, { o: ST }), F(k + "n", t + "：證據")])];

const PLAN = [
  { d: [1, 30], t: "第 1–30 天｜盤點與對齊", i: [
    ["p11", "拜會計畫主持人、執行祕書、社區與採購窗口、資訊室，確認彙報對象與系統邊界"],
    ["p12", "讀完核定計畫書，列出全部 KPI，標出分子、分母或截止日不清楚的項目"],
    ["p13", "完成通用詞彙表初稿，收集 10 個以上現場例外"],
    ["p14", "和資訊室確認第一批離峰匯出檔的欄位、時間與存放位置"],
    ["p15", "準備隔離的測試環境，只放模擬資料"]] },
  { d: [31, 60], t: "第 31–60 天｜第一版原型", i: [
    ["p21", "用模擬資料，或核准使用的代號資料，建出 1 組核心 KPI 的資料庫原型"],
    ["p22", "寫好匯入檢核：缺欄位、重複鍵、日期超出範圍要被拒收"],
    ["p23", "和執行祕書逐項核對計算方式，至少抽 3 個月份人工驗算"],
    ["p24", "交出第一版看板，先給主管與執行祕書兩種畫面"],
    ["p25", "選 1 項重複性高、臨床風險低的行政需求，做需求分流"]] },
  { d: [61, 90], t: "第 61–90 天｜試行與定型", i: [
    ["p31", "視核准情況把匯入改成排程，並設失敗通知"],
    ["p32", "完成一次備份還原演練，記錄花了多久"],
    ["p33", "完成第一個小步驗證，由第一線同仁實測"],
    ["p34", "交出第一份月度成效評估，寫明干擾因子與下一步"],
    ["p35", "交出資料字典、架構圖與一頁操作卡，確認別人能接手"]] }
];
const RHY = {
  W: { t: "每週", s: "約 15 分鐘的技術自檢", i: ["排程匯入是否成功，失敗原因有沒有寫下來", "資料快照是否更新到最近一期", "看板數字和前一週差異過大的項目已查看", "工具錯誤紀錄與使用人數已查看"] },
  M: { t: "每月", s: "約 30 分鐘的跨組對帳", i: ["和執行祕書、社區、採購核對新數字", "待驗算的 KPI 已清空或寫明原因", "資本門佔比已更新", "例外案例表已逐項追到決定者", "月度成效評估表已完成"] },
  Q: { t: "每季", s: "成效檢討與文件更新", i: ["執行量與真實成效並列，寫明干擾因子", "凍結本季資料快照，保存計算程式版本", "備份還原演練一次", "填報平台需要的佐證資料已備齊", "檢討使用率偏低的工具：簡化、替代或停用"] }
};

/* ============================== 狀態 ============================== */
const BLANK = () => ({ v: 1, start: "", plan: {}, rhythm: {}, yellow: "80", kpis: [], budget: { year: "", total: "", rows: [] }, terms: [], cases: [], forms: { f1: [], f2: [], f3: [], f4: [] } });
const str = (v, n = MAXLEN) => (typeof v === "string" || typeof v === "number" ? String(v) : "").slice(0, n);
const obj = x => !!x && typeof x === "object" && !Array.isArray(x);
const isDate = v => { const m = /^(2\d{3})-(\d{2})-(\d{2})$/.exec(v); return !!m && +m[2] >= 1 && new Date(+m[1], m[2] - 1, +m[3]).getMonth() === m[2] - 1; }; // 逐鍵輸入時會先出現 0002 年，不算數
function cleanVal(f, v) {
  v = str(v);
  if (f.bool) return v === "Y" ? "Y" : "";
  if (f.o) { const hit = f.o.find(([a, b]) => a === v || b === v); return hit ? hit[0] : f.o[0][0]; }
  if (f.type === "date") return isDate(v) ? v : "";
  if (f.type === "month") return /^\d{4}-\d{2}$/.test(v) ? v : "";
  return v;
}
const cleanRow = (fs, r) => Object.fromEntries(fs.map(f => [f.k, cleanVal(f, obj(r) ? r[f.k] : "")]));
const cleanRows = (fs, a) => (Array.isArray(a) ? a : []).slice(0, MAXROW).filter(obj).map(r => cleanRow(fs, r));
const cleanDoc = (id, d) => ({ title: str(obj(d) ? d.title : "", 80), data: cleanRow(formFields(FORMS[id]), obj(d) ? d.data : {}), rows: FORMS[id].rows ? cleanRows(FORMS[id].rows, obj(d) ? d.rows : []) : [] });
function clean(x) {
  const s = BLANK(); if (!obj(x)) return s;
  s.start = isDate(str(x.start)) ? x.start : ""; s.yellow = R.num(x.yellow) !== null ? str(x.yellow, 5) : "80";
  const ids = PLAN.flatMap(p => p.i.map(i => i[0]));
  if (obj(x.plan)) for (const k of ids) if (obj(x.plan[k])) s.plan[k] = { done: x.plan[k].done === true, note: str(x.plan[k].note, 300) };
  if (obj(x.rhythm)) for (const k of Object.keys(x.rhythm).slice(0, 5000)) if (/^[WMQ]:\d{4}-[WQ]?\d{1,2}:\d$/.test(k) && x.rhythm[k] === true) s.rhythm[k] = true;
  s.kpis = cleanRows(KPI, x.kpis); s.terms = cleanRows(TERM, x.terms); s.cases = cleanRows(CASE, x.cases);
  if (obj(x.budget)) s.budget = { year: str(x.budget.year, 20), total: str(x.budget.total, 20), rows: cleanRows(BUD, x.budget.rows) };
  if (obj(x.forms)) for (const id in FORMS) s.forms[id] = (Array.isArray(x.forms[id]) ? x.forms[id] : []).slice(0, MAXDOC).map(d => cleanDoc(id, d));
  return s;
}
let S, saveOk = true;
const load = () => {
  let raw = null; try { raw = localStorage.getItem(KEY); } catch (e) { /* 不允許儲存 */ }
  try { S = clean(JSON.parse(raw || "{}")); } catch (e) { S = BLANK(); try { localStorage.setItem(KEY + "-damaged", raw); } catch (_) { /* 沒有空間另存 */ } } // 讀不懂的舊資料先另存，不直接蓋掉
};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); saveOk = true; } catch (e) { saveOk = false; say("這台裝置的瀏覽器不允許儲存，離開頁面後內容會消失。請先匯出備份。", true); } };
load();
const done = msg => saveOk ? say(msg) : say("內容已載入畫面，但瀏覽器空間不足或不允許儲存，關閉頁面就會消失。請先匯出備份。", true);
const full = (a, max, add = 1) => a.length + add > max && (say(`最多 ${max} 筆，沒有新增。請先匯出並整理舊資料。`, true), true);

/* ============================== 小工具 ============================== */
const pad = n => String(n).padStart(2, "0");
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (s, n) => { const [y, m, d] = s.split("-").map(Number); return ymd(new Date(y, m - 1, d + n)); };
function weekKey(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7)); const y = t.getUTCFullYear(); return `${y}-W${pad(Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7))}`; }
const perKey = (p, back = 0) => { const n = new Date(); if (p === "W") return weekKey(new Date(n.getFullYear(), n.getMonth(), n.getDate() - 7 * back)); const m = new Date(n.getFullYear(), n.getMonth() - back * (p === "Q" ? 3 : 1), 1); return p === "M" ? `${m.getFullYear()}-${pad(m.getMonth() + 1)}` : `${m.getFullYear()}-Q${Math.floor(m.getMonth() / 3) + 1}`; };
const perLabel = (p, k) => p === "W" ? k.replace("-W", " 年第 ") + " 週" : p === "M" ? k.replace("-", " 年 ") + " 月" : k.replace("-Q", " 年第 ") + " 季";
const pct = (r, d = 1) => r === null ? "—" : (r * 100).toFixed(d) + "%";
// 四捨五入後看起來剛好等於門檻時，多給幾位小數，避免「30.00% 紅燈」這種看似矛盾的畫面
const capPct = p => { for (let d = 2; d < 7; d++) { const s = p.toFixed(d); if (![28, 30].includes(+s) || Math.abs(+s - p) < 1e-9) return s + "%"; } return p.toFixed(7) + "%"; };
const LIGHT = { green: "綠燈", yellow: "黃燈", red: "紅燈", none: "未計算" };
const lamp = l => `<span class="lamp ${l}">${LIGHT[l]}</span>`;
const yel = () => { const y = R.num(S.yellow); return y !== null && y > 0 && y < 100 ? y : 80; };
const money = n => n === null ? "—" : Math.round(n).toLocaleString("zh-TW") + " 元";
const at = p => p.split(".").reduce((o, k) => o?.[k], S);
const put = (p, v) => { const a = p.split("."), k = a.pop(); a.reduce((o, x) => o[x], S)[k] = v; };
let toastT = 0;
function say(msg, bad) { const t = $("#wkSay"); if (!t) return; t.textContent = msg; t.className = "wk-say on" + (bad ? " bad" : ""); clearTimeout(toastT); toastT = setTimeout(() => t.className = "wk-say", bad ? 9000 : 3500); }
function download(name, text, type) { const a = document.createElement("a"), u = URL.createObjectURL(new Blob([text], { type })); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
const PII = `<p class="notice" role="note"><b>不可輸入病人資料。</b>姓名、身分證號、病歷號、電話、檢驗值都不要填；人員請填單位或職稱。內容只存在這台裝置的瀏覽器，不會上傳，換裝置前請先匯出。</p>`;

function field(f, path, v) {
  const id = "i-" + path.replace(/\./g, "-"), w = f.w ? " w2" : "";
  if (f.bool) return `<label class="wk-ck"><input type="checkbox" id="${id}" data-b="${path}" ${v === "Y" ? "checked" : ""}><span>${esc(f.t)}</span></label>`;
  const a = `id="${id}" data-b="${path}"`;
  const ctl = f.o ? `<select ${a}>${f.o.map(([x, y]) => `<option value="${esc(x)}" ${x === v ? "selected" : ""}>${esc(y || "請選擇")}</option>`).join("")}</select>`
    : f.area ? `<textarea ${a} rows="2" maxlength="${f.max || MAXLEN}" placeholder="${esc(f.ph || "")}">${esc(v)}</textarea>`
    : `<input type="${f.type || "text"}" ${a} ${f.type === "date" ? 'max="9999-12-31"' : f.type === "month" ? 'max="9999-12"' : ""} ${f.n ? 'inputmode="decimal" class="num"' : ""} maxlength="${f.max || MAXLEN}" placeholder="${esc(f.ph || "")}" value="${esc(v)}">`;
  return `<div class="wk-f${w}"><label for="${id}">${esc(f.t)}</label>${ctl}</div>`;
}
const cells = (fs, path, row, extra) => fs.map(f => `<td data-l="${esc(f.t)}">${field({ ...f, w: 0 }, `${path}.${f.k}`, row[f.k])}</td>`).join("") + (extra || "");
function table(fs, path, rows, extraHead, extraCell) {
  if (!rows.length) return `<p class="wk-empty">還沒有資料。按「新增一列」開始，或載入範例看看填法。</p>`;
  return `<div class="wk-scroll"><table class="wk-t"><thead><tr>${fs.map(f => `<th>${esc(f.t)}</th>`).join("")}${extraHead ? `<th>${extraHead}</th>` : ""}<th><span class="sr">操作</span></th></tr></thead><tbody>${rows.map((r, i) =>
    `<tr>${cells(fs, `${path}.${i}`, r, extraCell ? `<td data-l="${extraHead}">${extraCell(i)}</td>` : "")}<td><button type="button" class="btn small ghost" data-w="del" data-p="${path}" data-i="${i}">刪除</button></td></tr>`).join("")}</tbody></table></div>`;
}
const bar = (key, n) => `<div class="wk-bar"><button type="button" class="btn primary" data-w="add" data-p="${key}">新增${key === "budget" ? "一列" : key === "kpis" ? " KPI 定義卡" : LISTS[key].name}</button>
  <button type="button" class="btn" data-w="csvOut" data-p="${key}" ${n ? "" : "disabled"}>匯出 CSV</button><button type="button" class="btn" data-w="csvIn" data-p="${key}">匯入 CSV</button>
  <button type="button" class="btn ghost" data-w="sample" data-p="${key}">載入範例</button></div>`;

/* ============================== 各頁 ============================== */
const planCount = () => { const ids = PLAN.flatMap(p => p.i); return [ids.filter(i => S.plan[i[0]]?.done).length, ids.length]; };
const V = {};
V.today = () => {
  const todo = [], add = (k, t, d) => todo.push(`<li><a href="#work/${k}"><b>${esc(t)}</b><span class="dim">${esc(d)}</span></a></li>`);
  const now = ymd(new Date());
  if (!isDate(S.start)) add("plan", "填起算日", "填好後，90 天檢核會算出每一段的期限");
  else PLAN.forEach(p => { const left = p.i.filter(i => !S.plan[i[0]]?.done).length, end = addDays(S.start, p.d[1] - 1); if (left && addDays(S.start, p.d[0] - 1) <= now) add("plan", p.t, `還有 ${left} 項，期限 ${end}${end < now ? "，已超過" : ""}`); });
  for (const p in RHY) { const k = perKey(p), left = RHY[p].i.filter((_, i) => !S.rhythm[`${p}:${k}:${i}`]).length; if (left) add("rhythm", `${RHY[p].t}工作`, `${perLabel(p, k)}還有 ${left} 項`); }
  const reds = S.kpis.filter(k => R.light(R.achieve(k).rate, yel()) === "red").length, pend = S.kpis.filter(k => k.status === "pending").length;
  if (reds) add("kpi", `${reds} 項 KPI 亮紅燈`, "先確認資料，再查執行量與流程");
  if (pend) add("kpi", `${pend} 項 KPI 待驗算`, "抽樣核對原始報表後，改成已驗算");
  const g = budgetIssue() ? {} : gate(); if (budgetIssue()) add("budget", "經費金額看不懂", budgetIssue());
  if (g.level === "red" || g.level === "yellow") add("budget", `資本門佔比 ${capPct(g.pct)}`, g.level === "red" ? "已超過 30%，先停下新的資本門採購" : "已到 28% 警戒，新增採購前先試算");
  const open = S.cases.filter(c => c.st === "未決").length; if (open) add("terms", `${open} 個例外還沒決定`, "帶到下一次對帳會，請權責單位決定");
  const [a, b] = planCount();
  return `<h1>今天要做什麼</h1><p class="dim">這一頁把各分頁裡還沒完成的事集中起來。90 天檢核已完成 ${a}／${b} 項。</p>
  ${todo.length ? `<ul class="wk-todo">${todo.join("")}</ul>` : `<p class="wk-empty">目前沒有待辦。</p>`}`;
};
const planRange = p => isDate(S.start) ? `${addDays(S.start, p.d[0] - 1)} 至 ${addDays(S.start, p.d[1] - 1)} · ` : "";
V.plan = () => `<h1>90 天檢核</h1>${PII}
  <div class="wk-inline">${field(F("start", "起算日", { type: "date" }), "start", S.start)}<p class="dim">項目是自學時整理的建議，實際順序以單位主管安排為準。</p></div>
  ${PLAN.map(p => { const n = p.i.filter(i => S.plan[i[0]]?.done).length; return `<section class="wk-sec"><h2>${esc(p.t)}</h2><p class="dim"><span data-o="plan.${PLAN.indexOf(p)}">${planRange(p)}</span>完成 ${n}／${p.i.length}</p>
    <ul class="wk-list">${p.i.map(([id, t]) => `<li><label class="wk-ck"><input type="checkbox" data-plan="${id}" ${S.plan[id]?.done ? "checked" : ""}><span>${esc(t)}</span></label><input type="text" data-pnote="${id}" maxlength="300" aria-label="備註：${esc(t)}" placeholder="備註" value="${esc(S.plan[id]?.note || "")}"></li>`).join("")}</ul></section>`; }).join("")}
  <div class="wk-bar"><button type="button" class="btn" data-w="print" data-p="plan">列印</button></div>`;
let back = { W: 0, M: 0, Q: 0 };
V.rhythm = () => `<h1>工作節奏</h1><p class="dim">每一期重新打勾。用左右按鈕補看前幾期。</p>
  ${Object.entries(RHY).map(([p, r]) => { const k = perKey(p, back[p]), done = q => r.i.filter((_, i) => S.rhythm[`${p}:${q}:${i}`]).length;
    return `<section class="wk-sec"><h2>${r.t}</h2><p class="dim">${r.s}</p>
    <div class="wk-per"><button type="button" class="btn small" data-w="per" data-p="${p}" data-i="1" aria-label="${r.t}：前一期">←</button><b>${perLabel(p, k)}</b><button type="button" class="btn small" data-w="per" data-p="${p}" data-i="-1" ${back[p] ? "" : "disabled"} aria-label="${r.t}：後一期">→</button><span class="dim">完成 ${done(k)}／${r.i.length}</span></div>
    <ul class="wk-list">${r.i.map((t, i) => `<li><label class="wk-ck"><input type="checkbox" data-rhy="${p}:${k}:${i}" ${S.rhythm[`${p}:${k}:${i}`] ? "checked" : ""}><span>${esc(t)}</span></label></li>`).join("")}</ul></section>`; }).join("")}`;

const kpiOut = i => { const a = R.achieve(S.kpis[i]); return `<b class="wk-big">${pct(a.rate)}</b> ${lamp(R.light(a.rate, yel()))}<span class="dim">${esc(a.how)}</span>`; };
let openCards = new Set();
const cards = (key, sum, out) => S[key].map((x, i) => `<details class="wk-card" data-card="${key}:${i}" ${openCards.has(key + ":" + i) ? "open" : ""}><summary><b data-o="${key}.${i}.h">${esc(LISTS[key].head(x))}</b><span data-o="${key}.${i}.s">${sum(i)}</span></summary>
  ${out ? `<div class="wk-out" data-o="${key}.${i}.o">${out(i)}</div>` : ""}<div class="wk-grid">${LISTS[key].f.map(f => field(f, `${key}.${i}.${f.k}`, x[f.k])).join("")}</div>
  <div class="wk-bar"><button type="button" class="btn small ghost" data-w="del" data-p="${key}" data-i="${i}">刪除這一筆</button></div></details>`).join("");
const kpiSum = i => { const k = S.kpis[i], a = R.achieve(k); return `${k.cls || "未分類"} · ${pct(a.rate)} ${lamp(R.light(a.rate, yel()))}`; };
V.kpi = () => `<h1>KPI 定義卡與達成率</h1>${PII}
  <p>先把分子、分母、排除條件和截止日寫清楚，數字才有意義。達成率由固定公式計算：有基準線時看「改善了多少」，沒有基準線時看「離目標多近」。</p>
  <div class="wk-inline">${field(F("yellow", "黃燈下限（%）", { n: 1, max: 5 }), "yellow", S.yellow)}<p class="dim">100% 以上綠燈，介於黃燈下限與 100% 之間黃燈，低於下限紅燈。門檻是示意值，請換成院內核定的標準。</p></div>
  ${bar("kpis", S.kpis.length)}${S.kpis.length ? cards("kpis", kpiSum, kpiOut) : `<p class="wk-empty">還沒有 KPI。新增一張，或載入範例看看填法。</p>`}
  ${S.kpis.length ? `<div class="wk-bar"><button type="button" class="btn" data-w="print" data-p="kpis">列印全部定義卡</button></div>` : ""}`;

const budgetIssue = () => { // 看不懂的金額不能當成 0 元，否則會亮出假的綠燈
  const bad = v => String(v).trim() && !(R.num(v) >= 0 && R.num(v) !== null), i = S.budget.rows.findIndex(r => bad(r.amt));
  return bad(S.budget.total) ? "年度總經費看不懂，暫時不計算佔比。請只填數字，單位是元，例如 37500000。"
    : i >= 0 ? `第 ${i + 1} 列的金額看不懂，暫時不計算佔比。請只填數字，單位是元，例如 12000000。` : "";
};
const capSum = kind => S.budget.rows.filter(r => r.kind === kind).reduce((a, r) => a + (R.num(r.amt) || 0), 0);
const gate = (plus = 0) => R.capitalGate(capSum("資本門") + plus, R.num(S.budget.total) || 0);
let whatif = "";
function gateHtml() {
  const issue = budgetIssue(); if (issue) return `<p class="wk-empty bad-t" role="alert">${issue}</p>`;
  const g = gate(), cap = capSum("資本門"), cur = capSum("經常門"), tot = R.num(S.budget.total);
  if (g.pct === null) return `<p class="wk-empty">填入總經費與資本門項目後，這裡會顯示佔比。</p>`;
  const p = R.num(whatif), g2 = p ? gate(p) : null, over = cap + cur - tot;
  const msg = { green: `距離 28% 警戒還有 ${money(g.to28)}。`, yellow: `已到警戒區，距離 30% 還有 ${money(g.to30)}。新增資本門採購前，先和計畫主持人與採購窗口確認。`, red: `超過 30%，多出 ${money(-g.to30)}。先停下新的資本門採購，並準備調整方案或書面說明。` }[g.level];
  const x = v => Math.min(100, v / 40 * 100);
  return `<div class="gate ${g.level}"><b class="wk-big">${capPct(g.pct)}</b> ${lamp(g.level)}<p>${msg}</p>
    <div class="gate-bar" role="img" aria-label="資本門佔比 ${capPct(g.pct)}，警戒 28%，上限 30%"><i style="width:${x(g.pct)}%"></i><span style="left:${x(28)}%"></span><span style="left:${x(30)}%"></span></div>
    <div class="gate-ax"><span style="left:0">0%</span><span style="left:${x(28) - 3}%">28%</span><span style="left:${x(30) + 3}%">30%</span><span style="left:98%">40%</span></div>
    <p class="dim">資本門 ${money(cap)} ÷ 總經費 ${money(tot)}；經常門已列 ${money(cur)}。${over > 0 ? `<b class="bad-t">明細合計比總經費多 ${money(over)}，請檢查。</b>` : `尚未編列 ${money(-over)}。`}</p>
    ${whatif.trim() && (p === null || p < 0) ? `<p class="bad-t">試算金額看不懂，請只填數字，單位是元。</p>` : ""}${g2 && p > 0 ? `<p>如果再買 ${money(p)} 的設備：${capPct(g2.pct)} ${lamp(g2.level)}</p>` : ""}</div>`;
}
V.budget = () => `<h1>資本門佔比警戒</h1>${PII}
  <p>資本門佔比＝資本門金額 ÷ 年度總經費。達到 28% 亮黃燈，超過 30% 亮紅燈；剛好 30% 仍是黃燈。${esc(window.SERIES?.capitalNote || "")}</p>
  <div class="wk-inline">${field(F("year", "年度", { ph: "例：116", max: 20 }), "budget.year", S.budget.year)}${field(F("total", "年度總經費（元）", { n: 1, max: 20 }), "budget.total", S.budget.total)}<div class="wk-f"><label for="whatif">試算：再買一項（元）</label><input id="whatif" class="num" inputmode="decimal" maxlength="20" value="${esc(whatif)}"></div></div>
  <div data-o="gate" aria-live="polite">${gateHtml()}</div>${bar("budget", S.budget.rows.length)}${table(BUD, "budget.rows", S.budget.rows)}`;

V.terms = () => `<h1>詞彙與例外</h1>${PII}
  <section class="wk-sec"><h2>通用詞彙表</h2><p class="dim">同一個詞，社區、臨床、管考可能各有定義。寫下「不等於什麼」，最容易看出分歧。</p>${bar("terms", S.terms.length)}${cards("terms", i => esc(`${S.terms[i].ctx || "未分類"} · ${S.terms[i].st}`)) || `<p class="wk-empty">還沒有詞彙。</p>`}</section>
  <section class="wk-sec"><h2>例外案例登記</h2><p class="dim">還沒決定的例外不要自己補答案，記下由誰決定。描述情況時不要寫出個人資料。</p>${bar("cases", S.cases.length)}${cards("cases", i => esc(`${S.cases[i].term || "未填影響項目"} · ${S.cases[i].st}`)) || `<p class="wk-empty">還沒有例外案例。</p>`}</section>`;

V.forms = () => `<h1>4 張表單</h1><p>每張表單可以存很多份，能列印，也能匯出成檔案交給同事，再由對方匯入。</p>
  <div class="desk">${Object.entries(FORMS).map(([k, f], i) => `<a href="#work/${k}"><b>${i + 1}. ${esc(f.t)}</b><span class="dim">${esc(f.d)}</span><span class="dim">已存 ${S.forms[k].length} 份</span></a>`).join("")}</div>`;
let curDoc = { f1: 0, f2: 0, f3: 0, f4: 0 };
const suggest = r => {
  if (!r.fixed) return "先回答規則是否固定";
  if (r.fixed === "是") return "規則固定：用程式或固定流程，不需要 AI";
  return r.pii === "否" ? "可評估 AI 輔助，要附出處並由人覆核" : "涉及或可能涉及個資：先由人處理，經核准再評估";
};
const rowOut = (id, i) => { const r = S.forms[id][curDoc[id]].rows[i]; if (id === "f1") return esc(suggest(r)); const a = R.achieve(r); return `${pct(a.rate)} ${lamp(R.light(a.rate, yel()))}`; };
function formView(id) {
  const f = FORMS[id], docs = S.forms[id]; curDoc[id] = Math.min(curDoc[id], Math.max(0, docs.length - 1));
  const n = curDoc[id], d = docs[n], P = `forms.${id}.${n}`;
  const g = (fs = []) => fs.length ? `<div class="wk-grid">${fs.map(x => field(x, `${P}.data.${x.k}`, d.data[x.k])).join("")}</div>` : "";
  return `<p class="wk-crumb"><a href="#work/forms">4 張表單</a></p><h1>${esc(f.t)}</h1><p>${esc(f.d)}</p>${PII}
  <div class="wk-bar">${docs.length ? `<label class="wk-pick">目前這一份 <select data-w="pick" data-p="${id}">${docs.map((x, i) => `<option value="${i}" ${i === n ? "selected" : ""}>${i + 1}. ${esc(x.title || "未命名")}</option>`).join("")}</select></label>` : ""}
    <button type="button" class="btn primary" data-w="docNew" data-p="${id}">新增一份</button><button type="button" class="btn" data-w="docIn" data-p="${id}">匯入</button>
    ${docs.length ? `<button type="button" class="btn" data-w="docOut" data-p="${id}">匯出</button><button type="button" class="btn" data-w="print" data-p="${id}">列印</button><button type="button" class="btn ghost" data-w="docDel" data-p="${id}">刪除這一份</button>` : ""}
    ${f.sample ? `<button type="button" class="btn ghost" data-w="docSample" data-p="${id}">載入範例</button>` : ""}</div>
  ${!d ? `<p class="wk-empty">還沒有任何一份。按「新增一份」開始填寫。</p>` : `<div class="wk-paper">${field(F("title", "這一份的名稱", { ph: "例：2027 年 3 月", max: 80 }), `${P}.title`, d.title)}${g(f.fields)}
    ${(f.checks || []).map(([t, it]) => `<h2>${esc(t)}</h2>${it.map(([k, x]) => field(F(k, x, { bool: 1 }), `${P}.data.${k}`, d.data[k])).join("")}`).join("")}
    ${f.status ? `<div class="wk-scroll"><table class="wk-t"><thead><tr><th>檢核項目</th><th>合格標準</th><th>狀態</th><th>證據或備註</th></tr></thead><tbody>${f.status.map(([k, t, s], i) => `<tr><td data-l="檢核項目"><b>${i + 1}. ${esc(t)}</b></td><td data-l="合格標準">${esc(s)}</td><td data-l="狀態">${field(F(k, "狀態", { o: ST }), `${P}.data.${k}`, d.data[k])}</td><td data-l="證據或備註">${field(F(k + "n", "證據或備註"), `${P}.data.${k}n`, d.data[k + "n"])}</td></tr>`).join("")}</tbody></table></div>` : ""}
    ${f.rows ? `${table(f.rows, `${P}.rows`, d.rows, id === "f1" ? "系統提示" : "達成率", i => `<span data-o="${id}.row.${i}">${rowOut(id, i)}</span>`)}<div class="wk-bar"><button type="button" class="btn" data-w="rowAdd" data-p="${id}">新增一列</button><button type="button" class="btn" data-w="rowCsv" data-p="${id}" ${d.rows.length ? "" : "disabled"}>匯出 CSV</button>${id === "f4" && S.kpis.length ? `<button type="button" class="btn" data-w="fromKpi">從 KPI 定義卡帶入</button>` : ""}</div>` : ""}
    ${g(f.tail)}</div>`}`;
}
const damaged = () => { try { return localStorage.getItem(KEY + "-damaged") || ""; } catch (e) { return ""; } };
V.data = () => `<h1>備份與還原</h1><p>工作台的資料只存在這台裝置的這個瀏覽器。清除瀏覽資料、換裝置或用無痕視窗，都會看不到。建議每週匯出一次。</p>
  <div class="wk-bar"><button type="button" class="btn primary" data-w="allOut">匯出全部資料</button><button type="button" class="btn" data-w="allIn">匯入備份檔</button><button type="button" class="btn ghost" data-w="allDel">清除工作台資料</button></div>${damaged() ? `<p class="notice" role="note"><b>有一份讀不懂的舊資料。</b>已另外保留，沒有刪除。<button type="button" class="btn small" data-w="badOut">下載原始內容</button> <button type="button" class="btn small ghost" data-w="badDel">刪除這份舊資料</button></p>` : ""}
  <ul><li>匯出的檔案是 JSON 文字檔，內容沒有加密，請放在院內允許的位置。</li><li>匯入備份會取代目前的工作台資料。備份不含單元的前後測、練習與測驗紀錄，那些也不受影響。</li><li>系統會遮掉看起來像身分證號、手機、病歷號、電子郵件的內容，但認不出姓名、市話、生日、地址或檢驗值，仍要自己把關。</li></ul>`;

/* ============================== 範例 ============================== */
const SAMPLE = {
  kpis: [
    { name: "有效收案數（範例）", scope: "S4", cls: "MOP", numer: "截止日前確認收案、以人去重的人數", denom: "不適用，這是計數", excl: "未取得同意、不符合條件、同一人重複收案", cutoff: "2027-03-31", unit: "人", direction: "up", baseline: "", target: "8", actual: "5", period: "2027-Q1", owner: "社區組", source: "虛構示範資料", pub: "待確認", status: "pending", note: "6 筆收案紀錄，去除 1 筆重複後是 5 人" },
    { name: "有效收案達標率（範例）", scope: "S4", cls: "MOE", numer: "有效收案中，臨床判定達標的人數（3）", denom: "有效收案數（5）", excl: "結案不等於達標，轉院結案不算達標", cutoff: "2027-03-31", unit: "%", direction: "up", baseline: "", target: "70", actual: "60", period: "2027-Q1", owner: "臨床團隊", source: "虛構示範資料", pub: "待確認", status: "pending", note: "人數少，差 1 人就差 20 個百分點" },
    { name: "單次報表整理時間（範例）", scope: "S1", cls: "MOE", numer: "整理一份月報花的分鐘數", denom: "不適用", excl: "首次建檔的那一次", cutoff: "2027-03-31", unit: "分鐘", direction: "down", baseline: "120", target: "30", actual: "45", period: "2027-03", owner: "計畫辦公室", source: "虛構示範資料", pub: "否", status: "accepted", note: "同月表單欄位也減少，不能全算自動化的功勞" }],
  budget: [{ item: "看板主機（範例）", kind: "資本門", amt: "1800000", st: "已簽核" }, { item: "備份設備（範例）", kind: "資本門", amt: "1000000", st: "規劃中" }, { item: "人事與業務費（範例）", kind: "經常門", amt: "6500000", st: "規劃中" }],
  terms: [
    { zh: "篩檢完成", ctx: "社區活動", def: "有一筆篩檢紀錄", not: "收案", owner: "社區組", st: "草稿" },
    { zh: "確認收案", ctx: "臨床追蹤", def: "已同意、符合條件，並由臨床確認", not: "篩檢完成", owner: "臨床團隊", st: "草稿" },
    { zh: "有效收案數", ctx: "計畫管考", def: "統計截止日前確認收案、以人去重的人數", not: "收案紀錄筆數", owner: "執行祕書", st: "草稿" },
    { zh: "結案", ctx: "臨床追蹤", def: "這段追蹤不再進行，一定要有原因：完成、轉院、退出", not: "達標", owner: "臨床團隊", st: "草稿" }],
  cases: [
    { what: "同一人參加兩場篩檢，被確認收案兩次", term: "有效收案數", owner: "執行祕書", rule: "同一計畫年度以人去重，只計一次（教學示意）", due: "", st: "已決定" },
    { what: "收案後逾期未回診", term: "追蹤、結案", owner: "臨床團隊", rule: "", due: "", st: "未決" },
    { what: "中途轉院，這一位還算不算", term: "有效收案數", owner: "執行祕書與臨床團隊", rule: "", due: "", st: "未決" },
    { what: "年底收案、隔年才達標，歸哪一年", term: "達標率", owner: "執行祕書", rule: "", due: "", st: "未決" }]
};

/* ============================== 列印 ============================== */
const pv = (f, v) => f.o ? (f.o.find(o => o[0] === v)?.[1] ?? "") : v;
function printView(p) {
  const tb = (fs, rows, eh, ec) => `<table><thead><tr>${fs.map(f => `<th>${esc(f.t)}</th>`).join("")}${eh ? `<th>${eh}</th>` : ""}</tr></thead><tbody>${rows.map((r, i) => `<tr>${fs.map(f => `<td>${esc(pv(f, r[f.k]))}</td>`).join("")}${ec ? `<td>${ec(i)}</td>` : ""}</tr>`).join("")}</tbody></table>`;
  const dl = (fs, d) => fs?.length ? `<table class="kv"><tbody>${fs.map(f => `<tr><th>${esc(f.t)}</th><td>${esc(pv(f, d[f.k]))}</td></tr>`).join("")}</tbody></table>` : "";
  const box = v => v ? "☑" : "☐";
  if (p === "plan") return `<h1>90 天檢核</h1><p>起算日：${esc(isDate(S.start) ? S.start : "＿＿＿＿")}</p>${PLAN.map(x => `<h2>${esc(x.t)}</h2>${x.i.map(([id, t]) => `<p>${box(S.plan[id]?.done)} ${esc(t)}${S.plan[id]?.note ? `（${esc(S.plan[id].note)}）` : ""}</p>`).join("")}`).join("")}`;
  if (p === "kpis") return `<h1>KPI 定義卡</h1>${S.kpis.map((k, i) => `<section><h2>${esc(k.name || "未命名 KPI")}</h2><p>達成率：${kpiOut(i)}</p>${dl(KPI.slice(1), k)}</section>`).join("")}`;
  const f = FORMS[p], d = S.forms[p][curDoc[p]];
  return `<h1>${esc(f.t)}</h1><p>${esc(d.title)}</p>${dl(f.fields, d.data)}${(f.checks || []).map(([t, it]) => `<h2>${esc(t)}</h2>${it.map(([k, x]) => `<p>${box(d.data[k])} ${esc(x)}</p>`).join("")}`).join("")}
  ${f.status ? `<table><thead><tr><th>檢核項目</th><th>合格標準</th><th>狀態</th><th>證據或備註</th></tr></thead><tbody>${f.status.map(([k, t, s], i) => `<tr><td>${i + 1}. ${esc(t)}</td><td>${esc(s)}</td><td>${esc(d.data[k])}</td><td>${esc(d.data[k + "n"])}</td></tr>`).join("")}</tbody></table>` : ""}
  ${f.rows ? tb(f.rows, d.rows, p === "f1" ? "" : "達成率", p === "f1" ? null : i => rowOut(p, i)) : ""}${dl(f.tail, d.data)}<p class="sig">核定簽名：＿＿＿＿＿＿＿＿　日期：＿＿＿＿＿＿</p>`;
}
function doPrint(p) {
  let a = $("#printArea"); if (!a) { a = document.createElement("div"); a.id = "printArea"; document.body.appendChild(a); }
  a.innerHTML = printView(p) + `<p class="pfoot">個人自學網站產生，非營新醫院官方表單。列印前確認沒有病人資料。</p>`;
  document.body.classList.toggle("p-land", !!FORMS[p]?.land); window.print();
}

/* ============================== 匯入 ============================== */
function pickFile(accept, cb) {
  const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.id = "wkFile"; i.hidden = true; $("#wkFile")?.remove(); document.body.appendChild(i);
  i.addEventListener("change", () => { const f = i.files[0]; i.remove(); if (!f) return; if (f.size > 5e6) return say("檔案超過 5 MB，沒有匯入。", true);
    f.text().then(t => { if (!root || !$("#wk", root)) return; if (stale) { stale = false; load(); openCards.clear(); redraw(); } try { cb(t); } catch (e) { say("匯入失敗：" + (e instanceof SyntaxError ? "檔案格式不正確。" : e.message), true); } }); });
  i.click();
}
function scan(x, where = "") { // 匯入內容逐格檢查個資樣式
  if (typeof x === "string") { const h = R.piiHit(x); if (h) throw new Error(`${where}看起來有${h}，整份沒有匯入。請先移除病人或個人資料。`); }
  else if (Array.isArray(x)) x.forEach((v, i) => scan(v, `${where}第 ${i + 1} 筆，`)); else if (obj(x)) Object.values(x).forEach(v => scan(v, where));
}
const normDate = v => { const m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(v); return m ? `${m[1]}-${pad(m[2])}-${pad(m[3])}` : v; }; // 試算表常把日期改成 2027/3/31
const csvBad = (x, v) => ["kind", "direction"].includes(x.k) && !v ? "沒有填" : !v ? "" : x.o ? (x.o.some(o => o.includes(v)) ? "" : `看不懂：「${v.slice(0, 20)}」。可以填：${x.o.map(o => o[1]).filter(Boolean).join("、")}`)
  : x.type === "date" ? (isDate(v) ? "" : `看不懂：「${v.slice(0, 20)}」。請寫成 2027-03-31`) : "";
function csvImport(key, text) {
  const { f, name } = LISTS[key], raw = R.csvObjects(text);
  const has = f.filter(x => raw[0] && (x.t in raw[0] || x.k in raw[0]));
  if (!raw.length) throw new Error("檔案裡沒有資料列。");
  if (has.length < Math.min(2, f.length)) throw new Error(`欄位名稱對不上。第一列要是「${f.slice(0, 4).map(x => x.t).join("、")}…」，可以先匯出一份當範本。如果檔案是 Excel 存的，請另存成「CSV UTF-8」。`);
  if (raw.length > MAXROW) throw new Error(`超過 ${MAXROW} 筆上限。`);
  const rows = raw.map(r => Object.fromEntries(f.map(x => { const v = r[x.t] ?? r[x.k] ?? ""; return [x.k, x.type === "date" ? normDate(v.trim()) : x.o ? v.trim() : v]; })));
  rows.forEach((r, n) => f.forEach(x => { if (r[x.k].length > MAXLEN) throw new Error(`第 ${n + 1} 筆的「${x.t}」超過 ${MAXLEN} 字。整份沒有匯入，原本的資料不變。`); })); // 先查長度，再逐格檢查樣式
  scan(rows);
  rows.forEach((r, n) => f.forEach(x => { const b = csvBad(x, r[x.k]); if (b) throw new Error(`第 ${n + 1} 筆的「${x.t}」${b}。整份沒有匯入，原本的資料不變。`); })); // 在取代之前擋下
  const old = key === "budget" ? S.budget.rows : S[key];
  if (old.length && !confirm(`匯入會取代目前的 ${old.length} 筆${name}，確定嗎？`)) return;
  const c = cleanRows(f, rows); if (key === "budget") S.budget.rows = c; else S[key] = c;
  save(); redraw(); done(`已匯入 ${c.length} 筆${name}。`);
}
const envelope = (kind, x) => JSON.stringify({ app: APP, kind, v: 1, exported: new Date().toISOString(), ...x }, null, 2);
function readJson(text, kind) { const j = JSON.parse(text.replace(/^\uFEFF/, "")); if (!obj(j) || j.app !== APP || j.kind !== kind) throw new Error(kind === "all" ? "這不是工作台的備份檔。" : "這不是這個網站匯出的表單檔。"); return j; }

/* ============================== 事件 ============================== */
let root = null, tab = "today", stale = false; // stale：另一個分頁改過資料，還沒重新讀取
const redraw = (sel) => { const y = scrollY; W.view(root, tab); scrollTo(0, y); if (sel) $(sel, root)?.focus({ preventScroll: true }); };
function refresh(path) { // 只更新計算結果，不重畫輸入框
  const set = (k, h) => { const e = $(`[data-o="${k}"]`, root); if (e) e.innerHTML = h; };
  const [a, i] = path.split(".");
  if (a === "kpis") { set(`kpis.${i}.h`, esc(LISTS.kpis.head(S.kpis[i]))); set(`kpis.${i}.s`, kpiSum(i)); set(`kpis.${i}.o`, kpiOut(i)); }
  if (a === "start") PLAN.forEach((x, n) => set("plan." + n, planRange(x)));
  if (a === "yellow") S.kpis.forEach((_, n) => refresh("kpis." + n));
  if (a === "terms") { set(`terms.${i}.h`, esc(LISTS.terms.head(S.terms[i]))); set(`terms.${i}.s`, esc(`${S.terms[i].ctx || "未分類"} · ${S.terms[i].st}`)); }
  if (a === "cases") { set(`cases.${i}.h`, esc(LISTS.cases.head(S.cases[i]))); set(`cases.${i}.s`, esc(`${S.cases[i].term || "未填影響項目"} · ${S.cases[i].st}`)); }
  if (a === "budget" || a === "whatif") set("gate", gateHtml());
  if (a === "forms" && FORMS[i].rows) S.forms[i][curDoc[i]].rows.forEach((_, n) => set(`${i}.row.${n}`, rowOut(i, n)));
}
const piiState = new WeakMap();
function onInput(e) {
  const el = e.target; if (!root || !root.contains(el) || !$("#wk", root)) return;
  if (freshen()) return; $("#printArea")?.replaceChildren(); // 內容改了，舊的列印稿就作廢
  const v = el.type === "checkbox" ? el.checked : el.value;
  const hit = typeof v === "string" ? R.piiHit(v) : "";
  let keep = v; // 命中時只遮那一段再存，其他文字照存；逐碼刪除號碼的途中也繼續遮
  if (el.matches("[data-b],[data-pnote]") && typeof v === "string") {
    const tr = R.piiTrack(piiState.get(el) || { v: "", r: [] }, v); piiState.set(el, tr);
    if (tr.r.length) { keep = R.piiApply(v, tr.r); el.setAttribute("aria-invalid", "true"); if (hit) say(`看起來像${hit}，存檔時已遮掉這一段。請把畫面上的號碼也刪掉。`, true); } else el.removeAttribute("aria-invalid");
  }
  if (el.dataset.b) { put(el.dataset.b, el.type === "checkbox" ? (v ? "Y" : "") : keep); save(); refresh(el.dataset.b); return; }
  if (el.dataset.plan) { S.plan[el.dataset.plan] = { note: S.plan[el.dataset.plan]?.note || "", done: v }; save(); if (e.type === "change") redraw(`[data-plan="${el.dataset.plan}"]`); return; }
  if (el.dataset.pnote) { S.plan[el.dataset.pnote] = { done: !!S.plan[el.dataset.pnote]?.done, note: keep }; save(); return; }
  if (el.dataset.rhy) { if (v) S.rhythm[el.dataset.rhy] = true; else delete S.rhythm[el.dataset.rhy]; save(); if (e.type === "change") redraw(`[data-rhy="${el.dataset.rhy}"]`); return; }
  if (el.id === "whatif") { whatif = v; refresh("whatif"); return; }
  if (el.dataset.w === "pick" && e.type === "change") { curDoc[el.dataset.p] = +v; redraw(); }
}
document.addEventListener("input", onInput); document.addEventListener("change", onInput);
document.addEventListener("toggle", e => { const k = e.target.dataset?.card; if (k) e.target.open ? openCards.add(k) : openCards.delete(k); }, true);
document.addEventListener("click", e => {
  const b = e.target.closest("button[data-w]"); if (!b || !root || !root.contains(b)) return;
  if (freshen()) return;
  const p = b.dataset.p, i = +b.dataset.i, today = ymd(new Date()), list = p === "budget" ? S.budget.rows : S[p];
  const act = {
    add() { if (full(list, MAXROW)) return; list.push(cleanRow(LISTS[p].f, {})); openCards.add(`${p}:${list.length - 1}`); save(); redraw(`#i-${p === "budget" ? "budget-rows" : p}-${list.length - 1}-${LISTS[p].f[0].k}`); },
    del() { const a = at(p); if (!confirm("確定要刪除這一筆嗎？刪除後無法復原。")) return; a.splice(i, 1); openCards.clear(); save(); const n = Math.min(i, a.length - 1); redraw(n < 0 ? "#wk h1" : LISTS[p] ? `[data-card="${p}:${n}"] summary` : `[data-w="del"][data-p="${p}"][data-i="${n}"]`); },
    csvOut() { const f = LISTS[p].f, k = p === "kpis"; download(`${LISTS[p].name}_${today}.csv`, R.toCSV([...f.map(x => x.t), ...(k ? ["達成率（自動計算）", "燈號（自動計算）"] : [])], list.map((r, n) => [...f.map(x => pv(x, r[x.k])), ...(k ? [pct(R.achieve(r).rate), LIGHT[R.light(R.achieve(r).rate, yel())]] : [])])), "text/csv"); say("已匯出 CSV。"); },
    csvIn() { pickFile(".csv,text/csv", t => csvImport(p, t)); },
    sample() { if (full(list, MAXROW, SAMPLE[p].length)) return; list.push(...cleanRows(LISTS[p].f, SAMPLE[p])); if (p === "budget" && !S.budget.total) { S.budget.total = "10000000"; S.budget.year ||= "範例"; } save(); redraw(); done("已加入虛構範例，看懂填法後可以刪除。"); },
    per() { back[p] = Math.max(0, back[p] + i); redraw(`[data-w="per"][data-p="${p}"][data-i="1"]`); },
    print() { doPrint(p); },
    docNew() { if (full(S.forms[p], MAXDOC)) return; S.forms[p].push(cleanDoc(p, { title: today })); curDoc[p] = S.forms[p].length - 1; if (FORMS[p].rows) S.forms[p][curDoc[p]].rows.push(cleanRow(FORMS[p].rows, {})); save(); redraw(`#i-forms-${p}-${curDoc[p]}-title`); },
    docSample() { if (full(S.forms[p], MAXDOC)) return; const s = FORMS[p].sample; S.forms[p].push(cleanDoc(p, Array.isArray(s) ? { title: "範例（虛構）", rows: s, data: { month: "2027-03", snap: "snap-2027-03-31" } } : { title: "範例（虛構）", data: s })); curDoc[p] = S.forms[p].length - 1; save(); redraw(); },
    docDel() { if (!confirm("確定要刪除這一份嗎？刪除後無法復原。")) return; S.forms[p].splice(curDoc[p], 1); curDoc[p] = 0; save(); redraw(); },
    docOut() { const d = S.forms[p][curDoc[p]]; download(`${FORMS[p].t}_${(d.title || today).replace(/[^\p{L}\p{N}-]+/gu, "_").slice(0, 40)}.json`, envelope("form", { form: p, doc: d }), "application/json"); say("已匯出這一份表單。"); },
    docIn() { pickFile(".json,application/json", t => { const j = readJson(t, "form"); if (j.form !== p) throw new Error(`這是「${FORMS[j.form]?.t || "其他"}」，請到那一張表單匯入。`); const d = cleanDoc(p, j.doc); scan([d]); if (full(S.forms[p], MAXDOC)) return; S.forms[p].push(d); curDoc[p] = S.forms[p].length - 1; save(); redraw(); done("已匯入成新的一份。"); }); },
    rowAdd() { const r = S.forms[p][curDoc[p]].rows; if (full(r, MAXROW)) return; r.push(cleanRow(FORMS[p].rows, {})); save(); redraw(`#i-forms-${p}-${curDoc[p]}-rows-${r.length - 1}-${FORMS[p].rows[0].k}`); },
    rowCsv() { const f = FORMS[p].rows, d = S.forms[p][curDoc[p]]; download(`${FORMS[p].t}_${today}.csv`, R.toCSV(f.map(x => x.t), d.rows.map(r => f.map(x => pv(x, r[x.k])))), "text/csv"); },
    fromKpi() { const r = S.forms.f4[curDoc.f4].rows; if (full(r, MAXROW, S.kpis.length)) return; S.kpis.forEach(k => r.push(cleanRow(FORMS.f4.rows, { item: k.name + (k.unit ? `（${k.unit}）` : ""), cls: k.cls, direction: k.direction, baseline: k.baseline, target: k.target, actual: k.actual, conf: k.note }))); save(); redraw(); },
    badOut() { download(`無法讀取的舊資料_${today}.txt`, damaged(), "text/plain"); },
    badDel() { if (confirm("確定要刪除這份讀不懂的舊資料嗎？無法復原。")) { localStorage.removeItem(KEY + "-damaged"); redraw(); done("已刪除。"); } },
    allOut() { download(`工作台備份_${today}.json`, envelope("all", { data: S }), "application/json"); say("已匯出全部資料。"); },
    allIn() { pickFile(".json,application/json", t => { const j = readJson(t, "all"); if (!obj(j.data)) throw new Error("備份檔裡沒有工作台資料。"); const n = clean(j.data); scan(n);
      if (!confirm(`備份檔有 KPI ${n.kpis.length} 筆、經費 ${n.budget.rows.length} 筆、詞彙 ${n.terms.length} 筆、例外 ${n.cases.length} 筆、表單 ${Object.values(n.forms).flat().length} 份。匯入會取代目前工作台的全部資料，確定嗎？`)) return; S = n; save(); redraw(); done("已還原備份。"); }); },
    allDel() { if (confirm("確定要清除工作台的全部資料嗎？另外保留的舊資料也會一起刪除。無法復原，建議先匯出備份。")) { try { localStorage.removeItem(KEY + "-damaged"); } catch (e) { /* 不允許儲存 */ } S = BLANK(); openCards.clear(); whatif = ""; save(); redraw(); done("已清除。"); } }
  }[b.dataset.w]; if (act) act();
});
// 另一個分頁改了資料：重新讀取；正在輸入時不打斷
window.addEventListener("storage", e => {
  if (e.key !== KEY && e.key !== null) return;
  if (!root || !$("#wk", root)) return load();
  if (root.contains(document.activeElement)) { stale = true; return say("另一個分頁改了資料。請先點這一頁的空白處，再繼續編輯。", true); }
  load(); redraw();
});
const freshen = () => { if (!stale) return false; stale = false; load(); openCards.clear(); if (!root || !$("#wk", root)) return false; redraw(); say("已載入另一個分頁的最新內容，剛才這一步沒有存下來，請再做一次。", true); return true; };
document.addEventListener("focusout", () => setTimeout(() => { if (stale && root && !root.contains(document.activeElement)) freshen(); }, 0));
// 換頁就清掉列印內容，避免在別頁按 Ctrl+P 印出舊表單（不用 afterprint：部分手機瀏覽器會太早觸發）
window.addEventListener("hashchange", () => $("#printArea")?.replaceChildren());

const W = window.WORK = {
  view(app, t) {
    if (stale) { stale = false; load(); } $("#printArea")?.replaceChildren();
    root = app; tab = Object.keys({ ...FORMS, ...V }).includes(t) ? t : "today"; const on = FORMS[tab] ? "forms" : tab;
    app.innerHTML = `<div id="wk"><nav class="wk-tabs" aria-label="工作台分頁">${window.WORK_TABS.map(x => `<a href="#work/${x.k}" class="${x.k === on ? "on" : ""}" ${x.k === on ? 'aria-current="page"' : ""}>${esc(x.t)}</a>`).join("")}</nav>
      <div class="wk-body">${FORMS[tab] ? formView(tab) : V[tab]()}</div><div id="wkSay" class="wk-say" role="status" aria-live="polite"></div></div>`;
    if (!saveOk) say("這台裝置的瀏覽器不允許儲存，請先匯出備份。", true);
  }
};
})();
