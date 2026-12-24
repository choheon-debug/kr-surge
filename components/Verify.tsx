"use client";
// 📊 검증: 급등주를 다음 날까지 들고 있었다면 (최근 30거래일, 종류별). 모아 둔 실제 기록으로 계산
import { useEffect, useState } from "react";
import { prettyDate, signed } from "@/lib/time";

type G = { name: string; n: number; next: number; upRatio: number; big: number };
type V = { from: string; to: string; groups: G[]; recent: { date: string; name: string; limit: boolean; rate: number; next: number }[] };

export default function Verify() {
  const [v, setV] = useState<V | null>(null), [err, setErr] = useState("");
  useEffect(() => { fetch("/api/verify").then(r => r.json()).then(setV).catch(() => setErr("불러오지 못했어요.")); }, []);
  if (err) return <p className="card text-center text-sm text-[var(--red)]">{err}</p>;
  if (!v) return <p className="card text-center muted">계산 중…</p>;
  const all = v.groups[0];
  return (
    <div className="space-y-3">
      <section className="card">
        <b>급등한 날 종가에 사서 다음 날 종가에 팔았다면</b>
        <p className="text-xs muted">{prettyDate(v.from)} ~ {prettyDate(v.to)} · 최근 30거래일 · 수수료·세금 빼기 전</p>
        <table className="mt-2 w-full text-center text-sm num [&_td]:border-t [&_td]:border-[var(--line)] [&_td]:py-1.5 [&_td:first-child]:text-left">
          <thead><tr className="text-xs muted"><th className="text-left font-bold">종류</th><th className="font-bold">개수</th><th className="font-bold">다음 날 평균</th><th className="font-bold">오른 비율</th></tr></thead>
          <tbody>{v.groups.map(g => <tr key={g.name}><td>{g.name}</td><td>{g.n}</td><td className={g.next < 0 ? "dn" : "up"}>{g.n ? signed(g.next) : "–"}</td><td>{g.n ? `${Math.round(g.upRatio * 100)}%` : "–"}</td></tr>)}</tbody>
        </table>
        <p className="mt-3 text-sm muted">다음 날 오른 비율 (전체)</p>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#f1f2f4]"><i className="block h-full bg-[var(--up)]" style={{ width: `${all.upRatio * 100}%` }} /></div>
        <p className="mt-1 text-sm">{Math.round(all.upRatio * 100)}% <span className="muted">(10번 중 {Math.round(all.upRatio * 10)}번 정도) · 다음 날 −5% 넘게 떨어진 경우 {Math.round(all.big * 100)}%</span></p>
      </section>
      <section className="card">
        <b>최근 기록</b>
        {v.recent.map((r, i) => <div key={i} className="flex justify-between border-t border-[var(--line)] py-1.5 text-sm first-of-type:border-0">
          <span>{r.name} <span className="text-xs muted">{r.date.slice(5).replace("-", "/")} {r.limit ? "상한가" : `+${r.rate.toFixed(0)}%`}</span></span>
          <b className={r.next < 0 ? "dn" : "up"}>다음 날 {signed(r.next)}</b></div>)}
      </section>
      <p className="card !bg-[var(--amber2)] text-sm text-[#7a5413]">지난 결과일 뿐 앞날을 알려 주지 않아요. 2026년 6월부터 모은 기록이고, 그 사이 상장폐지된 종목은 빠져 있어요.</p>
    </div>
  );
}
