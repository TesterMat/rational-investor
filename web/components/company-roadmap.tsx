"use client";
import Link from "next/link";
import { useState } from "react";
import { CompanyEnthusiasm } from "@/components/market-enthusiasm";
import { CompanyContext } from "@/components/company-facts";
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
const monthLabel = (month: string) => {
  const text = new Date(`${month}-01T12:00:00Z`).toLocaleDateString("pl-PL", { month: "long", year: "numeric", timeZone: "UTC" });
  return text[0].toLocaleUpperCase("pl") + text.slice(1);
};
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
  const [open, setOpen] = useState("");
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
    .sort((a, b) => a.announced.localeCompare(b.announced));
  // Oś czasu: po lewej to, co już udostępniono (data komunikatu), po prawej terminy podane przez spółkę.
  type Column = { key: string; label: string; note: string; future: boolean; order: number; rows: typeof shown };
  const columns: Column[] = [];
  for (const row of shown) {
    const done = row.status === "released" || row.status === "preview";
    const month = row.announced.slice(0, 7);
    const column = done
      ? { key: `m${month}`, label: monthLabel(month), note: "udostępniono", future: false, order: Number(month.replace("-", "")) }
      : row.targetYear
        ? { key: `t${row.target}`, label: row.target, note: "termin wg spółki", future: true,
          order: Number(row.targetYear) + (/^I poł/i.test(row.target) ? 0.25 : /końca/i.test(row.target) ? 0.9 : 0.5) }
        : { key: "none", label: "Bez terminu", note: "spółka nie podała daty", future: true, order: 9999 };
    const found = columns.find((item) => item.key === column.key);
    if (found) found.rows.push(row); else columns.push({ ...column, rows: [row] });
  }
  columns.sort((a, b) => Number(a.future) - Number(b.future) || a.order - b.order);
  const firstFuture = columns.findIndex((column) => column.future);
  const detail = shown.find((row) => row.id === open);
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
        setSector(e.target.value); setYear(""); setStatus("");
      }}>
        <option value="">Wszystkie</option>{sectors.map((value) => <option key={value}>{value}</option>)}
      </select></label>
      <label className="flex items-center gap-1.5">Spółka <select className={control} value={ticker} onChange={(e) => {
        setPicked(e.target.value); setYear(""); setStatus("");
      }}>
        {options.map((id) => <option value={id} key={id}>{companies[id].name}</option>)}
      </select></label>
    </div>
    <CompanyEnthusiasm name={name} quote={quote} prices={prices} />
    <section className="calendar-panel px-3 py-2" aria-label="Cele i realizacja">
      <div className="flex flex-wrap items-center justify-between gap-2 py-1">
        <h2 className="font-semibold">Cele i realizacja</h2>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Rok roadmapy" value={year} className={control} onChange={(e) => { setYear(e.target.value); }}>
            <option value="">Wszystkie lata</option>{years.map((value) => <option key={value}>{value}</option>)}
          </select>
          <select aria-label="Status roadmapy" value={status} className={control} onChange={(e) => { setStatus(e.target.value); }}>
            <option value="">Wszystkie statusy</option>
            {Object.entries(statuses).map(([id, value]) => <option value={id} key={id}>{value.label}</option>)}
          </select>
        </div>
      </div>
      {shown.length ? <>
        <div className="overflow-x-auto border-t border-slate-700/70 pb-2 pt-3" tabIndex={0} aria-label="Roadmapa od lewej do prawej">
          <ol className="flex min-w-max items-stretch">
            {columns.map((column, index) => <li key={column.key} className="flex">
              {index === firstFuture && <div className="flex w-14 flex-col items-center" aria-hidden="true">
                <span className="rounded-full border border-sky-400 bg-sky-950 px-2 py-0.5 text-[11px] font-semibold text-sky-200">Dziś</span>
                <span className="mt-1 w-px flex-1 bg-sky-400/60" />
              </div>}
              <div className="w-52 sm:w-56">
                <div className="flex items-center">
                  <span className={`h-0.5 flex-1 ${column.future ? "border-t-2 border-dashed border-slate-500" : "bg-slate-500"}`} />
                  <span className={`mx-1 h-3 w-3 rounded-full border-2 ${column.future ? "border-amber-300" : "border-emerald-300 bg-emerald-300"}`} />
                  <span className={`h-0.5 flex-1 ${column.future ? "border-t-2 border-dashed border-slate-500" : "bg-slate-500"}`} />
                </div>
                <p className="mt-1 text-center text-xs font-semibold text-slate-100">{column.label}</p>
                <p className="text-center text-[11px] text-slate-400">{column.note}</p>
                <ul className="mt-2 space-y-2 px-1.5">
                  {column.rows.map((row) => <li key={row.id}>
                    <button type="button" aria-pressed={open === row.id} onClick={() => setOpen(open === row.id ? "" : row.id)}
                      className={`w-full rounded-lg border bg-slate-900/70 p-2 text-left ${open === row.id ? "border-sky-400" : "border-slate-700 hover:border-slate-500"}`}>
                      <span className={`block text-[11px] font-medium ${statuses[row.status].tone}`}>{statuses[row.status].label}</span>
                      <strong className="block text-sm font-medium leading-snug">{row.title}</strong>
                      <span className="block text-[11px] text-slate-400">{row.category} · komunikat {shownDate(row.announced)}</span>
                    </button>
                  </li>)}
                </ul>
              </div>
            </li>)}
          </ol>
        </div>
        <p className="text-[11px] text-slate-400">Lewa strona: co spółka już udostępniła, ułożone według daty komunikatu. Prawa strona, za znacznikiem „Dziś”: zapowiedzi i cele w terminach podanych przez spółkę. Kolumna „Bez terminu” oznacza, że spółka nie podała daty. Przewiń w prawo, aby zobaczyć plany. Kliknij pozycję, aby zobaczyć szczegóły i źródło.</p>
        {detail && <div className="mt-2 space-y-1 rounded-lg border border-sky-400/50 bg-slate-900/60 p-3 text-sm text-slate-200">
          <p className="font-semibold">{detail.title} <span className={`ml-1 text-xs font-normal ${statuses[detail.status].tone}`}>{statuses[detail.status].label}</span></p>
          <p>{detail.detail}</p>
          {detail.watch && <p className="text-xs text-slate-300">Do obserwacji · {detail.watch}</p>}
          <p className="text-xs text-slate-300">{detail.category} · Komunikat z {shownDate(detail.announced)}
            {detail.target && ` · Termin wg spółki ${detail.target.toLocaleLowerCase("pl")}`} · <a className={link} href={detail.url} target="_blank" rel="noreferrer">{detail.source}</a></p>
        </div>}
      </> : <p className="border-t border-slate-700/70 py-2 text-sm text-slate-300">
        {milestones.length ? "Brak pozycji dla wybranych filtrów." : "Brak udokumentowanych pozycji w roadmapie tej spółki."}
      </p>}
    </section>
    {related.length > 0 && <details className="calendar-panel px-3 py-2">
      <summary className="cursor-pointer text-sm font-medium">Komunikaty produktowe z ostatnich 30 dni · {related.length}</summary>
      <ul className="divide-y divide-slate-700/70">
        {related.map((row) => <li key={row.id} className="py-1 text-sm">
          <a className={link} href={row.url} target="_blank" rel="noreferrer">{row.title}</a>
          <span className="ml-2 text-xs text-slate-300">{shownDate(row.published_at!)} · {row.source}</span>
        </li>)}
      </ul>
    </details>}
    <CompanyContext key={ticker} ticker={ticker} quote={quote} records={records} />
    <div className="flex flex-wrap gap-3 text-xs">
      <Link className={link} href={`/kalendarz/?t=${encodeURIComponent(ticker)}`}>Kalendarz spółki</Link>
      <Link className={link} href={`/proces/?t=${encodeURIComponent(ticker)}`}>Przejdź proces dla tej spółki</Link>
      {quote && <Link className={link} href={`/wykres/?t=${encodeURIComponent(ticker)}`}>Wykres spółki</Link>}
    </div>
  </section>;
}
