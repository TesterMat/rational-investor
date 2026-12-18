"use client";
import Link from "next/link";
import { useState } from "react";
import { CashFlow, relationSuggestions, type FlowTab } from "@/components/cash-flow";
import { ChartButton, CompareCharts, MAX_CHARTS, useChartPicks, type ChartEventMark } from "@/components/compare-charts";
import { factType, recentCompanyFacts } from "@/lib/company-facts";
import profiles from "@/lib/company-profiles.json";
import roadmap from "@/lib/company-roadmap.json";
import type { Application } from "@/lib/techradar";
import { shownDate, warsawDay, type Publication, type Relationship, type TechCompany } from "@/lib/tech-radar";

type Tab = "events" | "roadmap" | "map" | "calendar";
const tabs: [Tab, string][] = [["events", "Wydarzenia"], ["roadmap", "Roadmapa"], ["map", "Mapa powiązań"], ["calendar", "Kalendarz"]];
const states: Record<string, string> = { released: "Udostępniono", preview: "Wersja testowa", planned: "Zapowiedziane", goal: "Cel spółki" };
const link = "text-xs text-slate-300 underline underline-offset-2";
const shortDay = (day: string) => `${day.slice(8)}.${day.slice(5, 7)}`;
const head = "px-2 py-1 text-left text-[11px] font-medium uppercase tracking-wide text-slate-400";

