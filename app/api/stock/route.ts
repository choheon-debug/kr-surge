// GET /api/stock?d=2026-10-30&code=123456 → 종목 화면 (그날 값·정보·수급·뉴스·공시·과거 급등)
import { detail } from "@/lib/data";
export const maxDuration = 60;

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, d = q.get("d") ?? "", code = (q.get("code") ?? "").toUpperCase();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^[0-9A-Z]{6}$/.test(code)) return Response.json({ error: "요청 형식이 맞지 않아요." }, { status: 400 });
  const r = await detail(d, code).catch(e => { console.error(e); return null; });
  return r ? Response.json(r) : Response.json({ error: "종목 정보를 찾지 못했어요." }, { status: 404 });
}
