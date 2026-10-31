// 예시 자료 (한국투자증권 키를 넣기 전 화면 확인용). 날짜마다 같은 결과가 나오게 날짜로 씨앗을 만든다.
import { isTradingDay, kstDate, shiftTradingDay, todayKst } from "./time";
import type { Detail, Market, Stock, Warn } from "./types";

const NAMES: [string, Market, string, string[]][] = [
  ["가나바이오", "코스닥", "바이오", ["비만치료제"]], ["다라전자", "코스피", "반도체", ["AI반도체", "HBM"]],
  ["마바에너지", "코스닥", "2차전지", ["2차전지"]], ["사아테크", "코스닥", "반도체", ["반도체장비"]],
  ["자차소재", "코스닥", "소재", ["초전도체"]], ["타파중공업", "코스피", "조선", ["조선"]],
  ["하나로봇", "코스닥", "로봇", ["로봇", "AI"]], ["가온제약", "코스닥", "제약", ["치매치료제"]],
  ["누리항공", "코스피", "방산", ["방산", "우주항공"]], ["도담게임즈", "코스닥", "게임", ["게임"]],
  ["로아전기", "코스피", "전력기기", ["전력설비"]], ["미르엔터", "코스닥", "엔터", ["K팝"]],
  ["빛솔화학", "코스닥", "화학", ["리튬"]], ["새봄식품", "코스피", "음식료", ["K푸드"]],
  ["아라원전", "코스닥", "원전", ["원전", "SMR"]], ["으뜸건설", "코스피", "건설", ["재건"]],
  ["초록에너지", "코스닥", "신재생", ["태양광"]], ["큰별통신", "코스닥", "통신장비", ["6G"]],
];
const REASONS: [Stock["reason"]["kind"], string][] = [
  ["공시", "해외 제약사와 기술이전 계약 공시"], ["공시", "대규모 공급계약 공시 (매출액의 48%)"],
  ["뉴스", "대형 고객사 공급 기대 보도 (뉴스 3건)"], ["뉴스", "정부 지원 정책 발표 보도"],
  ["테마", "테마 동반 상승 (관련주 6종목)"], ["불명", "뚜렷한 이유 확인 안 됨"],
];

function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}

export function mockDay(date: string): Stock[] {
  if (!isTradingDay(date) || date > todayKst()) return [];
  const r = rng(date), n = 7 + Math.floor(r() * 12);
  const picks = [...NAMES].sort(() => r() - 0.5).slice(0, n);
  const out = picks.map(([name, market, sector, themes], i): Stock => {
    const limit = i < 1 + Math.floor(r() * 5);
    const rate = limit ? 29.6 + r() * 0.4 : 15 + r() * 14;
    const price = Math.round((1000 + r() * 50000) / 5) * 5;
    const reason = REASONS[Math.floor(r() * REASONS.length)];
    const warns: Warn[] = [];
    if (r() < 0.35) warns.push(r() < 0.6 ? "투자주의" : "투자경고");
    if (r() < 0.2) warns.push("CB 전환 물량");
    if (r() < 0.15) warns.push("단기과열");
    const next = Math.round((r() * 18 - 11) * 10) / 10, now = Math.round((next + r() * 16 - 9) * 10) / 10;
    return {
      code: String(100000 + Math.floor(r() * 900000)), name, market, sector, price, rate: Math.round(rate * 10) / 10,
      change: Math.round(price - price / (1 + rate / 100)), limit, tradeValue: Math.round(80 + r() * 4000),
      volRatio: Math.round(300 + r() * 3500), marketCap: Math.round(400 + r() * 30000), themes, warns,
      reason: { kind: reason[0], text: reason[1] },
      after: date < todayKst() ? { next, now: shiftTradingDay(date, 1) >= todayKst() ? null : now } : undefined,
    };
  });
  return out.sort((a, b) => b.rate - a.rate);
}

export function mockMonth(month: string) {
  const out: Record<string, { n: number; limit: number }> = {};
  for (let d = 1; d <= 31; d++) {
    const date = `${month}-${String(d).padStart(2, "0")}`;
    if (kstDate(`${date}T12:00:00+09:00`) !== date) continue;
    const s = mockDay(date);
    if (s.length) out[date] = { n: s.length, limit: s.filter(x => x.limit).length };
  }
  return out;
}

