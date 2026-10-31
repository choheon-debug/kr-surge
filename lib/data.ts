// 자료 출처 고르기: 한국투자증권 키가 있으면 실제 자료(다음 단계), 없으면 예시 자료
import { mockDay, mockDetail, mockMonth } from "./mock";
import { kstHm, marketOpen, shiftTradingDay, todayKst } from "./time";
import type { Day, Detail } from "./types";

export const realReady = () => !!(process.env.KIS_APP_KEY && process.env.KIS_APP_SECRET);

export async function monthCounts(month: string) {
  return { counts: mockMonth(month), mock: true };
}

export async function day(date: string): Promise<Day> {
  const live = date === todayKst() && marketOpen();
  return { date, stocks: mockDay(date), live, asOf: live ? kstHm(Date.now()) : "15:30", mock: true };
}

export async function detail(date: string, code: string): Promise<Detail | null> {
  return mockDetail(date, code);
}

/** 📊 검증: 최근 30거래일 급등주를 다음 날 샀다면 (종류별 평균·오른 비율) */
export async function verify() {
  const days: string[] = [];
  let d = todayKst();
  while (days.length < 30) { d = shiftTradingDay(d, -1); days.unshift(d); }
  const all = days.flatMap(x => mockDay(x).map(s => ({ ...s, date: x }))).filter(s => s.after?.next != null);
  const group = (name: string, l: typeof all) => ({
    name, n: l.length,
    next: l.length ? l.reduce((a, s) => a + s.after!.next!, 0) / l.length : 0,
    now: l.filter(s => s.after!.now != null).length ? l.filter(s => s.after!.now != null).reduce((a, s) => a + s.after!.now!, 0) / l.filter(s => s.after!.now != null).length : 0,
    upRatio: l.length ? l.filter(s => s.after!.next! > 0).length / l.length : 0,
  });
  return {
    from: days[0], to: days.at(-1)!, mock: true,
    groups: [
      group("상한가", all.filter(s => s.limit)), group("+15% 이상 전체", all),
      group("호재 공시 있음", all.filter(s => s.reason.kind === "공시")), group("이유 확인 안 됨", all.filter(s => s.reason.kind === "불명")),
      group("투자경고·주의", all.filter(s => s.warns.some(w => w.startsWith("투자")))),
    ],
    recent: all.slice(-8).reverse().map(s => ({ date: s.date, name: s.name, limit: s.limit, rate: s.rate, next: s.after!.next! })),
  };
}
