// GET /api/chart?d=2026-10-30&code=086520&m=코스닥&i=1m|5m|1d → 차트 봉 (실제 종목은 Yahoo, 예시 종목은 예시 봉)
import { mockBars, mockDay } from "@/lib/mock";
import { intraday } from "@/lib/yahoo";
import type { Market } from "@/lib/types";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, d = q.get("d") ?? "", code = q.get("code") ?? "", m = q.get("m") as Market, i = q.get("i") ?? "5m";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^\w{6}$/.test(code) || !["코스피", "코스닥"].includes(m) || !["1m", "5m", "1d"].includes(i))
    return Response.json({ error: "요청 형식이 맞지 않아요." }, { status: 400 });
  const c = await intraday(code, m, d, i as "1m");
  if (c?.bars.length) return Response.json({ bars: c.bars, prevClose: c.meta.chartPreviousClose ?? null, mock: false });
  const s = mockDay(d).find(x => x.code === code);
  if (s) { const bars = mockBars(d, s, i as "1m"); return Response.json({ bars, prevClose: s.price / (1 + s.rate / 100), mock: true }); }
  return Response.json({ error: i === "1m" ? "1분봉은 최근 7일까지만 있어요. 5분봉으로 봐 주세요." : "차트 자료를 찾지 못했어요." }, { status: 404 });
}