export function mockDetail(date: string, code: string): Detail | null {
  const stock = mockDay(date).find(s => s.code === code);
  if (!stock) return null;
  const r = rng(date + code), rights = r() < 0.3;
  return {
    stock, mock: true,
    rank: `${stock.market} ${Math.floor(100 + r() * 900)}위`,
    range52: [Math.round(stock.price * (0.4 + r() * 0.3)), stock.price], foreign: Math.round(r() * 150) / 10,
    industry: `${stock.sector} 제조`, country: "한국", at: new Date().toISOString(),
    reasonText: `${stock.reason.text}. ${stock.themes[0]} 테마 종목들도 함께 강세를 보였어요. (예시 문장)`,
    reasonBadge: stock.reason.kind === "공시" ? "호재 공시" : stock.reason.kind === "뉴스" ? "뉴스" : stock.reason.kind === "테마" ? "테마" : "이유 불명",
    disclosures: [
      { title: stock.reason.kind === "공시" ? stock.reason.text.replace(" 공시", "") : "주요사항보고서", date: date.slice(5).replace("-", "/") },
      { title: "전환사채 전환가액 조정", date: "10/15" },
    ],
    news: [
      { title: `${stock.name}, ${stock.themes[0]} 기대에 강세`, source: "○○경제", date: date.slice(5).replace("-", "/"), tone: "긍정" },
      { title: `${stock.themes[0]} 테마 일제히 상승`, source: "○○일보", date: date.slice(5).replace("-", "/"), tone: "중립" },
    ],
    flows: { foreign: Math.round(r() * 80 - 20), inst: Math.round(r() * 40 - 25), person: Math.round(r() * 60 - 30) },
    risks: [
      { label: "시장경보", value: stock.warns.find(w => w.startsWith("투자")) ?? "없음", level: stock.warns.some(w => w === "투자경고" || w === "투자위험") ? "bad" : stock.warns.includes("투자주의") ? "mid" : "ok" },
      { label: "CB 전환 가능 물량", value: stock.warns.includes("CB 전환 물량") ? "발행주식의 11%" : "없음", level: stock.warns.includes("CB 전환 물량") ? "bad" : "ok" },
      { label: "최근 1년 유상증자", value: rights ? "1회" : "없음", level: rights ? "mid" : "ok" },
      { label: "관리종목 · 감사의견", value: "해당 없음", level: "ok" },
    ],
    history: { n: 3, next: -Math.round(r() * 80) / 10, week: -Math.round(r() * 150) / 10 },
  };
}

/** 예시 차트: 전날 종가에서 시작해 그날 종가로 끝나는 분봉 (상한가면 오후에 상한가에 붙는다) */
export function mockBars(date: string, s: Stock, interval: "1m" | "5m" | "1d") {
  const r = rng(`${date}${s.code}${interval}`), prev = s.price / (1 + s.rate / 100);
  if (interval === "1d") {
    const out = [];
    let p = prev * 0.8;
    for (let i = 120; i >= 0; i--) {
      const t = new Date(`${date}T15:30:00+09:00`).getTime() - i * 86400_000;
      if ([0, 6].includes(new Date(t).getUTCDay())) continue;
      const c = i === 0 ? s.price : i === 1 ? prev : p * (1 + (r() - 0.5) * 0.06);
      out.push({ t, o: p, h: Math.max(p, c) * (1 + r() * 0.02), l: Math.min(p, c) * (1 - r() * 0.02), c, v: Math.round(1e5 + r() * 1e6 * (i < 2 ? 20 : 1)) });
      p = c;
    }
    return out;
  }
  const step = interval === "1m" ? 1 : 5, n = 390 / step, out = [];
  let p = prev;
  for (let i = 0; i < n; i++) {
    const t = new Date(`${date}T09:00:00+09:00`).getTime() + i * step * 60_000, frac = i / (n - 1);
    const target = prev + (s.price - prev) * Math.min(1, frac * (s.limit ? 1.6 : 1));
    const c = i === n - 1 ? s.price : Math.min(s.limit ? s.price : Infinity, target * (1 + (r() - 0.5) * 0.02));
    out.push({ t, o: p, h: Math.max(p, c) * (1 + r() * 0.006), l: Math.min(p, c) * (1 - r() * 0.006), c, v: Math.round((1 - frac * 0.7) * (2e4 + r() * 2e5)) });
    p = c;
  }
  return out.map(b => ({ ...b, h: s.limit ? Math.min(b.h, s.price) : b.h }));
}
