"use client";
import Link from "next/link";
import { useState } from "react";
import { ChartButton, CompareCharts, useChartPicks } from "@/components/compare-charts";
import { useData } from "@/lib/data";
import type { Application } from "@/lib/techradar";
import { shownDate, type Publication, type Relationship, type TechCompany } from "@/lib/tech-radar";

export type FlowTab = "flow" | "partners" | "talks";
type Node = {
  key: string; id?: string; name: string; kind: string; amount: string; status: string; date: string;
  source: string; url: string; detail: string;
};
const tabs: [FlowTab, string][] = [["flow", "Przepływ pieniędzy"], ["partners", "Współpraca"], ["talks", "Rozmowy"]];
const hidden = "Kwota nieujawniona";
/** Najpierw pozycje z kwotą podaną przez źródło, potem od najnowszych. */
const byDate = (a: Node, b: Node) => Number(b.amount !== hidden) - Number(a.amount !== hidden) || (b.date || "").localeCompare(a.date || "");
const day = (value: string) => value.length >= 10 ? shownDate(value) : value || "bez daty";

/** Relacje wokół spółki: przepływ pieniędzy (strzałki), współpraca (linie) i rozmowy z doniesień (linie przerywane). */
export function CashFlow({ focus, companies, relationships, applications, records = [], charts, onChart, tab, onTab, highlight = [], quoted }: {
  focus: string; companies: Record<string, TechCompany>; relationships: Relationship[]; applications: Application[];
  records?: Publication[]; charts: string[]; onChart: (id: string) => void;
  tab?: FlowTab; onTab?: (tab: FlowTab) => void; highlight?: string[]; quoted?: Set<string>;
}) {
  const [ownTab, setOwnTab] = useState<FlowTab>("flow");
  const [picked, setPicked] = useState("");
  const [all, setAll] = useState(false);
  const active = tab || ownTab;
  const choose = (next: FlowTab) => { setPicked(""); setAll(false); if (onTab) onTab(next); else setOwnTab(next); };
  const name = (id: string) => companies[id]?.name || id.replace(/^[a-z]+:/, "");
  const chartable = (id?: string) => Boolean(id && companies[id] && !id.includes(":") && (!quoted || quoted.has(id)));
  const rel = (row: Relationship, other: string, suffix = ""): Node => ({ key: row.id + suffix, id: companies[other] ? other : undefined, name: name(other),
    kind: row.type, amount: row.amount || (row.flow ? hidden : ""), status: row.status, date: row.date,
    source: row.source, url: row.url, detail: row.detail || row.label });
  const also = (row: Relationship, other: string) => (row.also || []).filter((id) => id !== focus && id !== other)
    .map((id) => ({ ...rel(row, id, `-${id}`), amount: "", kind: `${row.type} · strona tej samej umowy` }));

  const incoming = [
    ...relationships.filter((r) => r.flow?.receiver === focus).map((r) => rel(r, r.flow!.payer)),
    ...applications.filter((a) => a.supplier === focus).map((a): Node => ({ key: a.id, name: a.user, kind: `Odbiorca technologii · ${a.industry}`,
      amount: hidden, status: a.status, date: a.date || "", source: a.source, url: a.url, detail: `${a.technology}. ${a.use}` })),
  ].sort(byDate);
  const outgoing = relationships.filter((r) => r.flow?.payer === focus).flatMap((r) => [rel(r, r.flow!.receiver), ...also(r, r.flow!.receiver)]).sort(byDate);
  const partners = relationships.filter((r) => !r.flow && [r.from, r.to, ...(r.also || [])].includes(focus))
    .flatMap((r) => [r.from, r.to, ...(r.also || [])].filter((id) => id !== focus).map((id) => rel(r, id, `-${id}`)))
    .sort((a, b) => b.date.localeCompare(a.date));
  const talks = records.filter((row) => row.focus_kind === "talks" && row.companies.includes(focus)).flatMap((row): Node[] => {
    const base = { amount: "", status: row.original ? "Rozmowy opisane w źródle" : "Doniesienie o rozmowach",
      date: row.published_at || "", source: row.source, url: row.url, detail: `${row.title}. ${row.detail || ""}`.trim() };
    const others = row.companies.filter((id) => id !== focus);
    return others.length ? others.map((id) => ({ ...base, key: `${row.id}-${id}`, id: companies[id] ? id : undefined, name: name(id), kind: "Wymieniona w doniesieniu" })) :
      [{ ...base, key: row.id, name: row.title, kind: "Doniesienie bez nazwanej spółki z katalogu" }];
  });
  const nodes = active === "flow" ? [...incoming, ...outgoing] : active === "partners" ? partners : talks;
  const detail = nodes.find((node) => node.key === picked);
  const limit = all ? Infinity : 6;
  const line = active === "talks" ? "border-dashed" : "border-solid";

  const item = (node: Node, side: "in" | "out" | "plain") => <li key={node.key} className="flex items-center">
    {side !== "in" && <span aria-hidden="true" className="hidden items-center text-slate-400 md:flex">
      <span className={`w-5 border-t ${line} border-slate-400`} />{side === "out" && <span className="-ml-1 text-xs">▶</span>}</span>}
    <div className={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-md border bg-[#14181f] px-2 py-1 ${
      picked === node.key ? "border-amber-200/70" : node.id && highlight.includes(node.id) ? "border-amber-200/40" : "border-slate-700"}`}>
      <button type="button" className="min-w-0 text-left" aria-expanded={picked === node.key} onClick={() => setPicked(picked === node.key ? "" : node.key)}>
        <b className="block truncate text-sm">{node.name}</b>
        <span className="block truncate text-[11px] text-slate-400">{node.amount || node.kind}</span>
      </button>
      {chartable(node.id) && <ChartButton id={node.id!} name={node.name} on={charts.includes(node.id!)} onToggle={onChart} />}
    </div>
    {side === "in" && <span aria-hidden="true" className="hidden items-center text-slate-400 md:flex">
      <span className={`w-5 border-t ${line} border-slate-400`} /><span className="-ml-1 text-xs">▶</span></span>}
  </li>;
  const column = (title: string, list: Node[], side: "in" | "out" | "plain", empty: string) => <div className="min-w-0">
    <h3 className="mb-1 text-xs font-semibold text-slate-200">{title} <span className="font-normal text-slate-400">· {list.length}</span></h3>
    {list.length ? <ul className="space-y-1">{list.slice(0, limit).map((node) => item(node, side))}</ul> : <p className="text-xs text-slate-400">{empty}</p>}
  </div>;
  const centre = <div className="self-center rounded-xl border-2 border-amber-200/60 bg-slate-700/50 px-3 py-3 text-center text-base font-semibold">{name(focus)}</div>;
  const down = <div aria-hidden="true" className="text-center text-slate-400 md:hidden">↓</div>;
  const longest = active === "flow" ? Math.max(incoming.length, outgoing.length) : nodes.length;

  return <section id="mapa" className="calendar-panel scroll-mt-4 space-y-2 px-3 py-3" aria-label={`Mapa powiązań: ${name(focus)}`}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold">Mapa powiązań · {name(focus)}</h2>
      <a className="text-xs text-slate-300 underline" href="#wykresy">Wykresy pod mapą ↓</a>
    </div>
    <div className="flex flex-wrap gap-1" role="tablist" aria-label="Rodzaj relacji">
      {tabs.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={active === id} onClick={() => choose(id)}
        className="rounded-md border border-slate-600 px-2 py-1 text-xs aria-selected:border-amber-200/70 aria-selected:bg-slate-700/60">{label}</button>)}
    </div>
    {active === "flow" ? <>
      <p className="text-[11px] text-slate-400">Strzałki pokazują, kto finansuje spółkę lub jej płaci oraz komu spółka płaci albo zobowiązała się zapłacić. Kierunek pochodzi z opisu w źródle.</p>
      <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        {column("Płacą spółce lub w nią inwestują", incoming, "in", "Brak udokumentowanych płacących w zebranych źródłach.")}
        {down}{centre}{down}
        {column("Spółka płaci", outgoing, "out", "Brak udokumentowanych zakupów w zebranych źródłach.")}
      </div>
    </> : <>
      <p className="text-[11px] text-slate-400">{active === "partners" ? "Potwierdzone projekty bez ujawnionego kierunku płatności. Linie nie mają strzałek." :
        "Podmioty wymienione w doniesieniach o rozmowach. Linia przerywana oznacza, że nie ma podpisanej umowy ani płatności."}</p>
      <div className="grid gap-2 md:grid-cols-[auto_minmax(0,1fr)]">
        {centre}{down}
        {column(active === "partners" ? "Współpracują" : "Wymienieni w rozmowach", nodes, "plain",
          active === "partners" ? "Brak udokumentowanej współpracy w zebranych źródłach." : "Brak doniesień o rozmowach w zebranych źródłach.")}
      </div>
    </>}
    {longest > 6 && <button type="button" className="text-xs text-slate-300 underline" onClick={() => setAll(!all)}>{all ? "Pokaż mniej" : `Pokaż wszystkie (${longest})`}</button>}
    {detail && <div className="space-y-1 rounded-md border border-amber-200/40 bg-[#14181f] p-2 text-sm" aria-live="polite">
      <p><b>{detail.name}</b>{detail.amount && <span className="ml-2 text-slate-200">{detail.amount}</span>} <span className="ml-1 text-xs text-slate-400">{detail.kind}</span></p>
      <p className="text-slate-200">{detail.detail}</p>
      <p className="text-xs text-slate-300">{detail.status} · {day(detail.date)} · <a className="underline" href={detail.url} target="_blank" rel="noreferrer">Źródło: {detail.source}</a>
        {detail.id && <Link className="ml-3 underline" href={`/proces/?t=${encodeURIComponent(detail.id)}`}>O spółce</Link>}</p>
    </div>}
    <p className="text-[11px] text-slate-400">Kwota jest widoczna tylko wtedy, gdy podało ją źródło; limity „do” i zobowiązania nie są sumowane. Lista obejmuje wyłącznie udokumentowane pozycje, więc nie jest pełna.</p>
  </section>;
}

/** Spółki, które można podpowiedzieć do porównania: tylko strony udokumentowanych relacji. */
export function relationSuggestions(focus: string, relationships: Relationship[]) {
  return relationships.filter((r) => [r.from, r.to, ...(r.also || [])].includes(focus))
    .sort((a, b) => b.date.localeCompare(a.date))
    .flatMap((r) => [r.from, r.to, ...(r.also || [])].filter((id) => id !== focus).map((id) => ({ id, reason: `${r.type} · udokumentowana relacja` })));
}

/** Mapa z własnym stosem wykresów pod spodem - dla widoków poza procesem. */
export function FlowWithCharts({ focus, companies, relationships, applications, records }: {
  focus: string; companies: Record<string, TechCompany>; relationships: Relationship[]; applications: Application[]; records?: Publication[];
}) {
  const { data } = useData();
  const [charts, toggle] = useChartPicks(focus);
  const rows = (data?.world?.rows || []).filter((row) => !row.type);
  const quoted = rows.length ? new Set(rows.map((row) => row.ticker)) : undefined;
  return <>
    <CashFlow focus={focus} companies={companies} relationships={relationships} applications={applications} records={records}
      charts={charts} onChart={toggle} quoted={quoted} />
    {quoted?.has(focus) && <div className="calendar-panel px-3 pb-3">
      <CompareCharts main={focus} added={charts} onToggle={toggle} companies={companies} event={null} quoted={quoted}
        suggestions={relationSuggestions(focus, relationships)} />
    </div>}
  </>;
}
