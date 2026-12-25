// 네이버 증권 (키 없음): 오늘 상승 순위, 종목 정보·수급·뉴스·공시, 일봉·분봉
import { getJson, pool } from "./http";
import type { Bar, Market, Stock } from "./types";

const M = "https://m.stock.naver.com/api", C = "https://api.stock.naver.com/chart/domestic/item";
export const num = (s: unknown) => Number(String(s ?? "").replace(/[,+%원배]/g, "")) || 0;
const d8 = (date: string) => date.replace(/-/g, "");
export const MIN_RATE = 15;

type ListStock = { itemCode: string; stockName: string; stockEndType: string; compareToPreviousPrice?: { name: string }; closePrice: string; compareToPreviousClosePrice: string; fluctuationsRatio: string;
  accumulatedTradingVolume: string; accumulatedTradingValue: string; marketValue: string; localTradedAt: string; tradeStopType?: { name: string } };

/** 오늘(가장 최근 거래일) +15% 이상 종목 (앱은 이 중 상한가만 보여 줌). 30초 저장 */
let upCache: { at: number; v: { date: string; stocks: Stock[] } } | null = null;
export async function upToday(): Promise<{ date: string; stocks: Stock[] } | null> {
  if (upCache && Date.now() - upCache.at < 30_000) return upCache.v;
  const lists = await Promise.all((["KOSPI", "KOSDAQ"] as const).map(mk => getJson<{ stocks?: ListStock[] }>(`${M}/stocks/up/${mk}?page=1&pageSize=100`, { timeout: 8000 })));
  if (lists.every(l => !l?.stocks)) return null;
  const stocks: Stock[] = [];
  let date = "";
  lists.forEach((l, i) => {
    for (const s of l?.stocks ?? []) {
      const rate = num(s.fluctuationsRatio);
      if (s.stockEndType !== "stock" || /스팩/.test(s.stockName) || rate < MIN_RATE) continue;
      date ||= s.localTradedAt.slice(0, 10);
      stocks.push({ code: s.itemCode, name: s.stockName, market: i ? "코스닥" : "코스피", price: num(s.closePrice), change: num(s.compareToPreviousClosePrice), rate,
        limit: s.compareToPreviousPrice?.name === "UPPER_LIMIT" || (rate >= 29.5 && rate <= 30.5), newly: rate > 30.5, tradeValue: Math.round(num(s.accumulatedTradingValue) / 100), volRatio: null, marketCap: num(s.marketValue),
        halted: !!s.tradeStopType?.name && s.tradeStopType.name !== "TRADING" });
    }
  });
  // 거래량 증가: 오늘·전날 거래량 (종목마다 한 번)
  type P = { localTradedAt: string; accumulatedTradingVolume: number }[];
  await pool(stocks.slice(0, 60), 8, async s => {
    const p = await getJson<P>(`${M}/stock/${s.code}/price?pageSize=2&page=1`, { timeout: 6000 });
    if (Array.isArray(p) && p.length === 2 && p[1].accumulatedTradingVolume) s.volRatio = Math.round((p[0].accumulatedTradingVolume / p[1].accumulatedTradingVolume - 1) * 100);
  });
  const v = { date, stocks: stocks.sort((a, b) => b.rate - a.rate) };
  upCache = { at: Date.now(), v };
  return v;
}

/** 일봉 (네이버). from~to: YYYY-MM-DD */
export async function dayBars(code: string, from: string, to: string, revalidate = 600): Promise<Bar[] | null> {
  type R = { localDate: string; closePrice: number; openPrice: number; highPrice: number; lowPrice: number; accumulatedTradingVolume: number }[];
  const j = await getJson<R>(`${C}/${code}/day?startDateTime=${d8(from)}0000&endDateTime=${d8(to)}2359`, { revalidate, timeout: 8000 });
  if (!Array.isArray(j)) return null;
  return j.map(b => ({ t: Date.parse(`${b.localDate.slice(0, 4)}-${b.localDate.slice(4, 6)}-${b.localDate.slice(6)}T15:30:00+09:00`), o: b.openPrice, h: b.highPrice, l: b.lowPrice, c: b.closePrice, v: b.accumulatedTradingVolume }));
}

