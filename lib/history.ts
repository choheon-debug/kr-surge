// 지난 날짜 급등주 기록 (data/days/YYYY-MM.json). GitHub Actions가 매일 장 마감 뒤 더한다.
// 앱은 GitHub에 올라간 최신 파일을 읽고(10분 저장), 못 읽으면 함께 배포된 파일을 읽는다.
import fs from "node:fs/promises";
import path from "node:path";
import { getJson } from "./http";
import type { Market, Stock } from "./types";

export type Rec = { c: string; n: string; m: Market; p: number; r: number; lim: boolean; tv: number; vr: number | null; cap: number; next: number | null; est?: 1; nl?: 1 };
const RAW = "https://raw.githubusercontent.com/choheon-debug/kr-surge/main/data";

export async function month(m: string): Promise<Record<string, Rec[]>> {
  const j = await getJson<Record<string, Rec[]>>(`${RAW}/days/${m}.json`, { revalidate: 600, timeout: 8000 });
  if (j) return j;
  try { return JSON.parse(await fs.readFile(path.join(process.cwd(), "data", "days", `${m}.json`), "utf8")); } catch { return {}; }
}

export async function stockList(): Promise<{ c: string; n: string; m: Market }[]> {
  const j = await getJson<{ c: string; n: string; m: Market }[]>(`${RAW}/stocks.json`, { revalidate: 86400, timeout: 8000 });
  if (j) return j;
  try { return JSON.parse(await fs.readFile(path.join(process.cwd(), "data", "stocks.json"), "utf8")); } catch { return []; }
}

export const toStock = (x: Rec): Stock => ({
  code: x.c, name: x.n, market: x.m, price: x.p, change: Math.round(x.p - x.p / (1 + x.r / 100)), rate: x.r, limit: x.lim, newly: !!x.nl,
  tradeValue: x.tv, volRatio: x.vr, marketCap: x.cap, est: !!x.est, halted: false, after: { next: x.next, now: null },
});

/** 지난 몇 달 기록에서 이 종목의 급등일들 */
export async function pastSurges(code: string, months: string[]) {
  const all = await Promise.all(months.map(month));
  return all.flatMap(o => Object.entries(o).flatMap(([d, l]) => l.filter(x => x.c === code).map(x => ({ date: d, ...x })))).sort((a, b) => a.date.localeCompare(b.date));
}
