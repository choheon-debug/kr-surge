"use client";
// 급등주 분석: 📅 급등(달력 → 그날 급등주) · 💬 질문 · ⭐ 관심 · 📊 검증
import { useCallback, useEffect, useState } from "react";
import { useStored } from "@/lib/store";
import { isTradingDay, marketOpen, shiftTradingDay, todayKst } from "@/lib/time";
import type { Day, Stock } from "@/lib/types";
import Calendar from "./Calendar";
import DayList from "./DayList";
import StockDetail from "./StockDetail";
import Chat from "./Chat";
import Watch from "./Watch";
import Verify from "./Verify";

export type Counts = Record<string, { n: number; limit: number }>;
export type WatchItem = { code: string; name: string; market: string; date: string; price: number; rate: number };

export default function App() {
  const [tab, setTab] = useState<"surge" | "chat" | "watch" | "verify">("surge");
  const [month, setMonth] = useState(() => (isTradingDay(todayKst()) ? todayKst() : shiftTradingDay(todayKst(), -1)).slice(0, 7));
  // 처음에는 가장 최근 거래일 (주말·공휴일이면 그 전 거래일)
  const [date, setDate] = useState(() => (isTradingDay(todayKst()) ? todayKst() : shiftTradingDay(todayKst(), -1)));
  const [counts, setCounts] = useState<Counts>({});
  const [day, setDay] = useState<Day | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<{ date: string; stock: Stock } | null>(null);
  const [watch, setWatch] = useStored<WatchItem[]>("kr.watch", []);
  const [toast, setToast] = useState("");
  const [preset, setPreset] = useState("");
  const clearPreset = useCallback(() => setPreset(""), []);
  const say = useCallback((t: string) => { setToast(t); setTimeout(() => setToast(""), 2500); }, []);

  useEffect(() => {
    fetch(`/api/month?m=${month}`).then(r => r.json()).then(j => setCounts(j.counts ?? {})).catch(() => {});
  }, [month]);

  const loadDay = useCallback((quiet = false) => {
    if (!quiet) { setLoading(true); setErr(""); setDay(null); }
    fetch(`/api/day?d=${date}`).then(async r => {
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setDay(j);
    }).catch(e => setErr(e.message || "급등주를 불러오지 못했어요.")).finally(() => setLoading(false));
  }, [date]);
  useEffect(() => { loadDay(); }, [loadDay]);
  // 장중 오늘은 30초마다 새로고침
  useEffect(() => {
    if (date !== todayKst()) return;
    const t = setInterval(() => { if (marketOpen() && document.visibilityState === "visible") loadDay(true); }, 30_000);
    return () => clearInterval(t);
  }, [date, loadDay]);

  // 휴대폰 뒤로가기로 종목 분석 닫기
  useEffect(() => {
    const onPop = () => setOpen(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const openStock = (d: string, s: Stock) => { history.pushState({ s: s.code }, ""); setOpen({ date: d, stock: s }); scrollTo(0, 0); };
  const toggleWatch = (d: string, s: Stock) => {
    const has = watch.some(w => w.code === s.code);
    setWatch(p => has ? p.filter(w => w.code !== s.code) : [{ code: s.code, name: s.name, market: s.market, date: d, price: s.price, rate: s.rate }, ...p]);
    say(has ? "관심종목에서 뺐어요" : "관심종목에 넣었어요");
  };

  if (open) return (
    <main className="mx-auto max-w-xl px-4 pb-16 pt-4">
      <StockDetail date={open.date} stock={open.stock} onBack={() => history.back()}
        watched={watch.some(w => w.code === open.stock.code)} onWatch={() => toggleWatch(open.date, open.stock)}
        onAsk={() => { setPreset(`${open.stock.name}(${open.stock.code}) ${open.date.slice(5).replace("-", "/")}에 왜 올랐어? 위험한 점도 알려 줘`); history.back(); setTab("chat"); setDate(open.date); }} />
      {toast && <Toast text={toast} />}
    </main>
  );

  return (
    <main className="mx-auto max-w-xl px-4 pb-16 pt-[max(env(safe-area-inset-top),1rem)]">
      <h1 className="mb-3 mt-1 text-2xl font-extrabold">🚀 급등주 분석</h1>
      <div className="card mb-3 grid grid-cols-4 gap-1 !rounded-full !p-1">
        {([["surge", "📅 급등"], ["chat", "💬 질문"], ["watch", "⭐ 관심"], ["verify", "📊 검증"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-full py-2 text-[0.85rem] font-bold ${tab === k ? "bg-[var(--acc)] text-white" : "muted"}`}>{l}</button>
        ))}
      </div>

      {tab === "surge" && <>
        <Search day={day} onOpen={s => openStock(date, s)} />
        <Calendar month={month} setMonth={setMonth} date={date} setDate={setDate} counts={counts} />
        <DayList date={date} day={day} loading={loading} err={err} onOpen={s => openStock(date, s)} />
      </>}
      {tab === "chat" && <Chat date={date} day={day} goSurge={() => setTab("surge")} preset={preset} clearPreset={clearPreset} />}
      {tab === "watch" && <Watch items={watch} onRemove={code => setWatch(p => p.filter(w => w.code !== code))} />}
      {tab === "verify" && <Verify />}

      <footer className="mt-8 border-t border-[var(--line)] pt-4 text-xs leading-relaxed muted">
        이 앱의 정보는 참고 자료이며 투자 권유가 아닙니다. 급등주는 다음 날 크게 떨어지는 경우가 많습니다. 모든 투자 판단과 책임은 본인에게 있습니다.
      </footer>
      {toast && <Toast text={toast} />}
    </main>
  );
}

/** 종목 검색: 지금은 고른 날짜의 급등주 안에서 찾는다 (한국투자증권 연결 뒤 전체 종목 검색) */
function Search({ day, onOpen }: { day: Day | null; onOpen: (s: Stock) => void }) {
  const [q, setQ] = useState("");
  const hits = q.trim() ? (day?.stocks ?? []).filter(s => s.name.includes(q.trim()) || s.code.startsWith(q.trim())) : [];
  return (
    <div className="mb-3">
      <input className="inp !rounded-2xl !bg-white !py-3 shadow-sm" placeholder="🔍 종목명·코드 검색" value={q} onChange={e => setQ(e.target.value)} />
      {q.trim() && <div className="card mt-2">
        {hits.map(s => <button key={s.code} onClick={() => onOpen(s)} className="flex w-full justify-between border-t border-[var(--line)] py-2 text-left first:border-0"><b>{s.name}</b><span className="up font-bold">+{s.rate.toFixed(1)}%</span></button>)}
        {!hits.length && <p className="text-sm muted">고른 날짜의 급등주 중에는 없어요. {day?.mock ? "(전체 종목 검색은 실제 자료 연결 뒤에 돼요)" : ""}</p>}
      </div>}
    </div>
  );
}

function Toast({ text }: { text: string }) {
  return <div className="fixed inset-x-0 bottom-6 z-50 mx-auto w-fit rounded-full bg-[#1f2329] px-4 py-2 text-sm font-bold text-white shadow-lg">{text}</div>;
}
