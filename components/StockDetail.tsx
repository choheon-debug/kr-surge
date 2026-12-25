"use client";
// 종목 분석: 헤더(자세히) · 📈 차트 · 📒 내 매매 · 🔎 급등 이유(AI) · 📄 공시 · 📰 뉴스 · 👥 수급 · ⚠️ 리스크 · 📈 과거 급등 뒤
import { useEffect, useState } from "react";
import { krw, prettyDate, signed } from "@/lib/time";
import type { Analysis } from "@/lib/claude";
import type { Detail, Market } from "@/lib/types";
import Chart from "./Chart";
import { TradeRow } from "./Journal";
import { compute, px, type Side, type Trade } from "@/lib/journal";

export type Pick = { code: string; name: string; market?: Market };
type Props = { date: string; pick: Pick; onBack: () => void; watched: boolean; onWatch: (d: Detail | null) => void; onAsk: (name: string) => void;
  trades: Trade[]; onTrade: (s: Side, name: string, price?: number) => void; onEditTrade: (t: Trade) => void };
const KIND = { "호재 공시": "tag-g", 뉴스: "tag-n", 테마: "tag-a", "이유 불명": "tag-r", 악재: "tag-r" } as const;
const TONE = { 긍정: "tag-g", 부정: "tag-r", 중립: "tag-n" } as const;
const LV = { ok: "text-[var(--acc)]", mid: "text-[var(--amber)]", bad: "up" } as const;
const vol = (v: number | null) => v == null ? "" : v >= 900 ? `거래량 ${Math.round(v / 100 + 1).toLocaleString()}배` : `거래량 ${v > 0 ? "+" : ""}${v.toLocaleString()}%`;
const qtyEok = (q: number, price: number) => { const e = (q * price) / 1e8; return `${e > 0 ? "+" : e < 0 ? "−" : ""}${Math.abs(e) >= 10 ? Math.round(Math.abs(e)).toLocaleString() : Math.abs(e).toFixed(1)}억`; };

