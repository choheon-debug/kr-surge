// GET /api/verify → 상한가 종목을 다음 날까지 들고 있었다면 (최근 30거래일)
import { verify } from "@/lib/data";

export async function GET() {
  return Response.json(await verify());
}
