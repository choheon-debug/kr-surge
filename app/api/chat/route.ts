// POST /api/chat {date, messages} → SSE: 답변 글자를 차례로
import { z } from "zod";
import { chat, claudeReady, ClaudeError } from "@/lib/claude";
import { day } from "@/lib/data";

export const runtime = "nodejs";
export const maxDuration = 120;

const Body = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) })).min(1).max(20),
});

export async function POST(req: Request) {
  if (!claudeReady()) return Response.json({ error: "질문 기능은 Anthropic 키(ANTHROPIC_API_KEY)를 넣은 뒤에 쓸 수 있어요." }, { status: 400 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success || parsed.data.messages.at(-1)?.role !== "user") return Response.json({ error: "질문 내용이 맞지 않아요." }, { status: 400 });
  const { date, messages } = parsed.data;
  const d = await day(date);
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(c) {
      const send = (o: object) => c.enqueue(enc.encode(`data: ${JSON.stringify(o)}\n\n`));
      let n = 0;
      try {
        await chat(date, d.mock ? null : d.stocks, messages, text => send({ type: "text", text }), () => send({ type: "status", text: `공시·뉴스 검색 중… (${++n}회)` }));
        send({ type: "done" });
      } catch (e) { send({ type: "error", message: e instanceof ClaudeError ? e.message : "답변 중 문제가 생겼어요." }); }
      finally { c.close(); }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform" } });
}
