// 급등주 기록 모으기 (네이버 증권, 키 없음)
//   node scripts/collect.mjs backfill 2026-06-01   → 전 종목 일봉으로 그날부터 +15% 이상 종목을 모두 찾아 data/에 저장
//   node scripts/collect.mjs today                 → 오늘 장 마감 급등주를 저장하고, 전 거래일 종목의 "다음 날" 결과를 채운다
// 저장: data/stocks.json(전 종목 이름표), data/days/YYYY-MM.json({ 날짜: [종목...] })
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DATA = path.join(ROOT, "data"), DAYS = path.join(DATA, "days");
const MIN = 15, LIMIT = 29.5;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const num = s => Number(String(s ?? "").replace(/[,+%]/g, ""));
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
      if (r.ok) return await r.json();
      if (r.status === 404) return null;
    } catch {}
    await sleep(800 * (i + 1));
  }
  return null;
}
async function pool(items, n, f) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await f(items[k], k); } }));
  return out;
}
const kst = () => new Date(Date.now() + 9 * 3600e3).toISOString();
const ymd = s => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;

/** 전 종목 이름표 (코스피·코스닥 주식만, 스팩 제외) */
async function universe() {
  const out = [];
  for (const [mk, name] of [["KOSPI", "코스피"], ["KOSDAQ", "코스닥"]]) {
    for (let page = 1; page < 60; page++) {
      const j = await get(`https://m.stock.naver.com/api/stocks/marketValue/${mk}?page=${page}&pageSize=100`);
      const l = j?.stocks ?? [];
      for (const s of l) if (s.stockEndType === "stock" && !/스팩/.test(s.stockName)) out.push({ c: s.itemCode, n: s.stockName, m: name, cap: num(s.marketValue) });
      if (l.length < 100) break;
    }
  }
  return out;
}

