// GET /api/day?d=2026-10-30 → 그날 상한가 종목
import { day } from "@/lib/data";
export const maxDuration = 60;

export async function GET(req: Request) {
  const d = new URL(req.url).searchParams.get("d") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return Response.json({ error: "날짜 형식이 맞지 않아요." }, { status: 400 });
  try { return Response.json(await day(d)); }
  catch (e) { console.error(e); return Response.json({ error: "상한가 종목을 불러오지 못했어요. 잠시 뒤 다시 해 주세요." }, { status: 500 }); }
}