/** Krok „Fakty": krótkie tabele z rozwijanym szczegółem, mapa powiązań i wspólny stos wykresów pod spodem. */
export function ProcessFacts({ ticker, companies, records, relationships, applications, quoted }: {
  ticker: string; companies: Record<string, TechCompany>; records: Publication[]; relationships: Relationship[];
  applications: Application[]; quoted: Set<string>;
}) {
  const [tab, setTab] = useState<Tab>("events");
  const [mapTab, setMapTab] = useState<FlowTab>("flow");
  const [selected, setSelected] = useState<{ ticker: string; id: string } | null>(null);
  const [limit, setLimit] = useState(6);
  const [openPlan, setOpenPlan] = useState("");
  const [moreRelated, setMoreRelated] = useState(false);
  const [charts, toggle] = useChartPicks(ticker);
  const today = warsawDay();
  const name = (id: string) => companies[id]?.name || id.replace(/^[a-z]+:/, "");
  const facts = recentCompanyFacts(records, ticker, today);
  const terms = records.filter((row) => row.companies.includes(ticker) && row.scheduled_at && warsawDay(row.scheduled_at) >= today && row.status !== "odwołany")
    .sort((a, b) => Date.parse(a.scheduled_at!) - Date.parse(b.scheduled_at!));
  const plans = roadmap.filter((row) => row.companies.includes(ticker)).sort((a, b) => b.announced.localeCompare(a.announced));
  const pickedId = selected?.ticker === ticker ? selected.id : "";
  const fact = facts.find((row) => row.id === pickedId);
  const term = terms.find((row) => row.id === pickedId);
  const row = fact || term;
  const event: ChartEventMark | null = fact ? { day: warsawDay(fact.published_at!), label: "Publikacja", title: fact.title } :
    term ? { day: warsawDay(term.scheduled_at!), label: "Ogłoszony termin", title: term.title } : null;
  const mentioned = (row?.companies || []).filter((id) => id !== ticker);
  const reason = fact?.focus_kind === "talks" ? "Wymieniona w doniesieniu o rozmowach" : term ? "Wymieniona przy terminie" : "Wymieniona w komunikacie";
  const select = (next: Publication) => {
    if (pickedId === next.id) return setSelected(null);
    setSelected({ ticker, id: next.id });
    setMoreRelated(false);
    // News o rozmowach albo współpracy ustawia mapę na właściwą zakładkę; terminy giełdowe nie tworzą relacji.
    if (next.focus_kind === "talks") setMapTab("talks");
    else if (next.focus_kind === "relationship") setMapTab("partners");
    else if (next.focus_kind === "agreement") setMapTab("flow");
  };
  const full = charts.length >= MAX_CHARTS - 1;
  const can = (id: string) => Boolean(companies[id]) && !id.includes(":") && quoted.has(id);

  const factDay = (item: Publication) => shortDay(warsawDay(item.published_at!));
  const termDay = (item: Publication) => `${shortDay(warsawDay(item.scheduled_at!))}.${warsawDay(item.scheduled_at!).slice(2, 4)}`;
  const detail = (item: Publication, when: string) => <tr className="bg-[#14181f]">
    <td colSpan={3} className="px-2 pb-2 pt-1">
      <div className="space-y-1.5 border-l-2 border-amber-200/60 pl-2 text-xs text-slate-300">
        <p className="text-sm font-semibold text-slate-100">{item.title}</p>
        {item.detail && <p className="text-sm text-slate-200">{item.detail}</p>}
        <p>{item.status || factType(item)} · {when}{!item.original && " · relacja prasowa"} · <a className="underline" href={item.url} target="_blank" rel="noreferrer">Źródło: {item.source}</a>
          {item.references?.map((ref) => <a key={ref.url} className="ml-2 underline" href={ref.url} target="_blank" rel="noreferrer">{ref.source}</a>)}</p>
        {mentioned.length > 0 && <ul className="space-y-1">
          {mentioned.slice(0, moreRelated ? mentioned.length : 3).map((id) => <li key={id} className="flex items-center justify-between gap-2 rounded-md border border-slate-700 px-2 py-1">
            <span className="min-w-0"><b className="block truncate text-sm text-slate-100">{name(id)}</b><span className="block truncate text-[11px] text-slate-400">{reason}</span></span>
            {can(id) ? <ChartButton id={id} name={name(id)} on={charts.includes(id)} disabled={full && !charts.includes(id)} onToggle={toggle} /> :
              <span className="text-[11px] text-slate-400">Brak notowań</span>}
          </li>)}
        </ul>}
        {mentioned.length > 3 && <button type="button" className="underline" onClick={() => setMoreRelated(!moreRelated)}>{moreRelated ? "Pokaż mniej" : `Pokaż więcej (${mentioned.length - 3})`}</button>}
      </div>
    </td>
  </tr>;
  const table = (rows: Publication[], date: (item: Publication) => string, type: (item: Publication) => string, label: string) =>
    <table className="w-full table-fixed border-collapse text-sm" aria-label={label}>
      <thead><tr className="border-b border-slate-700/70"><th scope="col" className={`${head} w-[4.5rem]`}>Data</th><th scope="col" className={head}>Wydarzenie</th>
        <th scope="col" className={`${head} w-0 !px-0 sm:w-36 sm:!px-2`}><span className="hidden sm:inline">Typ</span></th></tr></thead>
      <tbody>
        {rows.map((item) => {
          const on = pickedId === item.id;
          return [<tr key={item.id} className={`border-b border-slate-700/40 ${on ? "bg-slate-700/40" : "hover:bg-slate-700/20"}`}>
            <td className="px-2 py-1 align-top text-xs tabular-nums text-slate-300">{date(item)}</td>
            <th scope="row" className="min-w-0 px-2 py-1 text-left font-medium">
              <button type="button" className="flex min-h-8 w-full min-w-0 items-center gap-1.5 text-left" aria-expanded={on} onClick={() => select(item)}>
                <span aria-hidden="true" className="shrink-0 text-amber-200/80">{on ? "⌄" : "›"}</span>
                <span className="min-w-0"><span className="line-clamp-2 sm:line-clamp-1">{item.title}</span>
                  <span className="block truncate text-[11px] font-normal text-slate-400 sm:hidden">{type(item)}</span></span>
              </button>
            </th>
            <td className="truncate align-top text-xs text-slate-300 sm:px-2 sm:py-1"><span className="hidden sm:inline">{type(item)}</span></td>
          </tr>, on && <FragmentRow key={`${item.id}-d`}>{detail(item, shownDate(date === factDay ? item.published_at! : item.scheduled_at!))}</FragmentRow>];
        })}
      </tbody>
    </table>;
  const suggestions = [...mentioned.map((id) => ({ id, reason })), ...relationSuggestions(ticker, relationships)];
  const profile = (profiles as Record<string, string>)[ticker];

  return <div className="space-y-3">
    {profile && <p className="text-xs text-slate-300"><b className="text-slate-200">O spółce:</b> {profile}</p>}
    <div className="flex flex-wrap gap-1" role="tablist" aria-label="Widoki faktów">
      {tabs.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
        className="rounded-md border border-slate-600 px-2.5 py-1 text-xs sm:text-sm aria-selected:border-amber-200/70 aria-selected:bg-slate-700/60">{label}</button>)}
    </div>

    {tab === "events" && <div className="space-y-1">
      <h3 className="text-sm font-semibold">Co się wydarzyło? <span className="text-xs font-normal text-slate-400">· ostatnie 30 dni</span></h3>
      {facts.length ? table(facts.slice(0, limit), factDay, factType, "Wydarzenia spółki") : <p className="text-sm text-slate-300">Brak publikacji z ostatnich 30 dni w zebranych źródłach.</p>}
      <div className="flex flex-wrap gap-3">
        {facts.length > limit && <button type="button" className={link} onClick={() => setLimit(limit + 6)}>Pokaż więcej faktów</button>}
        <Link className={link} href={`/publikacje/?t=${encodeURIComponent(ticker)}`}>Rejestr publikacji</Link>
      </div>
    </div>}

    {tab === "roadmap" && <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2"><h3 className="text-sm font-semibold">Co zapowiedzieli i co już działa?</h3>
        <Link className={link} href={`/roadmapy/?t=${encodeURIComponent(ticker)}`}>Pełna roadmapa ↗</Link></div>
      {plans.length ? <table className="w-full table-fixed border-collapse text-sm" aria-label="Roadmapa spółki">
        <thead><tr className="border-b border-slate-700/70"><th scope="col" className={`${head} w-24`}>Termin</th><th scope="col" className={head}>Projekt lub wdrożenie</th>
          <th scope="col" className={`${head} w-0 !px-0 sm:w-36 sm:!px-2`}><span className="hidden sm:inline">Stan</span></th></tr></thead>
        <tbody>{plans.map((plan) => {
          const on = openPlan === plan.id;
          const done = plan.status === "released" || plan.status === "preview";
          return [<tr key={plan.id} className={`border-b border-slate-700/40 ${on ? "bg-slate-700/40" : "hover:bg-slate-700/20"}`}>
            <td className="px-2 py-1 align-top text-xs tabular-nums text-slate-300">{done ? shownDate(plan.announced) : plan.target || "Bez daty"}</td>
            <th scope="row" className="min-w-0 px-2 py-1 text-left font-medium">
              <button type="button" className="flex min-h-8 w-full min-w-0 items-center gap-1.5 text-left" aria-expanded={on} onClick={() => setOpenPlan(on ? "" : plan.id)}>
                <span aria-hidden="true" className="shrink-0 text-amber-200/80">{on ? "⌄" : "›"}</span>
                <span className="min-w-0"><span className="line-clamp-2 sm:line-clamp-1">{plan.title}</span>
                  <span className="block truncate text-[11px] font-normal text-slate-400 sm:hidden">{states[plan.status]}</span></span>
              </button>
            </th>
            <td className="align-top text-xs text-slate-300 sm:px-2 sm:py-1"><span className="hidden sm:inline">{states[plan.status]}</span></td>
          </tr>, on && <tr key={`${plan.id}-d`} className="bg-[#14181f]"><td colSpan={3} className="px-2 pb-2 pt-1">
            <div className="space-y-1 border-l-2 border-amber-200/60 pl-2 text-xs text-slate-300">
              <p className="text-sm text-slate-200">{plan.detail}</p>
              <p>Stan: {states[plan.status]} · ostatnia potwierdzona aktualizacja {shownDate(plan.announced)} · termin: {plan.target || "Bez daty"}</p>
              {plan.watch && <p>Do obserwacji · {plan.watch}</p>}
              <p><a className="underline" href={plan.url} target="_blank" rel="noreferrer">Źródło: {plan.source}</a></p>
            </div></td></tr>];
        })}</tbody>
      </table> : <p className="text-sm text-slate-300">Brak udokumentowanych pozycji w roadmapie tej spółki.</p>}
    </div>}

    {tab === "map" && <CashFlow focus={ticker} companies={companies} relationships={relationships} applications={applications} records={records}
      charts={charts} onChart={toggle} tab={mapTab} onTab={setMapTab} highlight={mentioned} quoted={quoted} />}

    {tab === "calendar" && <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2"><h3 className="text-sm font-semibold">Nadchodzące terminy</h3>
        <Link className={link} href={`/kalendarz/?t=${encodeURIComponent(ticker)}`}>Kalendarz spółki ↗</Link></div>
      {terms.length ? table(terms, termDay, (item) => item.status || "Termin", "Nadchodzące terminy spółki") :
        <p className="text-sm text-slate-300">Brak nadchodzących terminów dla tej spółki w zebranych źródłach.</p>}
    </div>}

    {quoted.has(ticker) ? <CompareCharts key={ticker} main={ticker} added={charts} onToggle={toggle} companies={companies} event={event} suggestions={suggestions} quoted={quoted} /> :
      <p className="border-t border-slate-700/70 pt-3 text-sm text-slate-300">Brak danych o kursie tej spółki w aplikacji (spółka prywatna albo brak źródła notowań). Fakty, roadmapa i mapa działają bez wykresu.</p>}
  </div>;
}

function FragmentRow({ children }: { children: React.ReactNode }) { return <>{children}</>; }
