// GET /api/prices?c=005930,086520 → 지금 가격·등락률 (관심·보유 종목)
import { quotes } from "@/lib/naver";

export async function GET(req: Request) {
  const cs = [...new Set((new URL(req.url).searchParams.get("c") ?? "").toUpperCase().split(",").map(x => x.trim()).filter(x => /^[0-9A-Z]{6}$/.test(x)))].slice(0, 40);
  return Response.json(cs.length ? await quotes(cs) : {});
}