export default function StockDetail({ date, pick, onBack, watched, onWatch, onAsk, trades, onTrade, onEditTrade }: Props) {
  const [d, setD] = useState<Detail | null>(null), [derr, setDerr] = useState("");
  const [a, setA] = useState<{ analysis: Analysis; at: string } | null>(null);
  const [busy, setBusy] = useState(false), [status, setStatus] = useState(""), [err, setErr] = useState("");
  useEffect(() => {
    setD(null); setDerr(""); setA(null);
    fetch(`/api/stock?d=${date}&code=${pick.code}`).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setD(j); })
      .catch(e => setDerr(e.message || "종목 정보를 불러오지 못했어요."));
  }, [date, pick.code]);

  const s = d?.stock, name = d?.name || pick.name || pick.code, market = d?.market || pick.market || "코스닥";
  const analyze = async (refresh = false) => {
    setBusy(true); setErr(""); setStatus("요청 보내는 중…");
    const facts = [`시장 ${market}`, s ? `그날 등락률 ${s.rate}% · 종가 ${s.price}원 · 거래대금 약 ${s.tradeValue}억${s.limit ? " · 상한가" : ""}` : "",
      d?.disclosures.length ? `최근 공시: ${d.disclosures.slice(0, 5).map(x => `${x.at.slice(0, 10)} ${x.title}`).join(" / ")}` : "",
      d?.news.length ? `최근 뉴스: ${d.news.slice(0, 5).map(x => `${x.at.slice(0, 10)} ${x.title}`).join(" / ")}` : ""].filter(Boolean).join("\n");
    try {
      const res = await fetch(`/api/analyze${refresh ? "?refresh=1" : ""}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: pick.code, name, date, facts }) });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => null))?.error || "분석을 시작하지 못했어요");
      const reader = res.body.getReader(), dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split("\n\n"); buf = parts.pop() ?? "";
        for (const p of parts) {
          if (!p.startsWith("data: ")) continue;
          const e = JSON.parse(p.slice(6));
          if (e.type === "status") setStatus(e.text);
          else if (e.type === "error") throw new Error(e.message);
          else if (e.type === "result") setA({ analysis: e.analysis, at: e.at });
        }
      }
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const up = (s?.rate ?? 0) >= 0, f = d?.facts;
  // 그날 전후 공시·뉴스 (그날 앞 3일 ~ 뒤 1일)를 먼저
  const near = (at: string) => at.slice(0, 10) >= shift(date, -3) && at.slice(0, 10) <= shift(date, 1);
  const flowDay = d?.flows.find(x => x.date === date) ?? d?.flows[0];
  return (
    <div>
      <button onClick={onBack} className="mb-2 text-sm font-bold muted">‹ {prettyDate(date)}</button>
      <section className="card mb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0"><div className="text-xs muted">{market} · {pick.code}</div><h1 className="text-[1.35rem] font-extrabold leading-snug">{name}</h1>
            <div className="mt-0.5 flex flex-wrap gap-1">{d?.halted && <span className="tag tag-r">⏸ 거래정지 · {d.tradeState}</span>}{(d?.newly || s?.newly) && <span className="tag tag-a">🆕 신규상장</span>}
              {a && a.analysis.themes.map(t => <span key={t} className="tag tag-n">#{t}</span>)}</div></div>
          <div className="shrink-0 text-right"><div className={`num text-[1.35rem] font-extrabold ${up ? "up" : "dn"}`}>{s ? s.price.toLocaleString() : "–"}</div>
            {s && <div className={`num font-bold ${up ? "up" : "dn"}`}>{s.limit ? "상한가 " : ""}{signed(s.rate)}</div>}</div>
        </div>
        {!d && !derr && <p className="mt-2 text-sm muted">불러오는 중…</p>}
        {derr && <p className="mt-2 text-sm text-[var(--red)]">{derr}</p>}
        {d && <div className="mt-2 text-sm">
          {[
            ["그날", s ? `${s.est ? "거래대금 약 " : "거래대금 "}${krw(s.tradeValue)}${s.volRatio != null ? ` · ${vol(s.volRatio)}` : ""}` : "이 날 시세가 없어요"],
            ["시가총액", f?.cap ? `${f.cap}원` : "–"],
            ["52주 범위", f?.low52 ? `${f.low52.toLocaleString()} ~ ${f.high52.toLocaleString()}${s && s.price >= f.high52 ? " (신고가)" : ""}` : "–"],
            ["외국인 · PER · PBR", [f?.foreign, f?.per, f?.pbr].map(x => x || "–").join(" · ")],
            ...(a ? [["업종", a.analysis.sector]] : []),
            ...(s?.after && (s.after.next != null || s.after.now != null) ? [["그 뒤", `다음 날 ${s.after.next == null ? "–" : signed(s.after.next)} · 지금 ${s.after.now == null ? "–" : signed(s.after.now)}`]] : []),
          ].map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-t border-[var(--line)] py-1.5 first:border-0"><span className="shrink-0 muted">{k}</span><b className="text-right">{v}</b></div>)}
        </div>}
      </section>

      <Chart code={pick.code} market={market} date={date} />

      {(() => { const { closed, positions } = compute(trades), pos = positions[0], cm = new Map(closed.map(c => [c.trade.id, c]));
        return <section className="card mb-3">
          <div className="mb-1 flex items-baseline justify-between"><b>📒 내 매매</b>{pos ? <span className="text-xs muted">보유 {pos.qty.toLocaleString()}주 · 평단 {px(pos.avg)}</span> : <span className="text-xs muted">{trades.length ? "보유 없음" : "기록 없음"}</span>}</div>
          {[...trades].sort((x, y) => y.date.localeCompare(x.date) || y.at - x.at).map(t => <TradeRow key={t.id} t={t} c={cm.get(t.id)} onEdit={() => onEditTrade(t)} />)}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button className="btn !bg-[var(--up)] text-white" onClick={() => onTrade("buy", name, s?.price)}>＋ 매수 기록</button>
            <button className="btn !bg-[var(--dn)] text-white" disabled={!pos} onClick={() => onTrade("sell", name, s?.price)}>－ 매도 기록</button>
          </div>
        </section>; })()}

      <section className="card mb-3">
        <div className="mb-1 flex items-center justify-between"><b>🔎 급등 이유</b>{a && <span className={`tag ${KIND[a.analysis.kind]}`}>{a.analysis.kind}</span>}</div>
        {!a && !busy && <><p className="text-sm muted">AI가 공시(DART·KIND)·뉴스를 검색해서 왜 올랐는지, 위험 요소(투자경고·CB·유상증자 등)를 정리해요. 약 1분 · 크레딧 조금.</p>
          <button className="btn btn-fill mt-2 w-full" onClick={() => analyze()}>🔎 이유 분석하기</button></>}
        {busy && <p className="flex items-center gap-2 text-sm font-bold"><span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--acc2)] border-t-[var(--acc)]" />{status || "공시·뉴스 확인 중…"}</p>}
        {err && <p className="mt-1 text-sm text-[var(--red)]">{err}</p>}
        {a && <>
          <p>{a.analysis.summary}</p>
          {!busy && <button className="mt-2 text-xs font-bold text-[var(--acc)]" onClick={() => analyze(true)}>↻ 다시 분석</button>}
        </>}
      </section>

      {a && !!a.analysis.risks.length && <section className="card mb-3"><b>⚠️ 리스크 체크</b>
        {a.analysis.risks.map(x => <div key={x.label} className="flex justify-between gap-3 border-t border-[var(--line)] py-1.5 text-sm first-of-type:border-0"><span className="muted">{x.label}</span><b className={`text-right ${LV[x.level]}`}>{x.value}</b></div>)}
        {!!a.analysis.sources.length && <details className="mt-2 text-sm"><summary className="muted">출처 {a.analysis.sources.length}건</summary>
          <ol className="mt-1 list-decimal pl-5">{a.analysis.sources.map((x, i) => <li key={i}><a className="text-[var(--acc)] underline" href={x.url} target="_blank" rel="noopener noreferrer">{x.title}</a></li>)}</ol></details>}
      </section>}

      {d && <>
        <section className="card mb-3"><b>📄 최근 공시</b>
          {!d.disclosures.length && <p className="text-sm muted">최근 공시가 없어요.</p>}
          {d.disclosures.map((x, i) => <a key={i} href={x.url} target="_blank" rel="noopener noreferrer" className={`block border-t border-[var(--line)] py-1.5 text-sm first-of-type:border-0 ${near(x.at) ? "" : "opacity-70"}`}>
            {near(x.at) && <span className="tag tag-g mr-1">그날 전후</span>}<b>{x.title}</b> <span className="text-xs muted">{x.at.slice(5, 16).replace("-", "/")}</span></a>)}</section>
        <section className="card mb-3"><b>📰 뉴스</b>
          {a && a.analysis.news.map((n, i) => <a key={`a${i}`} href={n.url} target="_blank" rel="noopener noreferrer" className="block border-t border-[var(--line)] py-1.5 text-sm first-of-type:border-0">
            <span className={`tag ${TONE[n.tone]} mr-1`}>{n.tone}</span>{n.title} <span className="text-xs muted">{n.source} · {n.date}</span></a>)}
          {!d.news.length && !a && <p className="text-sm muted">최근 뉴스가 없어요.</p>}
          {d.news.map((x, i) => <a key={i} href={x.url} target="_blank" rel="noopener noreferrer" className={`block border-t border-[var(--line)] py-1.5 text-sm first-of-type:border-0 ${near(x.at) ? "" : "opacity-70"}`}>
            {x.title} <span className="text-xs muted">{x.source} · {x.at.slice(5, 16).replace("-", "/")}</span></a>)}</section>
        {flowDay && <section className="card mb-3"><div className="flex items-baseline justify-between"><b>👥 수급 (순매수)</b><span className="text-xs muted">{prettyDate(flowDay.date)} · 금액은 어림</span></div>
          <div className="mt-1 grid grid-cols-3 text-center text-sm">{([["외국인", flowDay.foreign], ["기관", flowDay.inst], ["개인", flowDay.person]] as const).map(([k, v]) =>
            <div key={k}><div className="text-xs muted">{k}</div><b className={`num ${v > 0 ? "up" : v < 0 ? "dn" : ""}`}>{qtyEok(v, flowDay.close)}</b><div className="text-[0.65rem] muted">{v > 0 ? "+" : ""}{v.toLocaleString()}주</div></div>)}</div></section>}
        {d.history && <section className="card mb-3"><b>📈 이 종목 과거 상한가 뒤</b>
          <div className="mt-1 flex justify-between text-sm"><span className="muted">최근 7개월 (이 날 말고) 상한가 {d.history.n}번 평균</span>
            <span>다음 날 <b className={(d.history.next ?? 0) < 0 ? "dn" : "up"}>{d.history.next == null ? "–" : signed(d.history.next)}</b> · 1주 뒤 <b className={(d.history.week ?? 0) < 0 ? "dn" : "up"}>{d.history.week == null ? "–" : signed(d.history.week)}</b></span></div>
          {d.history.list.map(x => <div key={x.date} className="flex justify-between border-t border-[var(--line)] py-1 text-xs first-of-type:mt-1"><span className="muted">{prettyDate(x.date)} +{x.rate.toFixed(1)}%</span><b className={(x.next ?? 0) < 0 ? "dn" : "up"}>다음 날 {x.next == null ? "–" : signed(x.next)}</b></div>)}
        </section>}
      </>}

      <p className="card mb-3 !bg-[var(--amber2)] text-sm text-[#7a5413]">⚠️ 투자 권유가 아니에요. 급등 다음 날은 크게 떨어지는 경우가 많아요.</p>
      <div className="flex gap-2">
        <button className={`btn flex-1 ${watched ? "btn-gray" : "btn-fill"}`} onClick={() => onWatch(d)}>{watched ? "★ 관심 빼기" : "⭐ 관심 추가"}</button>
        <button className="btn btn-out flex-1" onClick={() => onAsk(name)}>💬 질문하기</button>
      </div>
    </div>
  );
}

const shift = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
