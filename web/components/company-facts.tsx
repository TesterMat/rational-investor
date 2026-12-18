"use client";
import Link from "next/link";
import { useId, useState } from "react";
import { CalendarDate } from "@/components/calendar-date";
import { chartFileStem, type RawCandle } from "@/lib/chart";
import { factType, recentCompanyFacts, researchQueue, sessionForFacts } from "@/lib/company-facts";
import { pct, tone, useJson, type WorldRow } from "@/lib/data";
import { shownDate, warsawDay, type Publication, type TechCompany } from "@/lib/tech-radar";

const link = "text-sky-300 underline decoration-sky-300/50 underline-offset-2";
const textCell = "overflow-hidden text-ellipsis whitespace-nowrap";

function FactsTable({ records, chart, loading }: {
  records: Publication[]; chart?: { source: string; candles: RawCandle[] }; loading?: boolean;
}) {
  const [expanded, setExpanded] = useState("");
  const id = useId();
  const reactions = sessionForFacts(records, chart?.candles || [], warsawDay());
  const shownSessions = new Set<string>();
  return <table className="calendar-table text-sm">
    <thead><tr>
      <th scope="col" className="w-[3.55rem] sm:w-24">Data</th>
      <th scope="col">Fakt</th>
      <th scope="col" className="hidden w-[28%] sm:table-cell">Typ i źródło</th>
      <th scope="col" className="w-[4.25rem] text-right sm:w-28">Kurs po dacie</th>
    </tr></thead>
    {records.map((row) => {
      const reaction = reactions.get(row.id);
      const window = reaction && `${reaction.from}/${reaction.to}`;
      const repeated = Boolean(window && shownSessions.has(window));
      if (window) shownSessions.add(window);
      const open = expanded === row.id;
      const controls = `${id}-${row.id}`;
      return <tbody key={row.id}>
        <tr className="align-middle hover:bg-slate-700/25">
          <td className="text-xs font-medium sm:text-sm"><CalendarDate value={row.published_at!} withTime /></td>
          <th scope="row" className="min-w-0 text-left font-medium">
            <button type="button" title={row.title} aria-expanded={open} aria-controls={controls}
              className="calendar-row-trigger flex w-full min-w-0 items-center gap-1.5 text-left"
              onClick={() => setExpanded(open ? "" : row.id)}>
              <span aria-hidden="true" className="shrink-0 text-sky-300">{open ? "⌄" : "›"}</span>
              <span className="min-w-0">
                <span className="block truncate">{row.title}</span>
                <span className="block truncate text-[11px] font-normal text-slate-300 sm:hidden">{factType(row)}</span>
              </span>
            </button>
          </th>
          <td className={`hidden text-xs text-slate-300 sm:table-cell ${textCell}`} title={`${factType(row)} · ${row.source}`}>
            <span className={row.original ? "text-slate-200" : "text-amber-200"}>{factType(row)}</span> · {row.source}
          </td>
          <td className="text-right">
            {reaction ? repeated ? <span className="text-[11px] text-slate-300" title={`Ten sam okres notowań · ${shownDate(reaction.to)} · ${pct(reaction.value)}`}>ta sama sesja</span> :
              <span className={`whitespace-nowrap text-xs font-medium tabular-nums sm:text-sm ${tone(reaction.value)}`}
                title={`Zmiana do zamknięcia ${shownDate(reaction.to)}`}>{pct(reaction.value)}</span> :
              <span className="text-slate-400" aria-label="Brak pomiaru">—</span>}
          </td>
        </tr>
        <tr id={controls} hidden={!open} className="calendar-expanded bg-[#0d1728]">
          <td colSpan={4}>
            <div className="space-y-1 text-xs text-slate-300">
              <p className="text-sm font-semibold text-slate-100">{row.title}</p>
              {row.detail && <p className="text-sm">{row.detail}</p>}
              <p>{factType(row)} · {shownDate(row.published_at!)}
                {row.published_at!.length === 10 && " · bez godziny"}
                {!row.original && " · relacja prasowa"} · <a className={link} href={row.url} target="_blank" rel="noreferrer">{row.source}</a>
                {row.references?.map((ref) => <a key={ref.url} className={`ml-2 ${link}`} href={ref.url} target="_blank" rel="noreferrer">{ref.source}</a>)}</p>
              <p>{reaction ? `Zmiana ${pct(reaction.value)} między zamknięciami z ${shownDate(reaction.from)} i ${shownDate(reaction.to)} · ${chart?.source}` :
                loading ? "Ładowanie notowań…" : "Brak porównywalnych zakończonych sesji wokół publikacji."}</p>
            </div>
          </td>
        </tr>
      </tbody>;
    })}
  </table>;
}

