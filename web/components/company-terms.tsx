"use client";
import Link from "next/link";
import { shownDate, useTechRadar, warsawDay } from "@/lib/tech-radar";

export function CompanyTerms({ ticker, limit = 5 }: { ticker: string; limit?: number }) {
  const { data, error } = useTechRadar();
  if (!ticker) return null;
  const today = warsawDay();
  const events = (data?.records || []).filter((row) => row.companies.includes(ticker) && row.scheduled_at &&
    warsawDay(row.scheduled_at) >= today && row.status !== "odwołany")
    .sort((a, b) => Date.parse(a.scheduled_at!) - Date.parse(b.scheduled_at!));
  return <section className="space-y-1 text-sm" aria-label="Nadchodzące wydarzenia spółki">
    <h3 className="text-sm font-semibold">Nadchodzące wydarzenia spółki</h3>
    {events.length ? <ul className="divide-y divide-slate-700/70">
      {events.slice(0, limit).map((row) => <li key={row.id} className="py-1">
        <time dateTime={row.scheduled_at!} className="mr-2 text-xs tabular-nums text-slate-300">{shownDate(row.scheduled_at!)}</time>
        <span className="font-medium">{row.title}</span>
        <a className="ml-2 text-xs text-sky-300 underline" href={row.url} target="_blank" rel="noreferrer">{row.source}</a>
        {row.detail && <details className="text-xs text-slate-300">
          <summary className="cursor-pointer">Szczegóły</summary>
          <p>{row.detail}</p>
        </details>}
      </li>)}
    </ul> : <p className="text-xs text-slate-300">{error ? "Kalendarz chwilowo niedostępny." :
      data ? "Brak nadchodzących terminów dla tej spółki w zebranych źródłach." : "Ładowanie terminów…"}</p>}
    <Link className="inline-block text-xs text-sky-300 underline" href={`/kalendarz/?t=${encodeURIComponent(ticker)}`}>Kalendarz spółki</Link>
  </section>;
}
