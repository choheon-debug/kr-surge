// Yahoo 시세 (키 없음): 한국 종목도 지원 (코스피 005930.KS, 코스닥 086520.KQ). 분봉·일봉 차트용
import { getJson } from "./http";
import { kstDate } from "./time";
import type { Bar, Market } from "./types";

type Chart = { chart?: { result?: Array<{
  meta: { regularMarketPrice?: number; chartPreviousClose?: number; longName?: string; shortName?: string };
  timestamp?: number[]; indicators?: { quote?: Array<{ open?: (number | null)[]; high?: (number | null)[]; low?: (number | null)[]; close?: (number | null)[]; volume?: (number | null)[] }> };
}> } };

export const yahooSymbol = (code: string, market: Market) => `${code}.${market === "코스피" ? "KS" : "KQ"}`;

async function chart(symbol: string, q: string, revalidate?: number) {
  const j = await getJson<Chart>(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?${q}`, { revalidate, timeout: 8000 });
  const r = j?.chart?.result?.[0];
  if (!r) return null;
  const k = r.indicators?.quote?.[0] ?? {};
  const bars: Bar[] = (r.timestamp ?? []).flatMap((t, i) => {
    const c = k.close?.[i];
    return c == null ? [] : [{ t: t * 1000, o: k.open?.[i] ?? c, h: k.high?.[i] ?? c, l: k.low?.[i] ?? c, c, v: k.volume?.[i] ?? 0 }];
  });
  return { meta: r.meta, bars };
}
const sec = (date: string, addDays = 0) => Math.floor(new Date(`${date}T00:00:00+09:00`).getTime() / 1000) + addDays * 86400;

/** 1분(최근 7일)·5분(60일)·일봉(6개월). 분봉은 그날(한국 시간) 것만 */
export async function intraday(code: string, market: Market, date: string, interval: "1m" | "5m" | "1d") {
  const s = yahooSymbol(code, market);
  if (interval === "1d") return chart(s, "interval=1d&range=6mo", 3600);
  return chart(s, `interval=${interval}&period1=${sec(date)}&period2=${sec(date, 1)}`, 120)
    .then(c => c && { ...c, bars: c.bars.filter(b => kstDate(b.t) === date) });
}
