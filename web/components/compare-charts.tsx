"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ColorType, LineSeries, createChart, type IChartApi, type ISeriesApi, type Time } from "lightweight-charts";
import { chartFileStem, dayOf, toBars, type RawCandle } from "@/lib/chart";
import { BASE, num } from "@/lib/data";
import { addDays, shownDate, type TechCompany } from "@/lib/tech-radar";

type ChartData = { source: string; currency: string; candles: RawCandle[] };
type Loaded = { data?: ChartData; error?: boolean };
type Range = "around" | "30" | "90";
type Mode = "pct" | "price";
type Api = { chart: IChartApi; series: ISeriesApi<"Line">; values: Map<string, number> };
export type ChartEventMark = { day: string; label: string; title: string };
export type ChartSuggestion = { id: string; reason: string };

export const MAX_CHARTS = 4;
const button = "rounded-md border border-slate-600 px-2 py-1 text-xs text-slate-200 hover:border-slate-400 aria-pressed:border-amber-200/70 aria-pressed:bg-slate-700/60 disabled:opacity-40";
const shortDay = (day: string) => `${day.slice(8)}.${day.slice(5, 7)}`;
const timeToDay = (time: Time | undefined) => !time ? null : typeof time === "string" ? time :
  typeof time === "number" ? new Date(time * 1000).toISOString().slice(0, 10) :
    `${time.year}-${String(time.month).padStart(2, "0")}-${String(time.day).padStart(2, "0")}`;

