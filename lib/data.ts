// 자료 묶기: 그날 상한가 종목만. 오늘은 네이버 상승 순위(장중 30초), 지난 날짜는 모아 둔 기록(data/days, +15% 이상을 모아 둠) + 지금 가격으로 "그 뒤"
import { dayBars, info, quotes, upToday } from "./naver";
import { month, pastSurges, toStock } from "./history";
import { addDays, isTradingDay, kstDate, kstHm, lastTradingDay, marketOpen, shiftTradingDay, todayKst } from "./time";
import type { Day, Detail, Stock } from "./types";

const pct = (a: number, b: number) => Math.round((a / b - 1) * 1000) / 10;

export async function day(date: string): Promise<Day> {
  const today = todayKst();
  if (!isTradingDay(date) || date > today) return { date, stocks: [], live: false, asOf: "" };
  if (date === today && date !== lastTradingDay())
    return { date, stocks: [], live: false, asOf: "", note: "아직 장이 열리지 않았어요 (09:00 시작)." };
  if (date === lastTradingDay()) {
    // 가장 최근 거래일: 네이버 상승 순위 (장중엔 30초마다 새로)
    const up = await upToday();
    if (up && up.date === date) return { date, stocks: up.stocks.filter(s => s.limit), live: date === today && marketOpen(), asOf: date === today && marketOpen() ? kstHm(Date.now()) : "15:30" };
  }
  const rec = (await month(date.slice(0, 7)))[date];
  if (!rec) return { date, stocks: [], live: false, asOf: "15:30", note: date < "2026-06-01" ? "2026년 6월부터 기록이 있어요." : "이 날 기록을 아직 모으지 못했어요." };
  const stocks = rec.filter(x => x.lim).map(toStock);
  // 그 뒤: 지금 가격 (다음 날 결과가 비었고 다음 거래일이 오늘이면 오늘 등락률)
  const q = await quotes(stocks.slice(0, 60).map(s => s.code));
  const nextIsToday = shiftTradingDay(date, 1) === lastTradingDay();
  for (const s of stocks) {
    const x = q[s.code];
    if (!x) continue;
    if (s.after!.next == null && nextIsToday) s.after!.next = x.rate;
    if (!nextIsToday) s.after!.now = pct(x.price, s.price);
    s.halted = x.halted;
  }
  return { date, stocks, live: false, asOf: "15:30" };
}

/** 달력: 날짜별 상한가 수 */
export async function monthCounts(m: string) {
  const o = await month(m), out: Record<string, { n: number; limit: number }> = {};
  for (const [d, l] of Object.entries(o)) out[d] = { n: l.filter(x => x.lim).length, limit: l.filter(x => x.lim).length };
  const t = lastTradingDay();
  if (t.startsWith(m) && !out[t]) { const up = await upToday(); if (up?.date === t) out[t] = { n: up.stocks.filter(s => s.limit).length, limit: up.stocks.filter(s => s.limit).length }; }
  return { counts: out };
}

/** 목록에 없는 종목(검색·관심·일지)도 그날 값을 일봉으로 만든다 */
export async function rowFor(code: string, date: string): Promise<Stock | null> {
  const d = await day(date).catch(() => null);
  const hit = d?.stocks.find(s => s.code === code);
  if (hit) return hit;
  const [bars, q] = await Promise.all([dayBars(code, addDays(date, -14), todayKst(), 300), quotes([code])]);
  const x = q[code];
  if (!bars?.length || !x) return null;
  const i = bars.findIndex(b => kstDate(b.t) === date), b = bars[i], p = bars[i - 1], n = bars[i + 1], last = bars.at(-1)!;
  if (!b) return { code, name: x.name, market: x.market, price: x.price, change: 0, rate: x.rate, limit: false, newly: false, tradeValue: 0, volRatio: null, marketCap: 0, halted: x.halted };
  return {
    code, name: x.name, market: x.market, price: b.c, change: p ? b.c - p.c : 0, rate: p ? pct(b.c, p.c) : 0, limit: !!p && pct(b.c, p.c) >= 29.5 && pct(b.c, p.c) <= 30.5, newly: !p,
    tradeValue: Math.round((b.c * b.v) / 1e8), volRatio: p?.v ? Math.round((b.v / p.v - 1) * 100) : null, marketCap: 0, est: true, halted: x.halted,
    after: date < lastTradingDay() ? { next: n ? pct(n.c, b.c) : null, now: n ? pct(last.c, b.c) : null } : undefined,
  };
}

