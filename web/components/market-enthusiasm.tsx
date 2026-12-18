"use client";
import { useState } from "react";
import { num, pct, tone, useJson, type WorldRow } from "@/lib/data";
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

type Day = { d: string; up: number; down: number; flat: number };
const ranges = [["5", "Tydzień"], ["22", "Miesiąc"], ["66", "Kwartał"], ["252", "Rok"]] as const;
const score = (day: Day) => { const n = day.up + day.down + day.flat; return n ? (day.up - day.down) / n * 100 : 0; };
/** Kolor pola: czerwień przy przewadze spadków, zieleń przy przewadze wzrostów, szarość przy równowadze. */
function shade(value: number) {
  const strength = Math.min(1, Math.abs(value) / 80);
  if (Math.abs(value) < 5) return "rgb(71 85 105)";
  return value > 0 ? `rgba(16, 185, 129, ${0.25 + strength * 0.75})` : `rgba(244, 63, 94, ${0.25 + strength * 0.75})`;
}

function History() {
  const { data } = useJson<{ source: string; days: Day[] }>("enthusiasm.json");
  const [range, setRange] = useState("22");
  const [picked, setPicked] = useState<Day | null>(null);
  if (!data?.days?.length) return <p className="mt-2 text-xs text-slate-400">Historia nastroju pojawi się po pierwszym pełnym cyklu agenta.</p>;
  const days = data.days.slice(-Number(range));
  const large = days.length <= 22;
  const weekday = (d: string) => (new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7;
  // Układ kalendarzowy: kolumna to tydzień, wiersz to dzień tygodnia (pon.–pt.)
  const weeks: (Day | null)[][] = [];
  for (const day of days) {
    const w = weekday(day.d);
    if (w > 4) continue;
    if (!weeks.length || weeks.at(-1)!.slice(w).some(Boolean)) weeks.push([null, null, null, null, null]);
    weeks.at(-1)![w] = day;
  }
  const shownDay = picked && days.includes(picked) ? picked : days.at(-1)!;
  const positive = days.filter((day) => score(day) >= 5).length;
  const negative = days.filter((day) => score(day) <= -5).length;
  return <div className="mt-3 space-y-2 border-t border-slate-700/70 pt-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-sm font-semibold">Historia nastroju · sesja po sesji</h3>
      <div className="flex gap-1 text-xs">{ranges.map(([id, label]) => <button key={id} type="button" aria-pressed={range === id} onClick={() => setRange(id)}
        className="rounded-md border border-slate-700 px-2 py-1 aria-pressed:border-sky-400 aria-pressed:bg-sky-950">{label}</button>)}</div>
    </div>
    <div className="overflow-x-auto">
      <div className="flex gap-1" role="group" aria-label="Mapa nastroju: zielone pole to przewaga wzrostów, czerwone – spadków">
        <div className={`grid shrink-0 grid-rows-5 gap-1 pr-1 text-[10px] text-slate-400 ${large ? "leading-10" : "leading-4"}`}>
          {["pon.", "wt.", "śr.", "czw.", "pt."].map((name) => <span key={name}>{name}</span>)}
        </div>
        {weeks.map((week, index) => <div key={index} className="grid grid-rows-5 gap-1">
          {week.map((day, row) => day ? <button key={row} type="button" onClick={() => setPicked(day)} aria-pressed={shownDay === day}
            title={`${shownDate(day.d)} · rośnie ${day.up}, spada ${day.down}`}
            aria-label={`${shownDate(day.d)}: rośnie ${day.up}, spada ${day.down}, bez zmian ${day.flat}`}
            className={`${large ? "h-10 w-12 text-[11px]" : "h-4 w-4"} rounded-[3px] font-semibold tabular-nums text-white aria-pressed:outline aria-pressed:outline-2 aria-pressed:outline-white`}
            style={{ background: shade(score(day)) }}>{large ? `${score(day) > 0 ? "+" : ""}${num(score(day), 0)}` : ""}</button>
            : <span key={row} className={large ? "h-10 w-12" : "h-4 w-4"} />)}
        </div>)}
      </div>
    </div>
    <p className="text-xs text-slate-300">
      <b className="text-slate-100">{shownDate(shownDay.d)}</b> · <span className="text-emerald-300">{shownDay.up} rosło</span> · <span className="text-rose-300">{shownDay.down} spadało</span> · {shownDay.flat} bez zmian
      {" "}· w okresie: {positive} sesji z przewagą wzrostów, {negative} z przewagą spadków, {days.length - positive - negative} wyrównanych
    </p>
    <p className="text-[11px] text-slate-400">Liczba w polu to różnica udziału spółek rosnących i spadających (od −100 do +100). {data.source}. Giełdy mają różne kalendarze, więc liczba spółek w danym dniu bywa różna; to opis przeszłych sesji, nie prognoza.</p>
  </div>;
}

function Tile({ label, value, tone: color }: { label: string; value: string | number; tone: string }) {
  return <div className="rounded-lg border border-slate-700 bg-[#0d1728] px-3 py-2">
    <div className={`text-2xl font-bold tabular-nums ${color}`}>{value}</div>
    <div className="text-xs text-slate-300">{label}</div>
  </div>;
}

export function MarketEnthusiasm({ prices, source }: { prices: WorldRow[]; source: string }) {
  const market = breadth(prices);
  return <section className={surface} aria-label="Entuzjazm rynku technologii">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="font-semibold">Entuzjazm rynku</h2>
      <span className="text-sm tabular-nums text-slate-200">{market.day ? shownDate(market.day) : "Brak notowań"}</span>
    </div>
    {market.count > 0 && <div className="my-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Tile label="spółek rośnie" value={market.rising} tone="text-emerald-300" />
      <Tile label="spółek spada" value={market.falling} tone="text-rose-300" />
      <Tile label="bez zmian" value={market.flat} tone="text-slate-200" />
      <Tile label={`przewaga (${market.count} spółek)`} value={`${(market.value ?? 0) > 0 ? "+" : ""}${num(market.value, 0)} pkt`}
        tone={(market.value ?? 0) > 0 ? "text-emerald-300" : (market.value ?? 0) < 0 ? "text-rose-300" : "text-slate-200"} />
    </div>}
    <Meter value={market.value} limit={100} label="Różnica udziału spółek rosnących i spadających" breadthSignal />
    {market.count > 0 && <p className="mt-1 text-[11px] text-slate-400">Liczone dla spółek z notowaniem z dnia {shownDate(market.day!)} · {source}</p>}
    <History />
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
