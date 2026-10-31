"use client";
// 📊 검증: 급등주를 다음 날 샀다면 (최근 30거래일, 종류별)
import { useEffect, useState } from "react";
import { prettyDate, signed } from "@/lib/time";

type V = { from: string; to: string; mock: boolean; groups: { name: string; n: number; next: number; now: number; upRatio: number }[]; recent: { date: string; name: string; limit: boolean; rate: number; next: number }[] };

export default function Verify() {
  const [v, setV] = useState<V | null>(null);
  useEffect(() => { fetch("/api/verify").then(r => r.json()).then(setV).catch(() => {}); }, []);
  if (!v) return <p className="card text-center muted">계산 중…</p>;
  const all = v.groups[1];
  return (
    <div className="space-y-3">
      {v.mock && <p className="card !bg-[var(--amber2)] text-sm text-[var(--amber)]">🧪 예시 숫자예요. 실제 자료 연결 뒤 앱이 모은 급등주로 계산해요.</p>}
      <section className="card">
        <b>급등 다음 날 샀다면</b>
        <p className="text-xs muted">{prettyDate(v.from)} ~ {prettyDate(v.to)} · 최근 30거래일</p>
        <table className="mt-2 w-full text-center text-sm num [&_td]:border-t [&_td]:border-[var(--line)] [&_td]:py-1.5 [&_td:first-child]:text-left">
          <thead><tr className="text-xs muted"><th className="text-left font-bold">종류</th><th className="font-bold">개수</th><th className="font-bold">다음 날</th><th className="font-bold">오늘까지</th></tr></thead>
          <tbody>{v.groups.map(g => <tr key={g.name}><td>{g.name}</td><td>{g.n}</td><td className={g.next < 0 ? "dn" : "up"}>{signed(g.next)}</td><td className={g.now < 0 ? "dn" : "up"}>{signed(g.now)}</td></tr>)}</tbody>
        </table>
        <p className="mt-3 text-sm muted">다음 날 오른 비율</p>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#f1f2f4]"><i className="block h-full bg-[var(--up)]" style={{ width: `${all.upRatio * 100}%` }} /></div>
        <p className="mt-1 text-sm">{Math.round(all.upRatio * 100)}% <span className="muted">(10번 중 {Math.round(all.upRatio * 10)}번 정도)</span></p>
      </section>
      <section className="card">
        <b>최근 기록</b>
        {v.recent.map((r, i) => <div key={i} className="flex justify-between border-t border-[var(--line)] py-1.5 text-sm first-of-type:border-0">
          <span>{r.name} <span className="text-xs muted">{r.date.slice(5).replace("-", "/")} {r.limit ? "상한가" : `+${r.rate.toFixed(0)}%`}</span></span>
          <b className={r.next < 0 ? "dn" : "up"}>다음 날 {signed(r.next)}</b></div>)}
      </section>
    </div>
  );
}