/** 종목 화면 */
export async function detail(date: string, code: string): Promise<Detail | null> {
  const months = Array.from({ length: 7 }, (_, i) => kstDate(new Date(`${todayKst().slice(0, 7)}-15T12:00:00+09:00`).getTime() - i * 30.4 * 86400_000).slice(0, 7));
  const [stock, inf, all] = await Promise.all([rowFor(code, date), info(code), pastSurges(code, [...new Set(months)])]);
  const past = all.filter(p => p.date !== date && p.lim);
  if (!inf) return null;
  let history: Detail["history"] = null;
  if (past.length) {
    // 1주 뒤(5거래일) 결과는 일봉으로
    const bars = await dayBars(code, past[0].date, todayKst(), 600);
    const list = past.map(p => {
      const i = bars?.findIndex(b => kstDate(b.t) === p.date) ?? -1;
      const w = i >= 0 && bars![i + 5] ? pct(bars![i + 5].c, bars![i].c) : null;
      return { date: p.date, rate: p.r, next: p.next, week: w };
    });
    const avg = (l: (number | null)[]) => { const v = l.filter((x): x is number => x != null); return v.length ? Math.round((v.reduce((a, x) => a + x, 0) / v.length) * 10) / 10 : null; };
    history = { n: list.length, next: avg(list.map(x => x.next)), week: avg(list.map(x => x.week)), list: list.slice(-8).reverse().map(({ date, rate, next }) => ({ date, rate, next })) };
  }
  return { stock, ...inf, history };
}

/** 📊 검증: 최근 30거래일 상한가 종목을 다음 날까지 들고 있었다면 */
export async function verify() {
  const t = lastTradingDay(), days: string[] = [];
  let d = t;
  while (days.length < 31) { days.unshift(d); d = shiftTradingDay(d, -1); }
  const ms = [...new Set(days.map(x => x.slice(0, 7)))];
  const all = (await Promise.all(ms.map(month))).flatMap(o => Object.entries(o)).filter(([x]) => days.includes(x) && x < t)
    .flatMap(([x, l]) => l.map(s => ({ ...s, date: x }))).filter(s => s.lim && s.next != null);
  const group = (name: string, l: typeof all) => ({
    name, n: l.length,
    next: l.length ? Math.round((l.reduce((a, s) => a + s.next!, 0) / l.length) * 10) / 10 : 0,
    upRatio: l.length ? l.filter(s => s.next! > 0).length / l.length : 0,
    big: l.length ? l.filter(s => s.next! <= -5).length / l.length : 0,
  });
  return {
    from: days[0], to: shiftTradingDay(t, -1),
    groups: [
      group("상한가 전체", all),
      group("코스피", all.filter(s => s.m === "코스피")), group("코스닥", all.filter(s => s.m === "코스닥")),
      group("거래대금 100억 이상", all.filter(s => s.tv >= 100)), group("거래대금 10억 미만", all.filter(s => s.tv < 10)),
      group("시총 500억 미만", all.filter(s => s.cap && s.cap < 500)),
    ],
    recent: all.slice(-10).reverse().map(s => ({ date: s.date, name: s.n, limit: s.lim, rate: s.r, next: s.next! })),
  };
}

/** 관심·보유 종목 지금 가격 */
export { quotes };
