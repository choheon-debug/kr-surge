// GET /api/stock?d=2026-10-30&code=123456 → 종목 분석
import { detail } from "@/lib/data";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, d = q.get("d") ?? "", code = q.get("code") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^\w{6}$/.test(code)) return Response.json({ error: "요청 형식이 맞지 않아요." }, { status: 400 });
  const r = await detail(d, code);
  return r ? Response.json(r) : Response.json({ error: "종목을 찾지 못했어요." }, { status: 404 });
}
