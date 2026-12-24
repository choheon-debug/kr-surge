// GET /api/chart?d=2026-10-30&code=086520&m=코스닥&i=1m|5m|1d → 차트 봉 (네이버: 분봉은 최근 약 1주, 그보다 앞은 Yahoo 5분봉)
import { dayBars, minuteBars } from "@/lib/naver";
import { intraday } from "@/lib/yahoo";
import { addDays, todayKst } from "@/lib/time";
import type { Bar, Market } from "@/lib/types";

const five = (bars: Bar[]) => {
  const out: Bar[] = [];
  for (const b of bars) {
    const k = Math.floor(b.t / 300_000) * 300_000, l = out.at(-1);
    if (l && l.t === k) { l.h = Math.max(l.h, b.h); l.l = Math.min(l.l, b.l); l.c = b.c; l.v += b.v; } else out.push({ ...b, t: k });
  }
  return out;
};

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, d = q.get("d") ?? "", code = (q.get("code") ?? "").toUpperCase(), m = q.get("m") as Market, i = q.get("i") ?? "5m";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^[0-9A-Z]{6}$/.test(code) || !["코스피", "코스닥"].includes(m) || !["1m", "5m", "1d"].includes(i))
    return Response.json({ error: "요청 형식이 맞지 않아요." }, { status: 400 });
  if (i === "1d") {
    const bars = await dayBars(code, addDays(d, -180), todayKst(), 600);
    return bars?.length ? Response.json({ bars }) : Response.json({ error: "차트 자료를 찾지 못했어요." }, { status: 404 });
  }
  const [mb, db] = await Promise.all([minuteBars(code, d), dayBars(code, addDays(d, -10), d, 600)]);
  const prev = db && db.length > 1 ? db.at(-2)!.c : null;
  if (mb?.length) return Response.json({ bars: i === "5m" ? five(mb) : mb, prevClose: prev });
  const y = i === "5m" ? await intraday(code, m, d, "5m") : null;
  if (y?.bars.length) return Response.json({ bars: y.bars, prevClose: prev ?? y.meta.chartPreviousClose ?? null });
  return Response.json({ error: i === "1m" ? "1분봉은 최근 약 1주일만 있어요. 5분봉이나 일봉으로 봐 주세요." : "이 날 분봉 자료를 찾지 못했어요. 일봉으로 봐 주세요." }, { status: 404 });
}
