// GET /api/month?m=2026-10 → 날짜별 급등 종목 수 (+15% 이상)·상한가 수
import { monthCounts } from "@/lib/data";

export async function GET(req: Request) {
  const m = new URL(req.url).searchParams.get("m") ?? "";
  if (!/^\d{4}-\d{2}$/.test(m)) return Response.json({ error: "달 형식이 맞지 않아요." }, { status: 400 });
  return Response.json(await monthCounts(m));
}
