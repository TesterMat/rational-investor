"use client";
import { num, pct, tone, type WorldRow } from "@/lib/data";
import { breadth, companyScale } from "@/lib/market-enthusiasm";
import { shownDate } from "@/lib/tech-radar";

const surface = "calendar-panel px-3 py-2";
const dialMarks = Array.from({ length: 21 }, (_, index) => index - 10);

function Meter({ value, limit, label, breadthSignal = false }: { value: number | null; limit: number; label: string; breadthSignal?: boolean }) {
  const known = value != null && Number.isFinite(value);
  const bounded = known ? Math.max(-limit, Math.min(limit, value)) : 0;
  const lit = known ? Math.min(10, Math.ceil(Math.abs(bounded) / limit * 10)) : 0;
  const formatted = breadthSignal ? `${num(value, 0)} pkt` : pct(value);
  return <div className="space-y-1">
    <div role={known ? "meter" : undefined} aria-label={known ? label : undefined}
      aria-valuemin={known ? -limit : undefined} aria-valuemax={known ? limit : undefined}
      aria-valuenow={known ? bounded : undefined} aria-valuetext={known ? formatted : undefined}
      className="grid h-8 grid-cols-[repeat(21,minmax(0,1fr))] items-center gap-[3px]">
      {dialMarks.map((mark) => {
        const active = mark === 0 ? known : Math.sign(mark) === Math.sign(bounded) && Math.abs(mark) <= lit;
        const color = !active ? "bg-slate-700/70" : mark < 0 ? "bg-rose-400" : mark > 0 ? "bg-emerald-400" : "bg-slate-200";
        return <span key={mark} aria-hidden="true" className={`rounded-[2px] ${color}`}
          style={{ height: `${15 + Math.abs(mark) * 2}px` }} />;
      })}
    </div>
    <div aria-hidden="true" className="flex items-center justify-between text-[11px] text-slate-300">
      <span>{breadthSignal ? "Przewaga spadków" : `−${limit}%`}</span><span>0</span>
      <span>{breadthSignal ? "Przewaga wzrostów" : `+${limit}%`}</span>
    </div>
  </div>;
}

export function MarketEnthusiasm({ prices, source }: { prices: WorldRow[]; source: string }) {
  const market = breadth(prices);
  return <section className={surface} aria-label="Entuzjazm rynku technologii">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="font-semibold">Entuzjazm rynku</h2>
      <span className="text-sm tabular-nums text-slate-200">{market.day ? shownDate(market.day) : "Brak notowań"}</span>
    </div>
    <Meter value={market.value} limit={100} label="Różnica udziału spółek rosnących i spadających" breadthSignal />
    {market.count > 0 && <p className="mt-2 text-xs text-slate-300">
      <span className="text-emerald-300">{market.rising} rośnie</span> · <span className="text-rose-300">{market.falling} spada</span> · {market.flat} bez zmian · {market.count} spółek · {source}
    </p>}
  </section>;
}

export function CompanyEnthusiasm({ name, quote, prices }: { name: string; quote?: WorldRow; prices: WorldRow[] }) {
  const other = prices.filter((row) => !row.type && row.ticker !== quote?.ticker && row.as_of === quote?.as_of &&
    row.sector === quote?.sector && row.change_pct != null && Number.isFinite(row.change_pct));
  const average = other.length ? other.reduce((sum, row) => sum + row.change_pct!, 0) / other.length : null;
  const value = quote?.change_pct ?? null;
  return <section className={surface} aria-label={`Entuzjazm rynku wobec ${name}`}>
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="font-semibold">Miernik entuzjazmu · {name}</h3>
      <span className={`text-lg font-semibold tabular-nums ${tone(value)}`}>{value == null ? "Brak notowania" : pct(value)}</span>
    </div>
    <Meter value={value} limit={companyScale} label={`Zmiana notowania ${name} wobec poprzedniego zamknięcia`} />
    <p className="mt-2 text-xs text-slate-300">{value == null ? "Miernik wymaga dostępnych zmian kursu." :
      <>Zmiana d/d · {shownDate(quote!.as_of)} · Yahoo Finance, dane opóźnione
        {average != null && <> · Pozostałe spółki z branży {pct(average)} ({other.length})</>}</>}</p>
  </section>;
}
