"use client";
// ＋ 매매 기록하기: 매수/매도, 종목, 가격·수량(수수료·세금 자동), 전략·마음, 손절가·목표가, 메모·차트 사진
import { useEffect, useRef, useState } from "react";
import { uid } from "@/lib/store";
import { todayKst } from "@/lib/time";
import { openPhoto } from "./PhotoView";
import { MOODS, won, type JSettings, type Side, type Trade } from "@/lib/journal";

type S = { c: string; n: string; m: string };
let stockCache: Promise<S[]> | null = null;
const stocks = () => (stockCache ??= fetch("/api/stocks").then(r => r.json()).catch(() => { stockCache = null; return []; }));

export type TradeInit = Partial<Trade> & { side: Side };
type Props = { init: TradeInit; settings: JSettings; held: (t: string) => number; onSave: (t: Trade) => void; onDelete?: (id: string) => void; onBack: () => void; onAddStrategy: (s: string) => void };

const n = (s: string) => parseFloat(s.replace(/,/g, "")) || 0;

/** 숫자 입력 칸 (컴포넌트 밖에 두어야 입력 중 칸이 다시 만들어지지 않는다) */
function Box({ label, v, set, unit, mode = "decimal", hint }: { label: string; v: string; set: (s: string) => void; unit?: string; mode?: "decimal" | "numeric"; hint?: string }) {
  return (
    <label className="block"><span className="mb-1 block text-sm font-bold">{label}</span>
      <span className="flex items-center rounded-xl border border-[var(--line)] bg-white px-3"><input className="min-w-0 flex-1 bg-transparent py-2.5 text-[1.05rem] font-bold outline-none" inputMode={mode} value={v} onChange={e => set(e.target.value)} />{unit && <span className="shrink-0 text-sm muted">{unit}</span>}</span>
      {hint && <span className="mt-0.5 block text-xs muted">{hint}</span>}</label>
  );
}

