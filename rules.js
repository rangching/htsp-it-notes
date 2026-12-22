// ============================================================
//  計算規則：首頁互動、工作台與收案規則模擬器共用同一份
//  全部是固定公式，沒有 AI 參與計算。示範資料為虛構。
// ============================================================
(function (root) {
"use strict";

/* ---------- 示範資料（虛構；來源為教學示範用 CSV，共 12 筆篩檢紀錄） ---------- */
const DEMO_CSV = `record_id,person_token,screen_date,site,consent,eligible,confirmed_date,closed_date,closure_reason,target_met
S-01,P-01,2027-01-09,甲據點,Y,Y,2027-01-16,,,N
S-02,P-02,2027-01-09,甲據點,Y,Y,2027-01-18,,,Y
S-03,P-03,2027-01-09,甲據點,N,Y,,,,
S-04,P-04,2027-02-13,乙據點,Y,N,,,,
S-05,P-05,2027-02-13,乙據點,Y,Y,2027-02-20,2027-03-25,轉院,N
S-06,P-06,2027-02-13,乙據點,Y,Y,2027-02-22,,,Y
S-07,P-07,2027-03-06,甲據點,Y,Y,,,,
S-08,P-08,2027-03-06,甲據點,Y,Y,2027-03-13,,,Y
S-09,P-08,2027-03-20,乙據點,Y,Y,2027-03-27,,,Y
S-10,P-09,2027-03-20,乙據點,N,N,,,,
S-11,P-02,2027-03-20,乙據點,Y,Y,,,,
S-12,P-10,2027-03-28,甲據點,Y,Y,2027-04-06,,,N`;

/* ---------- CSV ---------- */
function parseCSV(text) {
  const s = String(text).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rows = []; let row = [], cell = "", q = false, quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"' && cell === "" && !quoted) { q = true; quoted = true; }
    else if (c === ",") { row.push(cell); cell = ""; quoted = false; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; quoted = false; }
    else cell += c;
  }
  if (q) throw new Error("CSV 的引號沒有成對");
  if (cell !== "" || row.length || quoted) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.length > 1 || r[0] !== "");
}
// 試算表會把 = + - @ 開頭的文字當公式執行；匯出時補一個單引號，匯入時拿掉
const guard = v => /^[=+@\t\r\n＝＋－＠]/.test(v) || (/^-/.test(v) && !/^-\d+(\.\d+)?$/.test(v)) || /^'[=+@\-\t\r\n＝＋－＠']/.test(v) ? "'" + v : v;
const unguard = v => /^'[=+@\-\t\r\n＝＋－＠']/.test(v) ? v.slice(1) : v;
function toCSV(header, rows) {
  const enc = v => { v = guard(String(v ?? "")); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return "\uFEFF" + [header, ...rows].map(r => r.map(enc).join(",")).join("\r\n") + "\r\n";
}
function csvObjects(text) {
  const [head, ...body] = parseCSV(text);
  if (!head) return [];
  return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim(), unguard(r[i] ?? "")])));
}
const DEMO = csvObjects(DEMO_CSV);

/* ---------- 收案 KPI：與示範用 Python 程式同一套規則 ---------- */
function enrollKpi(rows, cutoff, opt = {}) {
  const o = { needConsent: true, needEligible: true, dedupe: true, ...opt };
  const uniq = a => new Set(a.map(r => r.person_token)).size;
  const q = rows.filter(r => r.screen_date <= cutoff);
  const conf = q.filter(r => r.confirmed_date && r.confirmed_date <= cutoff &&
    (!o.needConsent || r.consent === "Y") && (!o.needEligible || r.eligible === "Y"));
  const closed = conf.filter(r => r.closed_date && r.closed_date <= cutoff);
  const met = conf.filter(r => r.target_met === "Y");
  const metP = new Set(met.map(r => r.person_token));
  const n = a => o.dedupe ? uniq(a) : a.length;
  const valid = n(conf);
  return {
    screens: q.length, screenPeople: uniq(q), confirmedRows: conf.length, valid,
    closed: n(closed), met: n(met), rate: valid ? n(met) / valid : null,
    closedNotMet: n(closed.filter(r => !metP.has(r.person_token))),
    duplicates: conf.length - uniq(conf),
    rows: { q, conf, closed, met }
  };
}

/* ---------- KPI 達成率 ----------
   有基準線：改善幅度達成率＝(實績 − 基準) ÷ (目標 − 基準)，越高越好與越低越好都適用
   沒有基準線：越高越好＝實績 ÷ 目標；越低越好＝目標 ÷ 實績                              */