const monthFile = m => path.join(DAYS, `${m}.json`);
const readMonth = m => { try { return JSON.parse(fs.readFileSync(monthFile(m), "utf8")); } catch { return {}; } };
function writeMonth(m, obj) {
  const sorted = Object.fromEntries(Object.keys(obj).sort().map(k => [k, obj[k]]));
  fs.mkdirSync(DAYS, { recursive: true });
  fs.writeFileSync(monthFile(m), JSON.stringify(sorted).replace(/\],"/g, '],\n"') + "\n");
}

/** 일봉에서 급등일 찾기 */
async function backfill(from) {
  const U = await universe();
  console.log("종목", U.length);
  fs.writeFileSync(path.join(DATA, "stocks.json"), JSON.stringify(U.map(({ c, n, m }) => ({ c, n, m }))) + "\n");
  const start = from.replace(/-/g, ""), prevStart = String(Number(start) - 100);   // 한 달 앞부터 받아 첫날 전일 종가를 얻는다
  const end = kst().slice(0, 10).replace(/-/g, "");
  const found = {};
  let done = 0;
  await pool(U, 8, async s => {
    const bars = await get(`https://api.stock.naver.com/chart/domestic/item/${s.c}/day?startDateTime=${prevStart}0000&endDateTime=${end}2359`);
    if (++done % 200 === 0) console.log(done, "/", U.length);
    if (!Array.isArray(bars)) return;
    for (let i = 1; i < bars.length; i++) {
      const b = bars[i], p = bars[i - 1], d = ymd(b.localDate);
      if (b.localDate < start || !p.closePrice) continue;
      const r = Math.round((b.closePrice / p.closePrice - 1) * 1000) / 10;
      if (r < MIN || r > 30.5) continue;   // 가격제한폭(30%)을 넘는 값은 가격 조정·신규상장이라 뺀다
      const n = bars[i + 1];
      (found[d] ??= []).push({
        c: s.c, n: s.n, m: s.m, p: b.closePrice, r, lim: r >= LIMIT,
        tv: Math.round(b.closePrice * b.accumulatedTradingVolume / 1e8),                    // 거래대금(억, 종가×거래량으로 어림)
        vr: p.accumulatedTradingVolume ? Math.round((b.accumulatedTradingVolume / p.accumulatedTradingVolume - 1) * 100) : null,
        cap: s.cap, next: n ? Math.round((n.closePrice / b.closePrice - 1) * 1000) / 10 : null, est: 1,
      });
    }
  });
  const byMonth = {};
  for (const [d, l] of Object.entries(found)) (byMonth[d.slice(0, 7)] ??= {})[d] = l.sort((a, b) => b.r - a.r);
  for (const [m, obj] of Object.entries(byMonth)) writeMonth(m, { ...readMonth(m), ...obj });
  console.log("날짜", Object.keys(found).length, "건", Object.values(found).reduce((a, l) => a + l.length, 0));
}

/** 오늘 급등주 (장 마감 뒤에 돌린다) */
async function today() {
  const lists = [];
  for (const [mk, name] of [["KOSPI", "코스피"], ["KOSDAQ", "코스닥"]]) {
    const j = await get(`https://m.stock.naver.com/api/stocks/up/${mk}?page=1&pageSize=100`);
    for (const s of j?.stocks ?? []) if (s.stockEndType === "stock" && !/스팩/.test(s.stockName) && num(s.fluctuationsRatio) >= MIN) lists.push({ s, name });
  }
  const d = (lists[0]?.s.localTradedAt ?? kst()).slice(0, 10);
  if (!lists.length) { console.log("오늘 +15% 종목 없음 또는 자료 없음"); }
  const rows = await pool(lists, 6, async ({ s, name }) => {
    const bars = await get(`https://api.stock.naver.com/chart/domestic/item/${s.itemCode}/day?startDateTime=${d.replace(/-/g, "")}0000&endDateTime=${d.replace(/-/g, "")}2359`);
    const prevBars = await get(`https://m.stock.naver.com/api/stock/${s.itemCode}/price?pageSize=2&page=1`);
    const pv = Array.isArray(prevBars) && prevBars[1] ? prevBars[1].accumulatedTradingVolume : null, v = Array.isArray(bars) && bars[0] ? bars[0].accumulatedTradingVolume : num(s.accumulatedTradingVolume);
    const r = num(s.fluctuationsRatio);
    return { c: s.itemCode, n: s.stockName, m: name, p: num(s.closePrice), r, lim: r >= LIMIT && r <= 30.5, ...(r > 30.5 ? { nl: 1 } : {}), tv: Math.round(num(s.accumulatedTradingValue) / 100), vr: pv ? Math.round((v / pv - 1) * 100) : null, cap: num(s.marketValue), next: null };
  });
  const m = d.slice(0, 7), mon = readMonth(m);
  // 휴장일에 돌면 전 거래일 목록이 다시 오므로, 이미 채운 "다음 날" 결과는 지키고 빠진 종목도 남긴다
  const old = new Map((mon[d] ?? []).map(x => [x.c, x]));
  for (const r of rows) if (old.get(r.c)?.next != null) r.next = old.get(r.c).next;
  for (const [c, x] of old) if (!rows.some(r => r.c === c)) rows.push(x);
  mon[d] = rows.sort((a, b) => b.r - a.r);
  writeMonth(m, mon);
  // 전 거래일 종목의 다음 날(=오늘) 결과
  const months = [m, new Date(Date.parse(`${m}-01T00:00:00Z`) - 86400e3).toISOString().slice(0, 7)];
  for (const mm of months) {
    const o = readMonth(mm); let changed = false;
    const prevDays = Object.keys(o).filter(x => x < d).sort();
    const pd = prevDays.at(-1);
    if (!pd || mm !== months[0] && Object.keys(mon).some(x => x < d)) continue;
    await pool(o[pd].filter(x => x.next == null), 6, async x => {
      const j = await get(`https://m.stock.naver.com/api/stock/${x.c}/price?pageSize=3&page=1`);
      const row = Array.isArray(j) ? j.find(y => y.localTradedAt === d) : null;
      if (row) { x.next = num(row.fluctuationsRatio); changed = true; }
    });
    if (changed) writeMonth(mm, o);
    break;
  }
  console.log(d, "급등", rows.length);
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === "backfill") await backfill(arg || "2026-06-01");
else if (cmd === "today") await today();
else console.log("사용법: node scripts/collect.mjs backfill 2026-06-01 | today");