/** 1분봉 (네이버는 최근 약 1주일만) */
export async function minuteBars(code: string, date: string): Promise<Bar[] | null> {
  type R = { localDateTime: string; currentPrice: number; openPrice: number; highPrice: number; lowPrice: number; accumulatedTradingVolume: number }[];
  const j = await getJson<R>(`${C}/${code}/minute?startDateTime=${d8(date)}0800&endDateTime=${d8(date)}2000`, { revalidate: 60, timeout: 8000 });
  if (!Array.isArray(j) || !j.length) return null;
  const iso = (s: string) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T${s.slice(8, 10)}:${s.slice(10, 12)}:00+09:00`;
  return j.map(b => ({ t: Date.parse(iso(b.localDateTime)), o: b.openPrice, h: b.highPrice, l: b.lowPrice, c: b.currentPrice, v: b.accumulatedTradingVolume }));
}

/** 지금 가격 (관심·보유 종목용) */
export async function quotes(codes: string[]) {
  type B = { stockName: string; closePrice: string; fluctuationsRatio: string; compareToPreviousClosePrice: string; tradeStopType?: { name: string }; stockExchangeType?: { code: string } };
  const r = await pool(codes, 8, async c => [c, await getJson<B>(`${M}/stock/${c}/basic`, { revalidate: 30, timeout: 7000 })] as const);
  return Object.fromEntries(r.map(([c, b]) => [c, b ? { name: b.stockName, price: num(b.closePrice), rate: num(b.fluctuationsRatio), halted: !!b.tradeStopType?.name && b.tradeStopType.name !== "TRADING", market: (b.stockExchangeType?.code === "KS" ? "코스피" : "코스닥") as Market } : null]));
}

/** 종목 화면 자료: 기본 정보, 수급, 뉴스, 공시 */
export async function info(code: string) {
  type I = { stockName: string; totalInfos?: { code: string; value: string }[]; dealTrendInfos?: { bizdate: string; foreignerPureBuyQuant: string; organPureBuyQuant: string; individualPureBuyQuant: string; closePrice: string }[]; consensusInfo?: { priceTargetMean?: string } | null };
  type B = { newlyListed?: boolean; tradeStopType?: { name: string; text: string }; stockExchangeType?: { code: string } };
  type N = { items?: { title: string; officeName: string; datetime: string; mobileNewsUrl?: string; body?: string }[] }[];
  type D = { title: string; datetime: string; disclosureId: number }[];
  const [i, b, n, d] = await Promise.all([
    getJson<I>(`${M}/stock/${code}/integration`, { revalidate: 120, timeout: 8000 }),
    getJson<B>(`${M}/stock/${code}/basic`, { revalidate: 60, timeout: 8000 }),
    getJson<N>(`${M}/news/stock/${code}?pageSize=10&page=1`, { revalidate: 300, timeout: 8000 }),
    getJson<D>(`${M}/stock/${code}/disclosure?pageSize=10&page=1`, { revalidate: 300, timeout: 8000 }),
  ]);
  if (!i && !b) return null;
  const tot = Object.fromEntries((i?.totalInfos ?? []).map(x => [x.code, x.value]));
  const clean = (s: string) => s.replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'");
  return {
    name: i?.stockName ?? "", market: (b?.stockExchangeType?.code === "KS" ? "코스피" : "코스닥") as Market,
    newly: !!b?.newlyListed, halted: !!b?.tradeStopType?.name && b.tradeStopType.name !== "TRADING", tradeState: b?.tradeStopType?.text ?? "",
    facts: { cap: tot.marketValue ?? "", foreign: tot.foreignRate ?? "", per: tot.per ?? "", pbr: tot.pbr ?? "", high52: num(tot.highPriceOf52Weeks), low52: num(tot.lowPriceOf52Weeks), target: i?.consensusInfo?.priceTargetMean ? num(i.consensusInfo.priceTargetMean) : null },
    flows: (i?.dealTrendInfos ?? []).map(x => ({ date: `${x.bizdate.slice(0, 4)}-${x.bizdate.slice(4, 6)}-${x.bizdate.slice(6)}`, foreign: num(x.foreignerPureBuyQuant), inst: num(x.organPureBuyQuant), person: num(x.individualPureBuyQuant), close: num(x.closePrice) })),
    news: (n ?? []).flatMap(g => g.items ?? []).slice(0, 10).map(x => ({ title: clean(x.title), source: x.officeName, at: `${x.datetime.slice(0, 4)}-${x.datetime.slice(4, 6)}-${x.datetime.slice(6, 8)} ${x.datetime.slice(8, 10)}:${x.datetime.slice(10, 12)}`, url: x.mobileNewsUrl ?? "", body: clean(x.body ?? "").slice(0, 200) })),
    disclosures: (d ?? []).slice(0, 10).map(x => ({ title: clean(x.title).replace(/^\S+\(주\)\s*/, ""), at: x.datetime.slice(0, 16).replace("T", " "), url: `https://m.stock.naver.com/domestic/stock/${code}/disclosure/${x.disclosureId}` })),
  };
}
