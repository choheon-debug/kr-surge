// GET /api/stocks → 전 종목 이름표 (검색용, 하루 저장)
import { stockList } from "@/lib/history";

export async function GET() {
  return Response.json(await stockList(), { headers: { "Cache-Control": "public, max-age=86400" } });
}
