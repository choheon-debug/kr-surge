"use client";
// 달력: 날짜 칸에 점 + 급등 종목 수. 빨간 점 = 상한가 있음. 주말·공휴일은 휴장
import { isHoliday, todayKst } from "@/lib/time";
import type { Counts } from "./App";

type Props = { month: string; setMonth: (m: string) => void; date: string; setDate: (d: string) => void; counts: Counts };

export default function Calendar({ month, setMonth, date, setDate, counts }: Props) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const today = todayKst();
  const move = (d: number) => setMonth(new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 7));

  return (
    <section className="card mb-3">
      <div className="mb-2 flex items-center justify-between">
        <button onClick={() => move(-1)} className="h-9 w-9 rounded-xl bg-[#f1f2f4] font-bold" aria-label="이전 달">‹</button>
        <b className="text-lg">{y}년 {m}월</b>
        <button onClick={() => move(1)} className="h-9 w-9 rounded-xl bg-[#f1f2f4] font-bold" aria-label="다음 달">›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {"일월화수목금토".split("").map((w, i) => <div key={w} className={`text-xs font-bold ${i === 0 ? "text-[var(--red)]" : i === 6 ? "text-[#2f6fd6]" : "muted"}`}>{w}</div>)}
        {Array.from({ length: first }, (_, i) => <div key={`e${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const d = `${month}-${String(i + 1).padStart(2, "0")}`, wd = (first + i) % 7, c = counts[d], sel = d === date, hol = isHoliday(d);
          return (
            <button key={d} onClick={() => setDate(d)}
              className={`flex h-12 flex-col items-center justify-center rounded-xl text-[0.95rem] font-semibold
                ${sel ? "bg-[var(--acc)] text-white" : wd === 0 || hol ? "text-[var(--red)]" : wd === 6 ? "text-[#2f6fd6]" : ""}
                ${d === today && !sel ? "ring-2 ring-[var(--acc)] ring-inset" : ""}`}>
              {i + 1}
              {c ? <span className={`flex items-center gap-0.5 text-[0.62rem] leading-none ${sel ? "text-white" : "muted"}`}>
                <i className={`inline-block h-1.5 w-1.5 rounded-full ${sel ? "bg-white" : c.limit ? "bg-[var(--up)]" : "bg-[#b5bac1]"}`} />{c.n}
              </span> : hol ? <span className={`text-[0.6rem] leading-none ${sel ? "text-white" : "text-[#9aa0a8]"}`}>휴장</span> : null}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs muted">숫자 = +15% 넘게 오른 종목 수 · <span className="up">●</span> 상한가 있음 · 주말·공휴일 휴장</p>
    </section>
  );
}
