"use client";
// ⭐ 관심종목: 이 휴대폰에만 저장
import { prettyDate } from "@/lib/time";
import type { WatchItem } from "./App";

export default function Watch({ items, onRemove }: { items: WatchItem[]; onRemove: (code: string) => void }) {
  if (!items.length) return <p className="card text-center text-sm muted">관심종목이 없어요. 종목 분석 화면에서 ⭐ 관심종목에 추가를 누르세요.</p>;
  return (
    <section className="card">
      <b>⭐ 관심종목 {items.length}개</b>
      {items.map(w => (
        <div key={w.code} className="flex items-center justify-between gap-2 border-t border-[var(--line)] py-2 first-of-type:border-0">
          <div className="min-w-0"><b>{w.name}</b> <span className="text-xs muted">{w.market} · {w.code}</span>
            <div className="text-xs muted">{prettyDate(w.date)} 급등 +{w.rate.toFixed(1)}% · {w.price.toLocaleString()}원</div></div>
          <button className="shrink-0 text-sm muted" onClick={() => onRemove(w.code)}>빼기</button>
        </div>
      ))}
      <p className="mt-2 text-xs muted">실제 자료 연결 뒤에는 지금 가격과 담은 뒤 등락률도 보여 줘요.</p>
    </section>
  );
}
