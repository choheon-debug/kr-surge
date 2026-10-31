// 한국 시간(KST)·증시 날짜 계산
const KST = 9 * 3600_000;
export const kstDate = (t: string | number | Date) => new Date(new Date(t).getTime() + KST).toISOString().slice(0, 10);
export const kstHm = (t: string | number | Date) => new Date(new Date(t).getTime() + KST).toISOString().slice(11, 16);
export const todayKst = () => kstDate(Date.now());
const WD = "일월화수목금토";
export const weekday = (date: string) => new Date(`${date}T12:00:00+09:00`).getUTCDay();
export const prettyDate = (date: string) => `${+date.slice(5, 7)}월 ${+date.slice(8, 10)}일 (${WD[weekday(date)]})`;

/** 한국거래소 휴장일 (2026년, 공휴일·대체공휴일·선거일·연말). 실제 자료 연결 뒤에는 한국투자증권 휴장일 조회로 바꾼다 */
export const HOLIDAYS = new Set([
  "2026-01-01", "2026-02-16", "2026-02-17", "2026-02-18", "2026-03-02", "2026-05-01", "2026-05-05", "2026-05-25",
  "2026-06-03", "2026-08-17", "2026-09-24", "2026-09-25", "2026-09-28", "2026-10-05", "2026-10-09", "2026-12-25", "2026-12-31",
]);
export const isTradingDay = (date: string) => ![0, 6].includes(weekday(date)) && !HOLIDAYS.has(date);
export const isHoliday = (date: string) => HOLIDAYS.has(date) && ![0, 6].includes(weekday(date));

/** 다음·이전 거래일 */
export function shiftTradingDay(date: string, n: 1 | -1) {
  let d = new Date(`${date}T12:00:00+09:00`).getTime();
  for (;;) { d += n * 86400_000; const s = kstDate(d); if (isTradingDay(s)) return s; }
}

/** 지금 장이 열려 있나 (평일 09:00~15:30) */
export function marketOpen(now = Date.now()) {
  const d = kstDate(now), hm = kstHm(now);
  return isTradingDay(d) && hm >= "09:00" && hm < "15:30";
}

/** 억·조 단위 */
export function krw(eok: number) {
  if (eok >= 10000) return `${(eok / 10000).toFixed(eok >= 100000 ? 0 : 1)}조`;
  return `${Math.round(eok).toLocaleString()}억`;
}
export const signed = (x: number, d = 1) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x).toFixed(d)}%`;
