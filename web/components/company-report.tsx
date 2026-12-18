"use client";
import Link from "next/link";
import { CompanyContext } from "@/components/company-facts";
import { CompanyTerms } from "@/components/company-terms";
import { TechChart } from "@/components/tech-chart";
import profiles from "@/lib/company-profiles.json";
import { useData } from "@/lib/data";
import { addDays, useTechRadar, warsawDay } from "@/lib/tech-radar";

const link = "text-xs text-sky-300 underline decoration-sky-300/50 underline-offset-2";

/** Krótki raport o spółce: czym się zajmuje, kurs, ostatnie fakty, terminy i wykres. Bez ocen i zaleceń. */
export function CompanyReport({ ticker, onClose }: { ticker: string; onClose?: () => void }) {
  const { data: tech } = useTechRadar();
  const { data } = useData();
  const company = tech?.companies?.[ticker];
  if (!company) return null;
  const quote = (data?.world?.rows || []).find((row) => !row.type && row.ticker === ticker);
  const today = warsawDay();
  const profile = (profiles as Record<string, string>)[ticker];
  const change = quote?.change_pct;
  return <section className="calendar-panel space-y-2 px-3 py-3" aria-label={`Raport o spółce ${company.name}`}>
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="text-base font-semibold">{company.name}{!ticker.includes(":") && <span className="ml-1 text-xs font-normal text-slate-400">{ticker}</span>}</h3>
      <div className="flex items-baseline gap-3 text-sm">
        {quote?.price != null && <span className="tabular-nums">{quote.price.toLocaleString("pl-PL", { maximumFractionDigits: 2 })}
          {change != null && <span className={`ml-1 ${change > 0 ? "text-emerald-300" : change < 0 ? "text-rose-300" : "text-slate-300"}`}>
            {change > 0 ? "+" : ""}{change.toLocaleString("pl-PL", { maximumFractionDigits: 1 })}%</span>}</span>}
        {onClose && <button type="button" className={link} onClick={onClose}>Usuń z listy</button>}
      </div>
    </div>
    <p className="text-xs text-slate-400">{[company.sector, company.country].filter(Boolean).join(" · ")}</p>
    <p className="text-sm text-slate-100"><b>Czym się zajmuje:</b> {profile || "Brak opisu w katalogu."}</p>
    {quote ? <TechChart key={ticker} ticker={ticker} name={`${company.name} · kurs z 90 dni`} from={addDays(today, -90)} to={today} />
      : <p className="text-xs text-slate-300">Brak notowań tej spółki w danych aplikacji (spółka prywatna albo brak źródła kursu).</p>}
    <CompanyContext key={ticker} ticker={ticker} quote={quote} records={tech.records} embedded />
    <CompanyTerms ticker={ticker} limit={3} />
    <div className="flex flex-wrap gap-3">
      <Link className={link} href={`/proces/?t=${encodeURIComponent(ticker)}`}>Pełny proces dla spółki</Link>
      <Link className={link} href={`/zastosowania/?t=${encodeURIComponent(ticker)}`}>Kto płaci tej spółce</Link>
      <Link className={link} href={`/roadmapy/?t=${encodeURIComponent(ticker)}`}>Roadmapa</Link>
    </div>
    <p className="text-[11px] text-slate-400">Opis działalności jest ogólnym opisem redakcyjnym. Kurs: Yahoo Finance (dane opóźnione). Raport zbiera informacje i nie jest zaleceniem.</p>
  </section>;
}
