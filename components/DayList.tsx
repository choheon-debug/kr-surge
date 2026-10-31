"use client";
// 그날 급등주 목록: 상한가 / +15% 이상 / 거래대금 급증. 지난 날짜는 "그 뒤" 결과까지
import { useState } from "react";
import { isTradingDay, krw, prettyDate, signed, todayKst } from "@/lib/time";
import type { Day, Stock } from "@/lib/types";

type Props = { date: string; day: Day | null; loading: boolean; err: string; onOpen: (s: Stock) => void };
const FILTERS = ["상한가", "+15% 이상", "거래대금 급증"] as const;

export default function DayList({ date, day, loading, err, onOpen }: Props) {
  const [f, setF] = useState<(typeof FILTERS)[number]>("+15% 이상");
  const all = day?.stocks ?? [];
  const list = f === "상한가" ? all.filter(s => s.limit) : f === "거래대금 급증" ? [...all].sort((a, b) => b.tradeValue - a.tradeValue) : all;
  const past = date < todayKst();
  const withNext = all.filter(s => s.after?.next != null);
  const avgNext = withNext.length ? withNext.reduce((a, s) => a + s.after!.next!, 0) / withNext.length : null;

  return (
    <section>
      <div className="mx-1 mb-2 mt-4 flex items-baseline justify-between">
        <h2 className="text-lg font-extrabold">{prettyDate(date)}</h2>
        <span className="text-xs muted">{day ? `${all.length}종목 · 상한가 ${all.filter(s => s.limit).length}${day.mock ? " · 예시" : ""}` : ""}</span>
      </div>
      {day?.mock && <p className="card mb-3 !bg-[var(--amber2)] text-sm text-[var(--amber)]">🧪 예시 종목·숫자예요. 한국투자증권 키를 넣으면 실제 급등주가 나와요.</p>}
      {loading && <p className="card text-center muted">급등주를 불러오는 중…</p>}
      {err && <p className="card text-sm text-[var(--red)]">{err}</p>}
      {day && !all.length && <p className="card text-center muted">{!isTradingDay(date) ? "휴장일이에요." : date > todayKst() ? "아직 오지 않은 날이에요." : "+15% 넘게 오른 종목이 없어요."}</p>}

      {!!all.length && <>
        <div className="mb-2 flex gap-1.5 overflow-x-auto">
          {FILTERS.map(x => <button key={x} onClick={() => setF(x)} className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-bold ${f === x ? "bg-[var(--acc)] text-white" : "bg-white muted"}`}>
            {x}{x === "상한가" ? ` ${all.filter(s => s.limit).length}` : x === "+15% 이상" ? ` ${all.length}` : ""}</button>)}
        </div>
        <div className="mx-1 mb-2 flex justify-between text-xs muted">
          <span>{day!.live ? <><b className="up">● 장중</b> {day!.asOf} 기준</> : "장 마감 기준 (15:30)"}</span>
          {day!.live && <span>30초마다 새로고침</span>}
        </div>
        {past && avgNext != null && (
          <div className="card mb-2.5 !bg-[var(--acc2)]">
            <b>📊 이 날 급등주, 다음 날엔?</b>
            <div className="mt-1 flex justify-between text-sm"><span className="muted">다음 날 평균</span><b className={avgNext < 0 ? "dn" : "up"}>{signed(avgNext)}</b></div>
            <div className="flex justify-between text-sm"><span className="muted">다음 날 오른 종목</span><b>{withNext.length}개 중 {withNext.filter(s => s.after!.next! > 0).length}개</b></div>
          </div>
        )}
        {!list.length && <p className="card text-center muted">이 조건에 맞는 종목이 없어요.</p>}
        {list.map((s, i) => <StockCard key={s.code} n={i + 1} s={s} onOpen={() => onOpen(s)} />)}
      </>}
    </section>
  );
}

const WARN_CLS: Record<string, string> = { 투자경고: "tag-r", 투자위험: "tag-r", 관리종목: "tag-r" };

export function StockCard({ n, s, onOpen }: { n: number; s: Stock; onOpen: () => void }) {
  return (
    <article className="card mb-2.5 cursor-pointer" onClick={onOpen}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0"><div className="text-xs font-semibold muted">{n}. {s.market} · {s.sector}</div><div className="truncate text-[1.1rem] font-extrabold">{s.name}</div></div>
        <div className="shrink-0 text-right"><div className="num text-[1.1rem] font-extrabold up">{s.price.toLocaleString()}</div>
          <span className={`num inline-block rounded-lg px-2 py-0.5 text-sm font-extrabold text-white ${s.limit ? "bg-[#b91c1c]" : "bg-[var(--up)]"}`}>{s.limit ? "상한가 " : ""}+{s.rate.toFixed(1)}%</span></div>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
        <Box k="거래대금" v={krw(s.tradeValue)} /><Box k="거래량 증가" v={`+${s.volRatio.toLocaleString()}%`} up /><Box k="시가총액" v={krw(s.marketCap)} />
      </div>
      {(s.themes.length > 0 || s.warns.length > 0) && <div className="mt-1.5 flex flex-wrap gap-1">
        {s.themes.map(t => <span key={t} className="tag tag-n">#{t}</span>)}
        {s.warns.map(w => <span key={w} className={`tag ${WARN_CLS[w] ?? "tag-a"}`}>{w.startsWith("투자") ? "⚠ " : ""}{w}</span>)}
      </div>}
      <div className="mt-2 flex items-center justify-between gap-2 text-sm">
        <span className="min-w-0">{s.reason.kind === "불명" ? "❓" : "📌"} {s.reason.kind === "불명" ? <b>{s.reason.text}</b> : s.reason.text}</span>
        <span className="shrink-0 font-bold text-[var(--acc)]">분석 ›</span>
      </div>
      {s.after && <div className="mt-2 flex justify-between border-t border-[var(--line)] pt-1.5 text-sm">
        <span className="muted">그 뒤</span>
        <span>다음 날 <b className={(s.after.next ?? 0) < 0 ? "dn" : "up"}>{s.after.next == null ? "–" : signed(s.after.next)}</b>
          {s.after.now != null && <> · 오늘 <b className={s.after.now < 0 ? "dn" : "up"}>{signed(s.after.now)}</b></>}</span>
      </div>}
    </article>
  );
}

const Box = ({ k, v, up }: { k: string; v: string; up?: boolean }) =>
  <div className="rounded-xl bg-[#f4f5f7] px-1 py-1"><div className="text-[0.68rem] muted">{k}</div><b className={`num text-sm ${up ? "up" : ""}`}>{v}</b></div>;