// 看不懂就回傳 null，不猜；「萬」不自動換算
const num = v => { const s = String(v ?? "").normalize("NFKC").replace(/[,\s]/g, "").replace(/^(NT\$?|\$)/i, "").replace(/[%元]$/, ""); return s === "" || !/^-?\d+(\.\d+)?$/.test(s) ? null : Number(s); };
function achieve(k) {
  const b = num(k.baseline), t = num(k.target), a = num(k.actual);
  if ([k.baseline, k.target, k.actual].some(v => String(v ?? "").trim() && num(v) === null)) return { rate: null, how: "基準線、目標與實績請只填數字" };
  if (t === null || a === null) return { rate: null, how: "填入目標與實績後計算" };
  if (b !== null) {
    if (t === b) return { rate: null, how: "目標與基準線相同，無法計算改善幅度" };
    if ((k.direction === "down") !== (t < b)) return { rate: null, how: "目標方向與基準線矛盾，請檢查" };
    return { rate: (a - b) / (t - b), how: "（實績 − 基準線）÷（目標 − 基準線）" };
  }
  if (k.direction === "down") return a <= 0 ? { rate: t >= a ? 1 : null, how: "實績為 0，已在目標以內" } : { rate: t / a, how: "目標 ÷ 實績（越低越好）" };
  return t === 0 ? { rate: null, how: "目標為 0，無法相除" } : { rate: a / t, how: "實績 ÷ 目標（越高越好）" };
}
const light = (rate, yellow = 80) => rate === null ? "none" : rate * 100 >= 100 - 1e-9 ? "green" : rate * 100 >= yellow - 1e-9 ? "yellow" : "red";

/* ---------- 資本門佔比警戒：28% 起黃燈、超過 30% 紅燈（用整數比較，避免小數誤差） ---------- */
function capitalGate(capital, total) {
  const c = Math.round(capital * 100), t = Math.round(total * 100);
  if (!(t > 0) || c < 0) return { pct: null, level: "none", to28: null, to30: null };
  const level = c * 100 > t * 30 ? "red" : c * 100 >= t * 28 ? "yellow" : "green";
  return { pct: c / t * 100, level, to28: (t * 28 / 100 - c) / 100, to30: (t * 30 / 100 - c) / 100 };
}

/* ---------- 個資樣式檢查：只擋得到明顯樣式，不能代替人工判斷 ----------
   每組樣式第 1 個括號是前一個字元或「病歷號」這類標籤，不屬於號碼。兩碼英文加 8 碼數字是統一發票格式，不擋。 */
const PII = [
  ["身分證或居留證號", /(^|[^A-Za-z0-9])[A-Za-z]-?[1289](?:\d{8}|\d{2}[ -]\d{3}[ -]\d{3})(?!\d)/g],
  ["手機號碼", /(^|[^\d.])(?:\+?886[ -]?|0)9\d{2}[ .-]?(?:\d{3}[ .-]?\d{3}|\d{2}[ .-]?\d{4})(?!\d)/g],
  ["病歷號", /(病歷號碼?\s*(?:為|是|[:：#])?\s*(?=[A-Za-z]?\d[\d-]{3})|病歷\s*(?=[A-Za-z]?\d{6}))[A-Za-z]?\d[\d-]*/g],
  ["電子郵件", /()[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}/g]
];
const half = t => String(t ?? "").replace(/[\uFF0B\uFF0D\uFF0E\uFF10-\uFF19\uFF20-\uFF3A\uFF41-\uFF5A]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)); // 全形轉半形，長度不變
const piiHit = text => { const s = half(text); return (PII.find(p => s.search(p[1]) >= 0) || [""])[0]; };
// 命中的範圍：a 起點、b 終點、n 命中時的長度
const piiRanges = text => { const s = half(text); return PII.flatMap(p => [...s.matchAll(p[1])].map(m => { const a = m.index + m[1].length, b = m.index + m[0].length; return { a, b, n: b - a }; })); };
const piiApply = (text, rs) => { let out = "", at = 0; for (const r of [...rs].sort((x, y) => x.a - y.a)) { if (r.b <= at) continue; out += text.slice(at, Math.max(at, r.a)) + (r.a >= at ? "［已遮蔽］" : ""); at = r.b; } return out + text.slice(at); };
const piiMask = text => piiApply(String(text ?? ""), piiRanges(text));
// 逐鍵編輯：記住命中的那一段，刪到一半也繼續遮；剩 4 碼以下、整段換掉或變長而不再像號碼就解除。範圍外的文字一律照存
function piiTrack(prev, v) {
  const o = prev.v, hits = piiRanges(v); let p = 0, s = 0;
  while (p < o.length && p < v.length && o[p] === v[p]) p++;
  while (s < o.length - p && s < v.length - p && o[o.length - 1 - s] === v[v.length - 1 - s]) s++;
  const oe = o.length - s, ne = v.length - s, d = v.length - o.length;
  const old = prev.r.filter(({ a, b }) => !(p <= a && oe >= b)).map(({ a, b, n }) => ({
    a: a <= p ? a : a >= oe ? a + d : p,
    b: b === p && oe === p && /^\d/.test(half(v.slice(p, ne))) ? ne : b <= p ? b : b >= oe ? b + d : p, n
  })).filter(x => x.a < x.b && x.b - x.a <= x.n && half(v.slice(x.a, x.b)).replace(/[^A-Za-z0-9]/g, "").length > 4 && !hits.some(h => h.a < x.b && x.a < h.b));
  return { v, r: [...hits, ...old] };
}

const api = { DEMO, DEMO_CSV, parseCSV, toCSV, csvObjects, guard, unguard, enrollKpi, num, achieve, light, capitalGate, piiHit, piiMask, piiRanges, piiApply, piiTrack };
root.RULES = api;
if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
