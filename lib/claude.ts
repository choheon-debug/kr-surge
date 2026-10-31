// 💬 질문: 고른 날짜의 급등주 목록을 주고, 웹 검색으로 공시·뉴스를 확인해 쉬운 한국어로 답한다
import Anthropic from "@anthropic-ai/sdk";
import type { Stock } from "./types";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic());
export const claudeReady = () => !!process.env.ANTHROPIC_API_KEY;
export class ClaudeError extends Error {}

export type ChatMsg = { role: "user" | "assistant"; content: string };

const SYSTEM = `당신은 "급등주 분석" 앱의 상담 도우미다. 사용자는 한국 주식 초보자다. 한국어로, 쉬운 말로, 짧게(휴대폰 화면 5~12줄) 답한다.
- 종목의 급등 이유·공시·뉴스는 반드시 웹 검색으로 최신 내용을 확인하고, 답 끝에 "출처:"로 짧게 적는다. 확인 못 한 내용은 "확인되지 않음"이라고 쓴다. 지어내지 않는다.
- 공시는 DART(dart.fss.or.kr)·KIND(kind.krx.co.kr), 시세는 네이버 금융 등 믿을 만한 곳을 우선한다.
- 매수·매도를 권하지 않는다. "오를까/내릴까"처럼 앞날을 물으면 예측하지 말고, 대신 과거 급등 뒤 흐름·위험 요소(희석, CB 전환, 투자경고, 상장유지) 같은 사실을 알려 준다.
- 어려운 용어(CB, BW, 유상증자, 투자경고, 단기과열, 관리종목, 상장적격성 실질심사 등)는 한 줄로 풀어 설명한다.
- 표 대신 짧은 줄 목록. 굵게는 **…**만 쓴다.`;

export async function chat(date: string, stocks: Stock[] | null, history: ChatMsg[], onText: (t: string) => void, onSearch: () => void) {
  const ctx = stocks
    ? `[${date} 급등주 ${stocks.length}종목]\n${stocks.map((s, i) => `${i + 1}. ${s.name}(${s.code}, ${s.market}, ${s.sector}) ${s.limit ? "상한가 " : ""}+${s.rate}% · 거래대금 ${s.tradeValue}억 · 경보 ${s.warns.join(",") || "없음"} · 앱이 찾은 이유: ${s.reason.text}`).join("\n")}`
    : `[${date}] 앱의 급등주 목록은 아직 예시 자료라 넣지 않았다. 사용자가 말하는 실제 종목은 웹 검색으로 확인해 답한다.`;
  const messages: Anthropic.Beta.BetaMessageParam[] = history.map(m => ({ role: m.role, content: m.content }));
  let toolType: "web_search_20260209" | "web_search_20250305" = "web_search_20260209";
  for (let round = 0; round < 4; round++) {
    let msg: Anthropic.Beta.BetaMessage;
    try {
      const stream = anthropic().beta.messages.stream({
        model: MODEL, max_tokens: 4000, system: `${SYSTEM}\n\n오늘(한국 시간): ${new Date().toISOString()}\n${ctx}`, messages,
        tools: [{ type: toolType, name: "web_search", max_uses: 5 }],
      });
      stream.on("text", onText);
      stream.on("streamEvent", e => { if (e.type === "content_block_start" && e.content_block.type === "server_tool_use") onSearch(); });
      msg = await stream.finalMessage();
    } catch (err) {
      if (err instanceof Anthropic.BadRequestError && toolType === "web_search_20260209" && /web_search/.test(err.message)) { toolType = "web_search_20250305"; round--; continue; }
      console.error(err);
      if (err instanceof Anthropic.AuthenticationError) throw new ClaudeError("Anthropic API 키가 맞지 않아요. Vercel의 ANTHROPIC_API_KEY를 확인해 주세요.");
      if (err instanceof Anthropic.RateLimitError) throw new ClaudeError("요청이 많아 잠시 막혔어요. 1분 뒤 다시 해 주세요.");
      if (err instanceof Anthropic.BadRequestError && /credit|balance/i.test(err.message)) throw new ClaudeError("Anthropic 크레딧이 부족해요.");
      throw new ClaudeError("AI 서버에 문제가 있어요. 잠시 뒤 다시 해 주세요.");
    }
    if (msg.stop_reason !== "pause_turn") return;
    messages.push({ role: "assistant", content: msg.content });
  }
}
