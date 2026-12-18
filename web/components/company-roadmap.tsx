"use client";
import Link from "next/link";
import { useState } from "react";
import { CompanyContext, CompanyEnthusiasm } from "@/components/market-enthusiasm";
import items from "@/lib/company-roadmap.json";
import type { WorldRow } from "@/lib/data";
import { addDays, shownDate, warsawDay, type Publication, type TechCompany } from "@/lib/tech-radar";

const statuses: Record<string, { label: string; tone: string }> = {
  released: { label: "Udostępniono", tone: "text-emerald-300" },
  preview: { label: "Wersja testowa", tone: "text-sky-300" },
  planned: { label: "Zapowiedź", tone: "text-amber-300" },
  goal: { label: "Cel spółki", tone: "text-violet-300" },
};
const control = "min-w-0 max-w-full !w-auto text-sm";
const link = "text-sky-300 underline decoration-sky-300/50 underline-offset-2";
const cleanPath = (value: string) => {
  const url = new URL(value);
  return url.origin + url.pathname.replace(/\/$/, "");
};

export function CompanyRoadmap({ companies, prices, records, initialTicker }: {
  companies: Record<string, TechCompany>; prices: WorldRow[]; records: Publication[]; initialTicker: string;
}) {
  const [picked, setPicked] = useState(initialTicker);
  const [sector, setSector] = useState("");
  const [year, setYear] = useState("");
  const [status, setStatus] = useState("");
  const [showAll, setShowAll] = useState(false);
  const sectors = [...new Set(Object.values(companies).map((company) => company.sector))].filter(Boolean).sort((a, b) => a.localeCompare(b, "pl"));
  const options = Object.keys(companies).filter((id) => !sector || companies[id].sector === sector)
    .sort((a, b) => companies[a].name.localeCompare(companies[b].name, "pl"));
  const ticker = options.includes(picked) ? picked : options.includes("ANT") ? "ANT" : options[0];
  if (!ticker) return null;
  const name = companies[ticker].name;
  const quote = prices.find((row) => row.ticker === ticker);
  const milestones = items.filter((row) => row.companies.includes(ticker));
  const years = [...new Set(milestones.flatMap((row) => [row.announced.slice(0, 4), ...(row.targetYear ? [row.targetYear] : [])]))].sort();
  const shown = milestones.filter((row) => (!status || row.status === status) &&
    (!year || row.announced.startsWith(year) || row.targetYear === year))
    .sort((a, b) => b.announced.localeCompare(a.announced));
  const already = new Set(milestones.map((row) => cleanPath(row.url)));
  const today = warsawDay();
  // Wydawca i nagłówek służą do wyszukania materiału. Status realizacji wymaga osobnego źródła.
  const related = records.filter((row) => row.original && row.companies.includes(ticker) && row.kind === "news" &&
    row.published_at && warsawDay(row.published_at) >= addDays(today, -30) &&
    /\b(introducing|launch(?:es|ed|ing)?|releases?|roll(?:s|ing)? out|roadmap|preview|general availability|premiera|udostępni\w*|wdrożeni\w*)\b/i.test(row.title) &&
    !already.has(cleanPath(row.url))).slice(0, 8);

  return <section className="space-y-3">
    <div className="flex flex-wrap gap-2 text-sm" aria-label="Wybór spółki">
      <label className="flex items-center gap-1.5">Branża <select className={control} value={sector} onChange={(e) => {
        setSector(e.target.value); setYear(""); setStatus(""); setShowAll(false);
      }}>
        <option value="">Wszystkie</option>{sectors.map((value) => <option key={value}>{value}</option>)}
      </select></label>
      <label className="flex items-center gap-1.5">Spółka <select className={control} value={ticker} onChange={(e) => {
        setPicked(e.target.value); setYear(""); setStatus(""); setShowAll(false);
      }}>
        {options.map((id) => <option value={id} key={id}>{companies[id].name}</option>)}
      </select></label>
    </div>
    <CompanyEnthusiasm name={name} quote={quote} prices={prices} />
    <section className="rounded-xl border border-slate-700/80 bg-[#101b2c] px-3 py-2" aria-label="Cele i realizacja">
      <div className="flex flex-wrap items-center justify-between gap-2 py-1">
        <h2 className="font-semibold">Cele i realizacja</h2>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Rok roadmapy" value={year} className={control} onChange={(e) => { setYear(e.target.value); setShowAll(false); }}>
            <option value="">Wszystkie lata</option>{years.map((value) => <option key={value}>{value}</option>)}
          </select>
          <select aria-label="Status roadmapy" value={status} className={control} onChange={(e) => { setStatus(e.target.value); setShowAll(false); }}>
            <option value="">Wszystkie statusy</option>
            {Object.entries(statuses).map(([id, value]) => <option value={id} key={id}>{value.label}</option>)}
          </select>
        </div>
      </div>
      {shown.length ? <ul className="divide-y divide-slate-700/70 border-t border-slate-700/70">
        {shown.slice(0, showAll ? shown.length : 6).map((row) => <li key={row.id}>
          <details className="py-1">
            <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2 rounded text-sm sm:grid-cols-[minmax(0,1fr)_8rem_7rem]">
              <strong className="min-w-0 truncate font-medium" title={row.title}>› {row.title}</strong>
              <span className={`whitespace-nowrap text-xs ${statuses[row.status].tone}`}>{statuses[row.status].label}</span>
              <span className="hidden text-right text-xs text-slate-300 sm:block">{row.target || shownDate(row.announced)}</span>
            </summary>
            <div className="space-y-1 px-2 pb-2 text-sm text-slate-200">
              <p>{row.detail}</p>
              {row.watch && <p className="text-xs text-slate-300">Do obserwacji · {row.watch}</p>}
              <p className="text-xs text-slate-300">{row.category} · Komunikat z {shownDate(row.announced)}
                {row.target && ` · Termin wg spółki ${row.target.toLocaleLowerCase("pl")}`} · <a className={link} href={row.url} target="_blank" rel="noreferrer">{row.source}</a></p>
            </div>
          </details>
        </li>)}
      </ul> : <p className="border-t border-slate-700/70 py-2 text-sm text-slate-300">
        {milestones.length ? "Brak pozycji dla wybranych filtrów." : "Brak udokumentowanych pozycji w roadmapie tej spółki."}
      </p>}
      {shown.length > 6 && <button className={`text-xs ${link}`} type="button" onClick={() => setShowAll(!showAll)}>
        {showAll ? "Zwiń listę" : `Pokaż wszystkie (${shown.length})`}
      </button>}
    </section>
    {related.length > 0 && <details className="rounded-xl border border-slate-700/80 bg-[#101b2c] px-3 py-2">
      <summary className="cursor-pointer text-sm font-medium">Komunikaty produktowe z ostatnich 30 dni · {related.length}</summary>
      <ul className="divide-y divide-slate-700/70">
        {related.map((row) => <li key={row.id} className="py-1 text-sm">
          <a className={link} href={row.url} target="_blank" rel="noreferrer">{row.title}</a>
          <span className="ml-2 text-xs text-slate-300">{shownDate(row.published_at!)} · {row.source}</span>
        </li>)}
      </ul>
    </details>}
    <CompanyContext ticker={ticker} quote={quote} records={records} />
    <div className="flex flex-wrap gap-3 text-xs">
      <Link className={link} href={`/kalendarz/?t=${encodeURIComponent(ticker)}`}>Kalendarz spółki</Link>
      <Link className={link} href={`/proces/?t=${encodeURIComponent(ticker)}`}>Przejdź proces dla tej spółki</Link>
      {quote && <Link className={link} href={`/wykres/?t=${encodeURIComponent(ticker)}`}>Wykres spółki</Link>}
    </div>
  </section>;
}
