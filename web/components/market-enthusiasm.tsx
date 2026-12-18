"use client";
import Link from "next/link";
import { chartFileStem, type RawCandle } from "@/lib/chart";
import { num, pct, tone, useJson, type WorldRow } from "@/lib/data";
import { breadth, companyScale, reactionAfterDay } from "@/lib/market-enthusiasm";
import { addDays, shownDate, warsawDay, type Publication } from "@/lib/tech-radar";

const surface = "rounded-xl border border-slate-700/80 bg-[#101b2c] px-4 py-3";
const sourceLink = "text-sky-300 underline decoration-sky-300/50 underline-offset-2";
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

function PublicationReaction({ ticker, records }: { ticker: string; records: Publication[] }) {
  const { data } = useJson<{ source: string; candles: RawCandle[] }>(`charts/${chartFileStem(ticker)}.json`);
  const today = warsawDay();
  return <ul className="divide-y divide-slate-700/70">
    {records.map((row) => {
      const day = warsawDay(row.published_at!);
      const measured = reactionAfterDay(data?.candles || [], day, today);
      return <li key={row.id}><details className="py-2">
        <summary className="flex cursor-pointer items-baseline justify-between gap-2 text-sm">
          <span>{row.title}</span>
          <span className={`shrink-0 tabular-nums ${tone(measured?.value)}`}>{measured ? pct(measured.value) : "—"}</span>
        </summary>
        <div className="space-y-1 pt-2 text-xs text-slate-300">
          {row.detail && <p>{row.detail}</p>}
          <p>Publikacja {shownDate(row.published_at!)} · <a href={row.url} className={sourceLink} target="_blank" rel="noreferrer">{row.source}</a></p>
          <p>{measured ? `Zmiana między zamknięciami ${shownDate(measured.from)} i ${shownDate(measured.to)} · ${data?.source}` : "Brak dwóch zakończonych sesji wokół publikacji w zebranych notowaniach."}</p>
        </div>
      </details></li>;
    })}
  </ul>;
}

export function CompanyContext({ ticker, quote, records }: { ticker: string; quote?: WorldRow; records: Publication[] }) {
  const today = warsawDay();
  const recent = records.filter((row) => row.companies.includes(ticker) && row.published_at &&
    warsawDay(row.published_at) >= addDays(today, -30) && warsawDay(row.published_at) <= today &&
    (row.kind === "company" || row.focus_kind === "statement" || row.focus_kind === "report" ||
      row.focus_kind === "agreement" || row.focus_kind === "relationship")).slice(0, 6);
  return <section className={surface}>
    <h3 className="font-semibold">Wyniki, wypowiedzi i komunikaty</h3>
    {recent.length > 0 ? quote ? <PublicationReaction ticker={ticker} records={recent} /> :
      <ul className="divide-y divide-slate-700/70">{recent.map((row) => <li key={row.id} className="py-2 text-sm">
        <a href={row.url} className={sourceLink} target="_blank" rel="noreferrer">{row.title}</a>
        <span className="ml-2 text-xs text-slate-300">{row.source}</span>
      </li>)}</ul> : <p className="my-2 text-sm text-slate-300">Brak pasujących publikacji z ostatnich 30 dni.</p>}
    {quote && <p className="mb-1 text-xs text-slate-300">Zmiana kursu dotyczy pierwszej zakończonej sesji po dacie publikacji. W tym samym czasie rynek mógł reagować również na inne wydarzenia.</p>}
    <Link href={`/publikacje/?t=${encodeURIComponent(ticker)}`} className={`text-xs ${sourceLink}`}>Rejestr publikacji</Link>
  </section>;
}
