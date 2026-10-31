"use client";
// 종목 분석: 헤더(자세히) · 급등 원인 · 공시 · 뉴스 · 수급 · 리스크 · 과거 급등 이후 (나머지는 간단히)
import { useEffect, useState } from "react";
import { krw, prettyDate, signed } from "@/lib/time";
import type { Detail, Stock } from "@/lib/types";
import Chart from "./Chart";

type Props = { date: string; stock: Stock; onBack: () => void; watched: boolean; onWatch: () => void; onAsk: () => void };

export default function StockDetail({ date, stock: s, onBack, watched, onWatch, onAsk }: Props) {
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    fetch(`/api/stock?d=${date}&code=${s.code}`).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setD(j); })
      .catch(e => setErr(e.message || "종목 정보를 불러오지 못했어요."));
  }, [date, s.code]);

  const badge = { "호재 공시": "tag-g", 뉴스: "tag-n", 테마: "tag-a", "이유 불명": "tag-r" } as const;
  const tone = { 긍정: "tag-g", 부정: "tag-r", 중립: "tag-n" } as const;
  const lv = { ok: "text-[var(--acc)]", mid: "text-[var(--amber)]", bad: "up" } as const;
  return (
    <div>
      <button onClick={onBack} className="mb-2 text-sm font-bold muted">‹ {prettyDate(date)}</button>
      <section className="card mb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0"><div className="text-xs muted">{s.market} · {s.code}</div><h1 className="text-[1.4rem] font-extrabold leading-snug">{s.name}</h1></div>
          <div className="shrink-0 text-right"><div className="num text-[1.4rem] font-extrabold up">{s.price.toLocaleString()}</div>
            <div className="num font-bold up">▲{s.change.toLocaleString()} (+{s.rate.toFixed(1)}%)</div></div>
        </div>
        {d && <div className="mt-2 text-sm">
          {[
            ["시가총액", `${krw(s.marketCap)} (${d.rank})`],
            ["거래대금", `${krw(s.tradeValue)} · 거래량 +${s.volRatio.toLocaleString()}%`],
            ["52주 범위", `${d.range52[0].toLocaleString()} ~ ${d.range52[1].toLocaleString()}${s.price >= d.range52[1] ? " (신고가)" : ""}`],
            ["외국인 비율", `${d.foreign}%`],
            ["업종 · 국가", `${d.industry} · ${d.country}`],
            ["분석 시각", new Date(d.at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })],
          ].map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-t border-[var(--line)] py-1.5 first:border-0"><span className="shrink-0 muted">{k}</span><b className="text-right">{v}</b></div>)}
        </div>}
      </section>
      <Chart code={s.code} market={s.market} date={date} />
      {err && <p className="card mb-3 text-sm text-[var(--red)]">{err}</p>}
      {!d && !err && <p className="card mb-3 text-center muted">분석 불러오는 중…</p>}
      {d && <>
        {d.mock && <p className="card mb-3 !bg-[var(--amber2)] text-sm text-[var(--amber)]">🧪 예시 분석이에요. 실제 자료 연결 뒤 공시·뉴스를 검색해 정리해요.</p>}
        <section className="card mb-3"><div className="mb-1 flex items-center justify-between"><b>🔎 급등 원인</b><span className={`tag ${badge[d.reasonBadge]}`}>{d.reasonBadge}</span></div><p>{d.reasonText}</p></section>
        <section className="card mb-3"><b>📄 최근 공시</b>
          {d.disclosures.map((x, i) => <div key={i} className="border-t border-[var(--line)] py-1.5 text-sm first-of-type:border-0"><b>{x.title}</b> <span className="text-xs muted">{x.date}</span></div>)}</section>
        <section className="card mb-3"><b>📰 뉴스</b>
          {d.news.map((x, i) => <div key={i} className="border-t border-[var(--line)] py-1.5 text-sm first-of-type:border-0"><span className={`tag ${tone[x.tone]} mr-1`}>{x.tone}</span>{x.title} <span className="text-xs muted">{x.source} · {x.date}</span></div>)}</section>
        {d.flows && <section className="card mb-3"><b>👥 오늘 수급 (순매수)</b>
          <div className="mt-1 grid grid-cols-3 text-center text-sm">{([["외국인", d.flows.foreign], ["기관", d.flows.inst], ["개인", d.flows.person]] as const).map(([k, v]) =>
            <div key={k}><div className="text-xs muted">{k}</div><b className={`num ${v > 0 ? "up" : v < 0 ? "dn" : ""}`}>{v > 0 ? "+" : v < 0 ? "−" : ""}{Math.abs(v)}억</b></div>)}</div></section>}
        <section className="card mb-3"><b>⚠️ 리스크 체크</b>
          {d.risks.map(x => <div key={x.label} className="flex justify-between border-t border-[var(--line)] py-1.5 text-sm first-of-type:border-0"><span className="muted">{x.label}</span><b className={lv[x.level]}>{x.value}</b></div>)}</section>
        {d.history && <section className="card mb-3"><b>📈 이 종목 과거 급등 이후</b>
          <div className="mt-1 flex justify-between text-sm"><span className="muted">최근 급등 {d.history.n}번 평균</span>
            <span>다음 날 <b className={d.history.next < 0 ? "dn" : "up"}>{signed(d.history.next)}</b> · 1주 뒤 <b className={d.history.week < 0 ? "dn" : "up"}>{signed(d.history.week)}</b></span></div></section>}
      </>}
      <p className="card mb-3 !bg-[var(--amber2)] text-sm text-[#7a5413]">⚠️ 투자 권유가 아니에요. 급등 다음 날은 크게 떨어지는 경우가 많아요.</p>
      <div className="flex gap-2">
        <button className={`btn flex-1 ${watched ? "btn-gray" : "btn-fill"}`} onClick={onWatch}>{watched ? "★ 관심 빼기" : "⭐ 관심 추가"}</button>
        <button className="btn btn-out flex-1" onClick={onAsk}>💬 질문하기</button>
      </div>
    </div>
  );
}
