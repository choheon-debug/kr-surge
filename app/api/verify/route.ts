// GET /api/verify → 급등주를 다음 날 샀다면 (최근 30거래일)
import { verify } from "@/lib/data";

export async function GET() {
  return Response.json(await verify());
}