/** Pobiera notowania każdej spółki raz; błąd jednej serii nie blokuje pozostałych. */
function useCharts(ids: string[]) {
  const [store, setStore] = useState<Record<string, Loaded>>({});
  const asked = useRef(new Set<string>());
  const load = useCallback((id: string) => {
    asked.current.add(id);
    fetch(`${BASE}/data/charts/${chartFileStem(id)}.json`, { cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((data: ChartData) => setStore((s) => ({ ...s, [id]: { data } })))
      .catch(() => setStore((s) => ({ ...s, [id]: { error: true } })));
  }, []);
  const key = ids.join("|");
  useEffect(() => { for (const id of key.split("|")) if (id && !asked.current.has(id)) load(id); }, [key, load]);
  const retry = (id: string) => { setStore((s) => { const next = { ...s }; delete next[id]; return next; }); load(id); };
  return { store, retry };
}

function SeriesChart({ id, points, mode, yRange, showAxis, mark, register, onHover }: {
  id: string; points: { time: string; value?: number }[]; mode: Mode; yRange: [number, number] | null; showAxis: boolean;
  mark: string | null; register: (id: string, api: Api | null) => void; onHover: (id: string, day: string | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [x, setX] = useState<number | null>(null);
  const hover = useRef(onHover);
  const reg = useRef(register);
  useEffect(() => { hover.current = onHover; reg.current = register; });
  const lo = yRange?.[0], hi = yRange?.[1];

  useEffect(() => {
    if (!box.current) return;
    const chart = createChart(box.current, {
      height: showAxis ? 176 : 150, autoSize: true,
      layout: { background: { type: ColorType.Solid, color: "#14181f" }, textColor: "#b9b4a8", attributionLogo: false },
      grid: { horzLines: { color: "#262b34" }, vertLines: { color: "#1c2028" } },
      rightPriceScale: { minimumWidth: 74, borderColor: "#333a45" },
      timeScale: { visible: showAxis, borderColor: "#333a45", fixLeftEdge: true, fixRightEdge: true },
      handleScroll: false, handleScale: false,
    });
    const series = chart.addSeries(LineSeries, {
      color: "#d9c79a", lineWidth: 2, priceLineVisible: false, lastValueVisible: false,
      priceFormat: mode === "pct" ? { type: "custom", minMove: 0.1, formatter: (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}%` } : { type: "price", precision: 2, minMove: 0.01 },
      ...(lo != null && hi != null ? { autoscaleInfoProvider: () => ({ priceRange: { minValue: lo, maxValue: hi } }) } : {}),
    });
    series.setData(points.map((p) => p.value == null ? { time: p.time } : { time: p.time, value: p.value }));
    chart.timeScale().fitContent();
    const place = () => setX(mark ? chart.timeScale().timeToCoordinate(mark as Time) : null);
    const frame = requestAnimationFrame(place);
    chart.timeScale().subscribeSizeChange(place);
    chart.timeScale().subscribeVisibleLogicalRangeChange(place);
    // Tylko ruch wywołany przez użytkownika jest przekazywany dalej - to przerywa pętlę między wykresami.
    chart.subscribeCrosshairMove((param) => { if (param.sourceEvent) hover.current(id, timeToDay(param.time)); });
    const values = new Map<string, number>();
    for (const p of points) if (p.value != null) values.set(p.time, p.value);
    reg.current(id, { chart, series, values });
    return () => { cancelAnimationFrame(frame); reg.current(id, null); chart.remove(); };
  }, [id, points, mode, lo, hi, showAxis, mark]);

  return <div className="relative" onMouseLeave={() => onHover(id, null)}>
    <div ref={box} aria-hidden="true" className="w-full overflow-hidden rounded-md" />
    {x != null && <span aria-hidden="true" className="pointer-events-none absolute bottom-0 top-0 z-10 border-l-2 border-dashed border-amber-200" style={{ left: x }} />}
  </div>;
}

/** Wykresy jeden pod drugim na wspólnej osi dat. Główna spółka zawsze na górze. */
export function CompareCharts({ main, added, onToggle, companies, event, suggestions = [], quoted }: {
  main: string; added: string[]; onToggle: (id: string) => void; companies: Record<string, TechCompany>;
  event: ChartEventMark | null; suggestions?: ChartSuggestion[]; quoted?: Set<string>;
}) {
  const ids = [main, ...added.filter((id) => id !== main)].slice(0, MAX_CHARTS);
  const { store, retry } = useCharts(ids);
  const [picked, setPicked] = useState<Range | null>(null);
  const [mode, setMode] = useState<Mode>("price");
  const [hover, setHover] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [more, setMore] = useState(false);
  const apis = useRef(new Map<string, Api>());
  const register = useCallback((id: string, api: Api | null) => { if (api) apis.current.set(id, api); else apis.current.delete(id); }, []);
  const onHover = useCallback((source: string, day: string | null) => {
    setHover(day);
    for (const [id, api] of apis.current) {
      if (id === source) continue;
      const value = day ? api.values.get(day) : undefined;
      if (day && value != null) api.chart.setCrosshairPosition(value, day as Time, api.series); else api.chart.clearCrosshairPosition();
    }
  }, []);

  const range: Range = picked || (event ? "around" : "90");
  const name = (id: string) => companies[id]?.name || id;
  const bars = (id: string) => store[id]?.data ? toBars(store[id].data!.candles).filter((b) => typeof b.t === "string").map((b) => ({ day: dayOf(b.t), c: b.c })) : [];
  const latest = ids.map((id) => bars(id).at(-1)?.day || "").sort().at(-1) || "";
  let from = "", to = "";
  if (latest) {
    if (range === "around" && event) {
      // Termin w przyszłości: zostaje miejsce na znacznik, a po lewej widać ostatnie istniejące notowania.
      from = event.day > latest ? [addDays(event.day, -10), addDays(latest, -10)].sort()[0] : addDays(event.day, -10);
      to = event.day > latest ? addDays(event.day, 1) : [addDays(event.day, 10), latest].sort()[0];
    } else {
      to = latest;
      from = addDays(latest, -Number(range === "around" ? 90 : range));
      if (event && event.day > latest && event.day <= addDays(latest, 45)) to = addDays(event.day, 1);
    }
  }
  const inside = Boolean(event && from && event.day >= from && event.day <= to);
  // Wspólny kalendarz: każdy dzień, w którym handlowano choć jedną ze spółek, plus dzień zdarzenia.
  const days = new Set<string>();
  for (const id of ids) for (const b of bars(id)) if (b.day >= from && b.day <= to) days.add(b.day);
  if (inside) { days.add(event!.day); if (event!.day > latest) days.add(to); }
  const calendar = [...days].sort();
  const series = ids.map((id) => {
    const own = new Map(bars(id).filter((b) => b.day >= from && b.day <= to).map((b) => [b.day, b.c]));
    const first = calendar.find((day) => own.has(day));
    const last = [...calendar].reverse().find((day) => own.has(day));
    const base = first ? own.get(first)! : null;
    const value = (day: string) => !own.has(day) ? undefined : mode === "pct" && base ? (own.get(day)! / base - 1) * 100 : own.get(day)!;
    return { id, own, first, last, points: calendar.map((day) => ({ time: day, value: value(day) })),
      change: base && last ? (own.get(last)! / base - 1) * 100 : null };
  });
  const pointsKey = `${calendar.join(",")}|${mode}`;
  const stable = useRef(new Map<string, { key: string; points: { time: string; value?: number }[] }>());
  const pointsFor = (item: (typeof series)[number]) => {
    const key = `${pointsKey}|${item.own.size}|${item.first}|${item.last}`;
    const kept = stable.current.get(item.id);
    if (kept?.key === key) return kept.points;
    stable.current.set(item.id, { key, points: item.points });
    return item.points;
  };
  const allValues = mode === "pct" ? series.flatMap((s) => s.points.flatMap((p) => p.value == null ? [] : [p.value])) : [];
  const pad = allValues.length ? Math.max(0.5, (Math.max(...allValues) - Math.min(...allValues)) * 0.08) : 0;
  const yRange: [number, number] | null = allValues.length ? [Math.min(...allValues) - pad, Math.max(...allValues) + pad] : null;
  const starts = new Set(series.flatMap((s) => s.first ? [s.first] : []));
  const withChart = series.filter((s) => s.own.size >= 2);
  const lastWithChart = withChart.at(-1)?.id;
  const full = ids.length >= MAX_CHARTS;
  const can = (id: string) => Boolean(companies[id]) && !id.includes(":") && (!quoted || quoted.has(id));
  const listed = suggestions.filter((s, i, all) => s.id !== main && all.findIndex((x) => x.id === s.id) === i);
  const options = Object.keys(companies).filter((id) => can(id) && !ids.includes(id)).sort((a, b) => name(a).localeCompare(name(b), "pl"));
  const addByQuery = () => {
    const text = query.trim().toLocaleLowerCase("pl");
    const hit = options.find((id) => id.toLocaleLowerCase("pl") === text || name(id).toLocaleLowerCase("pl") === text) ||
      options.find((id) => `${name(id)} (${id})`.toLocaleLowerCase("pl") === text);
    if (hit && !full) { onToggle(hit); setQuery(""); }
  };

  return <section id="wykresy" className="scroll-mt-4 space-y-2 border-t border-slate-700/70 pt-3" aria-label="Porównaj wykresy">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-sm font-semibold">Porównaj wykresy <span className="ml-1 rounded-full bg-slate-700 px-1.5 text-xs font-normal tabular-nums">{ids.length}</span>
        {from && <span className="ml-2 text-xs font-normal text-slate-400">{shortDay(from)} – {shortDay(to)} · {mode === "pct" ? "Zmiana %" : "Ceny"}</span>}</h3>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Zakres i tryb wykresów">
        <button type="button" className={button} aria-pressed={range === "around"} disabled={!event} onClick={() => setPicked("around")}>Wokół daty</button>
        <button type="button" className={button} aria-pressed={range === "30"} onClick={() => setPicked("30")}>30 dni</button>
        <button type="button" className={button} aria-pressed={range === "90"} onClick={() => setPicked("90")}>90 dni</button>
        <button type="button" className={button} aria-pressed={mode === "pct"} onClick={() => setMode(mode === "pct" ? "price" : "pct")}>Zmiana %</button>
      </div>
    </div>
    {event && (inside ? <p className="text-xs text-amber-100/90">{event.label} · {shortDay(event.day)} · linia przerywana
      <span className="ml-1 text-slate-400">· {event.title}</span></p> :
      from ? <p className="text-xs text-slate-300">Zdarzenie poza zakresem ({shownDate(event.day)}).{" "}
        <button type="button" className="underline" onClick={() => setPicked("around")}>Wokół daty</button></p> : null)}
    {mode === "pct" && starts.size > 1 && <p className="text-xs text-amber-200">Różne daty startu – każda seria liczy zmianę od własnego pierwszego notowania w zakresie.</p>}

    <div className="space-y-2">
      {series.map((item) => {
        const state = store[item.id];
        const at = hover && item.own.has(hover) ? item.own.get(hover)! : null;
        const base = item.first ? item.own.get(item.first)! : null;
        return <div key={item.id} className="rounded-lg border border-slate-700/80 bg-[#14181f] px-2 py-1.5" role="group" aria-label={`Wykres: ${name(item.id)}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
            <p><b>{name(item.id)}</b> <span className="text-xs text-slate-400">{item.id}{item.id === main && " · spółka główna"}
              {mode === "pct" && item.first && ` · Start ${shortDay(item.first)}`}{state?.data && mode === "price" && ` · ${state.data.currency}`}</span></p>
            <p className="flex items-baseline gap-2 text-xs tabular-nums">
              {hover && state?.data && item.own.size >= 2 ? at != null && base ?
                <span>{shortDay(hover)} · {mode === "pct" ? `${at / base - 1 > 0 ? "+" : ""}${num((at / base - 1) * 100, 1)}%` : `${num(at)} ${state.data.currency}`}</span> :
                <span className="text-slate-400">{shortDay(hover)} · brak notowania tego dnia</span> :
                mode === "price" ? item.last && state?.data && <span>{num(item.own.get(item.last)!)} {state.data.currency}</span> :
                  item.change != null && <span className={item.change > 0 ? "text-emerald-300" : item.change < 0 ? "text-rose-300" : ""}>
                    {item.change > 0 ? "+" : ""}{num(item.change, 1)}%</span>}
              {item.id !== main && <button type="button" className="text-slate-300 underline" aria-label={`Usuń wykres: ${name(item.id)}`} onClick={() => onToggle(item.id)}>Usuń</button>}
            </p>
          </div>
          {!state ? <p className="py-3 text-xs text-slate-400">Ładowanie notowań…</p> :
            state.error ? <p className="py-3 text-xs text-slate-300">Brak danych o kursie.{" "}
              <button type="button" className="underline" onClick={() => retry(item.id)}>Spróbuj ponownie</button></p> :
              item.own.size < 2 ? <p className="py-3 text-xs text-slate-300">Brak notowań w tym okresie.</p> :
                <SeriesChart id={item.id} points={pointsFor(item)} mode={mode} yRange={yRange} showAxis={item.id === lastWithChart}
                  mark={inside ? event!.day : null} register={register} onHover={onHover} />}
          {state?.data && item.last && <p className="text-[11px] text-slate-400">{state.data.source} · zamknięcia dzienne sesji regularnej, {state.data.currency} · dane {shownDate(item.first!)} – {shownDate(item.last)}</p>}
        </div>;
      })}
    </div>

    <div className="space-y-1.5">
      <p className="text-xs font-semibold text-slate-200">Spółki do porównania</p>
      {listed.length ? <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        {listed.slice(0, more ? listed.length : 3).map((s) => <li key={s.id} className="flex min-w-0 items-center justify-between gap-2 rounded-md border border-slate-700/80 px-2 py-1">
          <span className="min-w-0"><b className="block truncate text-sm">{name(s.id)}</b><span className="block truncate text-[11px] text-slate-400" title={s.reason}>{s.reason}</span></span>
          <ChartButton id={s.id} name={name(s.id)} on={ids.includes(s.id)} disabled={!can(s.id) || (full && !ids.includes(s.id))} onToggle={onToggle} />
        </li>)}
      </ul> : <p className="text-xs text-slate-400">Brak spółek wymienionych w wybranym fakcie i w udokumentowanych relacjach. Możesz dodać spółkę z katalogu.</p>}
      {listed.length > 3 && <button type="button" className="text-xs text-slate-300 underline" onClick={() => setMore(!more)}>{more ? "Pokaż mniej" : `Pokaż więcej (${listed.length - 3})`}</button>}
      <form className="flex flex-wrap items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); addByQuery(); }}>
        <label className="text-xs text-slate-300" htmlFor="chart-add">Dodaj z katalogu</label>
        <input id="chart-add" list="chart-add-list" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="nazwa lub ticker"
          className="!w-44 min-w-0 rounded-md border border-slate-600 bg-transparent px-2 py-1 text-xs" disabled={full} />
        <datalist id="chart-add-list">{options.map((id) => <option key={id} value={`${name(id)} (${id})`} />)}</datalist>
        <button type="submit" className={button} disabled={full || !query.trim()}>+ Wykres</button>
        {full && <span className="text-[11px] text-slate-400">Najwyżej {MAX_CHARTS} wykresy naraz – usuń jeden, aby dodać kolejny.</span>}
      </form>
    </div>
    <p className="text-[11px] text-slate-400">Ruch kursu obok daty zdarzenia to obserwacja w czasie, nie dowód przyczyny i nie zalecenie. Dni bez sesji na danej giełdzie zostają puste – linia nie jest przedłużana.</p>
  </section>;
}

/** Jeden wzorzec dodawania serii w całej aplikacji; stała szerokość, żeby układ nie skakał. */
export function ChartButton({ id, name, on, disabled, onToggle }: {
  id: string; name: string; on: boolean; disabled?: boolean; onToggle: (id: string) => void;
}) {
  return <button type="button" aria-pressed={on} disabled={disabled} onClick={() => onToggle(id)}
    aria-label={on ? `Usuń wykres: ${name}` : `Dodaj wykres: ${name}`}
    className="w-[6.75rem] shrink-0 whitespace-nowrap rounded-md border border-slate-600 px-1.5 py-1 text-center text-[11px] text-slate-100 hover:border-slate-400 aria-pressed:border-amber-200/70 aria-pressed:bg-slate-700/60 disabled:opacity-40">
    {on ? "✓ Na wykresie" : "+ Wykres"}</button>;
}

/** Wspólny stan dodanych serii; przy zmianie spółki głównej zaczyna od nowa. */
export function useChartPicks(main: string) {
  const [state, setState] = useState<{ main: string; ids: string[] }>({ main, ids: [] });
  const ids = state.main === main ? state.ids : [];
  const toggle = (id: string) => {
    if (id === main) return;
    if (ids.includes(id)) setState({ main, ids: ids.filter((x) => x !== id) });
    else if (ids.length < MAX_CHARTS - 1) setState({ main, ids: [...ids, id] });
  };
  return [ids, toggle] as const;
}