function FactsWithChart({ ticker, records }: { ticker: string; records: Publication[] }) {
  const { data, error } = useJson<{ source: string; candles: RawCandle[] }>(`charts/${chartFileStem(ticker)}.json`);
  return <FactsTable records={records} chart={data || undefined} loading={!data && !error} />;
}

export function CompanyContext({ ticker, quote, records, embedded = false }: {
  ticker: string; quote?: WorldRow; records: Publication[]; embedded?: boolean;
}) {
  const [limit, setLimit] = useState(6);
  const recent = recentCompanyFacts(records, ticker, warsawDay());
  const visible = recent.slice(0, limit);
  return <section className={embedded ? "min-w-0" : "calendar-panel min-w-0"} aria-label="Wyniki, wypowiedzi i komunikaty">
    {!embedded && <h3 className="px-3 py-2 font-semibold">Wyniki, wypowiedzi i komunikaty</h3>}
    {visible.length > 0 ? quote ? <FactsWithChart ticker={ticker} records={visible} /> :
      <FactsTable records={visible} /> : <p className="px-3 py-2 text-sm text-slate-300">Brak publikacji z ostatnich 30 dni.</p>}
    <div className="space-y-1 border-t border-slate-700/70 px-3 py-1.5 text-xs text-slate-300">
      {quote && <p>Kurs po dacie to zmiana między zamknięciami na pierwszej zakończonej sesji po dacie publikacji. Jedna sesja może obejmować kilka wydarzeń.</p>}
      <div className="flex flex-wrap gap-x-3">
        {recent.length > visible.length && <button className={link} type="button" onClick={() => setLimit(limit + 6)}>Pokaż więcej faktów</button>}
        <Link href={`/publikacje/?t=${encodeURIComponent(ticker)}`} className={link}>Rejestr publikacji</Link>
      </div>
    </div>
  </section>;
}

export function ResearchQueue({ records, companies, selected, onSelect }: {
  records: Publication[]; companies: Record<string, TechCompany>; selected?: string; onSelect?: (ticker: string) => void;
}) {
  const picks = researchQueue(records, companies, warsawDay());
  return <section className="calendar-panel" aria-label="Spółki do sprawdzenia dziś">
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-3 py-2">
      <h2 className="font-semibold">Spółki do sprawdzenia dziś</h2>
      <span className="text-xs text-slate-300">{picks.filter((pick) => pick.date === warsawDay()).length} z dziś · najpierw dzisiejsze komunikaty i terminy, potem ostatnie 7 dni</span>
    </div>
    {picks.length > 0 ? <table className="calendar-table text-sm">
      <thead><tr><th scope="col" className="w-24 sm:w-40">Spółka</th><th scope="col">Powód</th>
        <th scope="col" className="w-14 text-right sm:w-28">Kiedy</th></tr></thead>
      {picks.map(({ ticker, row, date }) => <tbody key={ticker} className={ticker === selected ? "bg-sky-950/40" : undefined}>
        <tr>
          <th scope="row" className="text-left font-semibold">
            {onSelect ? <button className="calendar-row-trigger w-full break-words text-left text-sky-200"
              type="button" aria-pressed={ticker === selected} aria-label={`Pokaż fakty spółki ${companies[ticker].name}`}
              onClick={() => onSelect(ticker)}>{companies[ticker].name}</button> :
              <Link className="text-sky-200 hover:underline" href={`/proces/?t=${encodeURIComponent(ticker)}`}>{companies[ticker].name}</Link>}
          </th>
          <td>
            <a href={row.url} className="text-slate-100 hover:text-sky-200 hover:underline"
              target="_blank" rel="noreferrer" title={row.source}>{row.title}</a>
            <span className="ml-1.5 hidden text-[11px] text-slate-400 lg:inline">· {row.source}</span>
          </td>
          <td className="text-right text-xs">
            {row.kind === "event" && <span className="mr-1 hidden text-sky-200 sm:inline">Termin</span>}
            <CalendarDate value={date} />
          </td>
        </tr>
      </tbody>)}
    </table> : <p className="px-3 pb-2 text-sm text-slate-300">Brak aktualnych komunikatów lub terminów zebranych dla tej listy.</p>}
  </section>;
}