export default function TradeForm({ init, settings, held, onSave, onDelete, onBack, onAddStrategy }: Props) {
  const editing = !!init.id;
  const [side, setSide] = useState<Side>(init.side);
  const [ticker, setTicker] = useState(init.ticker ?? "");
  const [name, setName] = useState(init.name ?? "");
  const [q, setQ] = useState(init.name || init.ticker || "");
  const [list, setList] = useState<S[]>([]);
  useEffect(() => { stocks().then(setList); }, []);
  const hits = q.trim() && q.trim() !== name ? list.filter(s => s.n.includes(q.trim()) || s.c.startsWith(q.trim().toUpperCase())).slice(0, 6) : [];
  const [date, setDate] = useState(init.date ?? todayKst());
  const [time, setTime] = useState(init.time ?? "");
  const [price, setPrice] = useState(init.price ? String(init.price) : "");
  const [qty, setQty] = useState(init.qty ? String(init.qty) : "");
  const [fee, setFee] = useState(init.fee != null && editing ? String(init.fee) : "");
  const [strategy, setStrategy] = useState(init.strategy ?? "");
  const [mood, setMood] = useState(init.mood ?? "");
  const [stop, setStop] = useState(init.stop ? String(init.stop) : "");
  const [target, setTarget] = useState(init.target ? String(init.target) : "");
  const [memo, setMemo] = useState(init.memo ?? "");
  const [photo, setPhoto] = useState(init.photo ?? "");
  const [err, setErr] = useState("");
  const file = useRef<HTMLInputElement>(null);

  // 매수·매도는 서로 다른 기록: 버튼을 바꾸면 가격·수량·시각 등은 그쪽 칸으로 따로 보관한다 (종목·날짜·환율만 같이 씀)
  type Draft = { time: string; price: string; qty: string; fee: string; strategy: string; mood: string; stop: string; target: string; memo: string; photo: string };
  const drafts = useRef<Partial<Record<Side, Draft>>>({});
  const switchSide = (to: Side) => {
    if (to === side) return;
    drafts.current[side] = { time, price, qty, fee, strategy, mood, stop, target, memo, photo };
    const d = drafts.current[to] ?? { time: "", price: "", qty: to === "sell" && held(ticker) ? String(held(ticker)) : "", fee: "", strategy: "", mood: "", stop: "", target: "", memo: "", photo: "" };
    setTime(d.time); setPrice(d.price); setQty(d.qty); setFee(d.fee); setStrategy(d.strategy); setMood(d.mood); setStop(d.stop); setTarget(d.target); setMemo(d.memo); setPhoto(d.photo);
    setSide(to); setErr("");
  };

  const t = ticker, p = n(price), qn = n(qty), amount = p * qn;
  const autoFee = Math.round(amount * (settings.feeRate + (side === "sell" ? settings.taxRate : 0)) / 100), f = fee === "" ? autoFee : n(fee);
  const total = side === "buy" ? amount + f : amount - f, have = t ? held(t) + (editing && init.side === "sell" && init.ticker === t ? init.qty ?? 0 : 0) : 0;
  const pctOf = (x: string) => (p && n(x) ? `${((n(x) / p - 1) * 100).toFixed(1)}%` : "");

  const save = () => {
    if (!/^[0-9A-Z]{6}$/.test(t)) return setErr("종목을 검색해서 골라 주세요");
    if (!(p > 0) || !(qn > 0)) return setErr("가격과 수량을 넣어 주세요");
    if (side === "sell" && qn > have + 1e-9) return setErr(have ? `가진 수량(${have}주)보다 많이 팔 수 없어요` : "이 종목을 산 기록이 없어요. 먼저 매수를 기록해 주세요");
    onSave({ id: init.id ?? uid(), at: init.at ?? Date.now(), date, time: time || undefined, ticker: t, name: name || undefined, side, price: p, qty: qn, fee: f,
      strategy: strategy || undefined, mood: mood || undefined, stop: side === "buy" && n(stop) ? n(stop) : null, target: side === "buy" && n(target) ? n(target) : null, memo: memo.trim() || undefined, photo: photo || undefined });
  };
  const pickPhoto = (fl: File) => {
    const img = new Image(), url = URL.createObjectURL(fl);
    img.onload = () => {
      const k = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      setPhoto(c.toDataURL("image/jpeg", 0.7));
    };
    img.src = url;
  };
  return (
    <div>
      <button onClick={onBack} className="mb-2 text-sm font-bold muted">‹ 매매일지</button>
      <section className="card mb-3 space-y-3">
        <div className="flex items-baseline justify-between"><b className="text-lg">{editing ? "✏️ 매매 고치기" : "＋ 매매 기록"}</b><span className="text-xs muted">원 단위</span></div>
        <div className="grid grid-cols-2 gap-2">
          {(["buy", "sell"] as const).map(s => <button key={s} onClick={() => switchSide(s)} className={`rounded-xl py-2.5 font-extrabold ${side === s ? (s === "buy" ? "bg-[var(--up)] text-white" : "bg-[var(--dn)] text-white") : "bg-[#f1f2f4] muted"}`}>{s === "buy" ? "매수" : "매도"}</button>)}
        </div>
        <label className="block"><span className="mb-1 block text-sm font-bold">종목</span>
          <input className="inp !py-2.5 text-[1.05rem] font-bold" value={q} onChange={e => { setQ(e.target.value); if (e.target.value !== name) { setTicker(""); setName(""); } }} placeholder="종목명이나 코드 (예: 삼성전자, 005930)" />
          {hits.length > 0 && <div className="mt-1 rounded-xl border border-[var(--line)] bg-white">{hits.map(s => <button key={s.c} type="button" onClick={() => { setTicker(s.c); setName(s.n); setQ(s.n); }} className="flex w-full justify-between border-t border-[var(--line)] px-3 py-2 text-left text-sm first:border-0"><b>{s.n}</b><span className="muted">{s.m} · {s.c}</span></button>)}</div>}
          {t && <span className="mt-0.5 block text-xs muted">{name} ({t}){side === "sell" ? ` · 가진 수량: ${have.toLocaleString()}주` : ""}</span>}</label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block"><span className="mb-1 block text-sm font-bold">날짜</span><input type="date" className="inp !py-2.5" value={date} onChange={e => setDate(e.target.value)} /></label>
          <label className="block"><span className="mb-1 block text-sm font-bold">시각 (선택)</span><input type="time" className="inp !py-2.5" value={time} onChange={e => setTime(e.target.value)} /></label>
        </div>
        <div className="grid grid-cols-2 gap-2"><Box label="가격" v={price} set={setPrice} unit="원" mode="numeric" /><Box label="수량" v={qty} set={setQty} unit="주" mode="numeric" /></div>
        <Box label={side === "sell" ? "수수료 + 세금" : "수수료"} v={fee} set={setFee} unit="원" mode="numeric" hint={fee === "" ? `자동 ${side === "sell" ? `수수료 ${settings.feeRate}% + 세금 ${settings.taxRate}%` : `${settings.feeRate}%`} = ${won(autoFee)}` : "직접 넣음"} />
        {amount > 0 && <div className="rounded-2xl bg-[var(--acc2)] p-3 text-center">
          <div className="text-xs muted">{side === "buy" ? "매수 금액 (수수료 포함)" : "매도 금액 (수수료 뺀)"}</div>
          <div className="text-xl font-extrabold">{won(total)}</div></div>}
        <div><span className="mb-1 block text-sm font-bold">왜 {side === "buy" ? "샀나요" : "팔았나요"}? (전략)</span>
          <div className="flex flex-wrap gap-1.5">
            {settings.strategies.map(s => <button key={s} onClick={() => setStrategy(strategy === s ? "" : s)} className={`rounded-full px-3 py-1.5 text-sm font-bold ${strategy === s ? "bg-[var(--acc)] text-white" : "bg-[#f1f2f4] muted"}`}>{s}</button>)}
            <button className="rounded-full bg-[#f1f2f4] px-3 py-1.5 text-sm font-bold muted" onClick={() => { const s = prompt("새 전략 이름")?.trim(); if (s) { onAddStrategy(s); setStrategy(s); } }}>＋</button>
          </div></div>
        <div><span className="mb-1 block text-sm font-bold">그때 마음</span>
          <div className="flex flex-wrap gap-1.5">{MOODS.map(m => <button key={m} onClick={() => setMood(mood === m ? "" : m)} className={`rounded-full px-3 py-1.5 text-sm font-bold ${mood === m ? "bg-[var(--acc)] text-white" : "bg-[#f1f2f4] muted"}`}>{m}</button>)}</div></div>
        {side === "buy" && <div className="grid grid-cols-2 gap-2"><Box label="손절가" v={stop} set={setStop} unit={pctOf(stop) || "원"} mode="numeric" /><Box label="목표가" v={target} set={setTarget} unit={pctOf(target) || "원"} mode="numeric" /></div>}
        <label className="block"><span className="mb-1 block text-sm font-bold">메모</span>
          <textarea className="inp min-h-[4.5rem]" value={memo} onChange={e => setMemo(e.target.value)} placeholder="예: 공급계약 공시 뒤 첫 눌림, 거래량 확인" /></label>
        <div className="flex items-center gap-2">
          <button className="btn btn-gray !py-2 text-sm" onClick={() => file.current?.click()}>📷 차트 사진 {photo ? "바꾸기" : "넣기"}</button>
          {photo && <><button onClick={() => openPhoto(photo, `${name || "차트"} 사진`)} aria-label="차트 사진 크게 보기" className="relative"><img src={photo} alt="차트 사진" className="h-12 rounded-lg" /><span className="absolute bottom-0 right-0 rounded-tl bg-black/60 px-1 text-[0.6rem] text-white">🔍</span></button><button className="text-sm muted" onClick={() => setPhoto("")}>빼기</button></>}
          <input ref={file} type="file" accept="image/*" hidden onChange={e => { const fl = e.target.files?.[0]; e.target.value = ""; if (fl) pickPhoto(fl); }} />
        </div>
        {err && <p className="text-sm text-[var(--red)]">{err}</p>}
        <p className="text-xs muted">한 번에 한 건씩 기록해요. 산 것을 먼저 저장하고, 팔 때 다시 <b>＋ 매매 기록하기 → 매도</b>로 따로 기록하세요.</p>
        <button className="btn btn-fill w-full" onClick={save}>저장</button>
        {editing && onDelete && <button className="btn btn-gray w-full" onClick={() => { if (confirm("이 기록을 지울까요?")) onDelete(init.id!); }}>🗑️ 지우기</button>}
      </section>
    </div>
  );
}
