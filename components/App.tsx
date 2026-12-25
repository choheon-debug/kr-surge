"use client";
// 한국 상한가·매매일지: 📅 상한가(달력 → 그날 상한가 종목) · 💬 질문 · 📒 일지(달력·보유·통계·복기) · 📊 검증
import { useCallback, useEffect, useRef, useState } from "react";
import { useStored } from "@/lib/store";
import { lastTradingDay, marketOpen, todayKst } from "@/lib/time";
import type { Day } from "@/lib/types";
import Calendar from "./Calendar";
import DayList from "./DayList";
import StockDetail, { type Pick } from "./StockDetail";
import Chat from "./Chat";
import Journal from "./Journal";
import TradeForm, { type TradeInit } from "./TradeForm";
import Verify from "./Verify";
import { compute, DEFAULT_SETTINGS, label, type JSettings, type Review, type Trade } from "@/lib/journal";

export type Counts = Record<string, { n: number; limit: number }>;
export type WatchItem = { ticker: string; name: string; date: string; price: number | null; rate: number | null };

export default function App() {
  const [tab, setTab] = useState<"surge" | "chat" | "journal" | "verify">("surge");
  const [date, setDate] = useState(lastTradingDay);
  const [month, setMonth] = useState(() => lastTradingDay().slice(0, 7));
  const [counts, setCounts] = useState<Counts>({});
  const [day, setDay] = useState<Day | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<{ date: string; pick: Pick } | null>(null);
  const [watch, setWatch] = useStored<WatchItem[]>("kr.watch2", []);
  const [trades, setTrades] = useStored<Trade[]>("kr.trades", []);
  const [reviews, setReviews] = useStored<Record<string, Review>>("kr.reviews", {});
  const [jset, setJset] = useStored<JSettings>("kr.jset", DEFAULT_SETTINGS);
  const [form, setForm] = useState<TradeInit | null>(null);
  const formRef = useRef<TradeInit | null>(null);
  formRef.current = form;
  const [preset, setPreset] = useState("");
  const [toast, setToast] = useState("");
  const say = useCallback((t: string) => { setToast(t); setTimeout(() => setToast(""), 2500); }, []);
  const clearPreset = useCallback(() => setPreset(""), []);
  const settings = { ...DEFAULT_SETTINGS, ...jset };
  const held = (c: string) => compute(trades).positions.find(x => x.ticker === c)?.qty ?? 0;

  useEffect(() => {
    fetch(`/api/month?m=${month}`).then(r => r.json()).then(j => setCounts(j.counts ?? {})).catch(() => {});
  }, [month]);

  const loadDay = useCallback((quiet = false) => {
    if (!quiet) { setLoading(true); setErr(""); setDay(null); }
    fetch(`/api/day?d=${date}`).then(async r => {
      const txt = await r.text();
      let j: Day;
      try { j = JSON.parse(txt); } catch { throw new Error(r.status === 504 ? "서버 응답이 너무 늦어요. 잠시 뒤 다시 눌러 주세요." : `서버 오류예요 (${r.status}). 잠시 뒤 다시 해 주세요.`); }
      if (!r.ok) throw new Error((j as unknown as { error: string }).error);
      setDay(j);
    }).catch(e => setErr(e.message || "상한가 종목을 불러오지 못했어요.")).finally(() => setLoading(false));
  }, [date]);
  useEffect(() => { loadDay(); }, [loadDay]);
  // 장중 오늘은 30초마다 새로고침
  useEffect(() => {
    if (date !== todayKst()) return;
    const t = setInterval(() => { if (marketOpen() && document.visibilityState === "visible") loadDay(true); }, 30_000);
    return () => clearInterval(t);
  }, [date, loadDay]);

  useEffect(() => {
    // 뒤로가기: 기록 화면이 열려 있으면 그것만 닫고, 아니면 종목 화면을 닫는다
    const onPop = () => { if (formRef.current) setForm(null); else setOpen(null); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const openForm = (init: TradeInit) => { history.pushState({ form: 1 }, ""); setForm(init); scrollTo(0, 0); };
  const saveTrade = (t: Trade) => { setTrades(p => [...p.filter(x => x.id !== t.id), t]); history.back(); say(`${label(t)} ${t.side === "buy" ? "매수" : "매도"}를 기록했어요`); };
  const openStock = (d: string, pick: Pick) => { history.pushState({ c: pick.code }, ""); setOpen({ date: d, pick }); scrollTo(0, 0); };

  if (form) return (
    <main className="mx-auto max-w-xl px-4 pb-16 pt-4">
      <TradeForm init={form} settings={settings} held={held} onSave={saveTrade} onBack={() => history.back()}
        onDelete={id => { setTrades(p => p.filter(x => x.id !== id)); history.back(); say("지웠어요"); }}
        onAddStrategy={s => setJset({ ...settings, strategies: [...settings.strategies, s] })} />
      {toast && <Toast text={toast} />}
    </main>
  );

  if (open) {
    const c = open.pick.code, has = watch.some(w => w.ticker === c);
    return (
      <main className="mx-auto max-w-xl px-4 pb-16 pt-4">
        <StockDetail date={open.date} pick={open.pick} onBack={() => history.back()} watched={has}
          onWatch={d => { setWatch(p => has ? p.filter(w => w.ticker !== c) : [{ ticker: c, name: d?.name || open.pick.name, date: open.date, price: d?.stock?.price ?? null, rate: d?.stock?.rate ?? null }, ...p]); say(has ? "관심종목에서 뺐어요" : "관심종목에 넣었어요 (📒 일지 → 보유에서 봐요)"); }}
          trades={trades.filter(t => t.ticker === c)}
          onTrade={(side, name, price) => openForm({ side, ticker: c, name, date: open.date, price, qty: side === "sell" ? held(c) || undefined : undefined })}
          onEditTrade={t => openForm(t)}
          onAsk={name => { setPreset(`${name}(${c}) ${open.date.slice(5).replace("-", "/")}에 왜 올랐어? 위험한 점도 알려 줘`); history.back(); setTab("chat"); setDate(open.date); }} />
        {toast && <Toast text={toast} />}
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl px-4 pb-16 pt-[max(env(safe-area-inset-top),1rem)]">
      <h1 className="mb-3 mt-1 text-2xl font-extrabold">🇰🇷 상한가·매매일지</h1>
      <div className="card mb-3 grid grid-cols-4 gap-1 !rounded-full !p-1">
        {([["surge", "📅 상한가"], ["chat", "💬 질문"], ["journal", "📒 일지"], ["verify", "📊 검증"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-full py-2 text-[0.85rem] font-bold ${tab === k ? "bg-[var(--acc)] text-white" : "muted"}`}>{l}</button>
        ))}
      </div>

      {tab === "surge" && <>
        <Search onOpen={p => openStock(date, p)} />
        <Calendar month={month} setMonth={setMonth} date={date} setDate={setDate} counts={counts} />
        <DayList date={date} day={day} loading={loading} err={err} onOpen={s => openStock(date, { code: s.code, name: s.name, market: s.market })} />
      </>}
      {tab === "chat" && <Chat date={date} day={day} journal={journalText(trades)} goSurge={() => setTab("surge")} preset={preset} clearPreset={clearPreset} />}
      {tab === "journal" && <Journal trades={trades} reviews={reviews} setReviews={setReviews} settings={settings} setSettings={setJset}
        watch={watch} onRemoveWatch={t => setWatch(p => p.filter(w => w.ticker !== t))}
        onOpenTicker={(c, d) => openStock(d, { code: c, name: trades.find(t => t.ticker === c)?.name || watch.find(w => w.ticker === c)?.name || c })}
        onNew={init => openForm({ side: "buy", ...init })} onEdit={t => openForm(t)} say={say}
        backup={() => ({ app: "kr-surge-journal", savedAt: new Date().toISOString(), trades, reviews, settings, watch })}
        restore={j => { const b = j as { trades: Trade[]; reviews?: Record<string, Review>; settings?: JSettings; watch?: WatchItem[] }; setTrades(b.trades); if (b.reviews) setReviews(b.reviews); if (b.settings) setJset(b.settings); if (b.watch) setWatch(b.watch); }} />}
      {tab === "verify" && <Verify />}

      <footer className="mt-8 border-t border-[var(--line)] pt-4 text-xs leading-relaxed muted">
        시세는 네이버 증권 자료이며 늦거나 틀릴 수 있어요. 이 앱의 정보는 참고 자료이며 투자 권유가 아닙니다. 상한가 종목은 다음 날 크게 떨어지는 경우가 많습니다. 모든 투자 판단과 책임은 본인에게 있습니다.
      </footer>
      {toast && <Toast text={toast} />}
    </main>
  );
}

/** 종목 검색: 코스피·코스닥 전 종목에서 이름·코드로 찾아 고른 날짜의 종목 화면으로 */
type S = { c: string; n: string; m: "코스피" | "코스닥" };
let listP: Promise<S[]> | null = null;
function Search({ onOpen }: { onOpen: (p: Pick) => void }) {
  const [q, setQ] = useState(""), [list, setList] = useState<S[]>([]);
  useEffect(() => { if (q.trim() && !list.length) (listP ??= fetch("/api/stocks").then(r => r.json()).catch(() => { listP = null; return []; })).then(setList); }, [q, list.length]);
  const k = q.trim(), hits = k ? list.filter(s => s.n.includes(k) || s.c.startsWith(k.toUpperCase())).sort((a, b) => (a.n.startsWith(k) ? 0 : 1) - (b.n.startsWith(k) ? 0 : 1)).slice(0, 8) : [];
  return (
    <div className="mb-3">
      <input className="inp !rounded-2xl !bg-white !py-3 shadow-sm" placeholder="🔍 종목명·코드 검색 (예: 삼성전자)" value={q} onChange={e => setQ(e.target.value)} />
      {k && <div className="card mt-2">
        {hits.map(s => <button key={s.c} onClick={() => { setQ(""); onOpen({ code: s.c, name: s.n, market: s.m }); }} className="flex w-full justify-between border-t border-[var(--line)] py-2 text-left first:border-0"><b>{s.n}</b><span className="text-sm muted">{s.m} · {s.c}</span></button>)}
        {!hits.length && <p className="text-sm muted">{list.length ? "찾는 종목이 없어요." : "종목 목록을 불러오는 중…"}</p>}
      </div>}
    </div>
  );
}

function Toast({ text }: { text: string }) {
  return <div className="fixed inset-x-0 bottom-6 z-50 mx-auto w-fit rounded-full bg-[#1f2329] px-4 py-2 text-sm font-bold text-white shadow-lg">{text}</div>;
}

/** 💬 질문에 함께 보내는 내 매매 요약 (최근 40건 + 보유) */
function journalText(trades: Trade[]) {
  if (!trades.length) return "";
  const { closed, positions } = compute(trades);
  const pnl = new Map(closed.map(c => [c.trade.id, c]));
  const recent = [...trades].sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at).slice(0, 40);
  return [`[내 매매일지 · 원 기준]`,
    ...recent.map(t => { const c = pnl.get(t.id); return `${t.date} ${t.time ?? ""} ${label(t)}(${t.ticker}) ${t.side === "buy" ? "매수" : "매도"} ${t.qty}주 @${t.price}원${c ? ` 손익 ${Math.round(c.pnl)}원 (${c.pct.toFixed(1)}%)` : ""}${t.strategy ? ` 전략:${t.strategy}` : ""}${t.mood ? ` 마음:${t.mood}` : ""}${t.stop ? ` 손절가:${t.stop}` : ""}${t.memo ? ` 메모:${t.memo.slice(0, 60)}` : ""}`; }),
    `[보유] ${positions.map(x => `${label(x.trades[0])} ${x.qty}주 평단 ${Math.round(x.avg)}원`).join(", ") || "없음"}`].join("\n");
}
