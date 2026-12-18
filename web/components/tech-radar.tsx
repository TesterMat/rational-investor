"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Fragment, Suspense, useState } from "react";
import { CompanyNetwork } from "@/components/company-network";
import { TechNorthAmerica } from "@/components/tech-north-america";
import { TechTrade, tradeCalendar } from "@/components/tech-trade";
import { TechMap, continentOf } from "@/components/tech-map";
import { termIcs, type TechSource } from "@/lib/techradar";
import { TechChart } from "@/components/tech-chart";
import { num, pct, tone, useData, type WorldRow } from "@/lib/data";
import {
  addDays, publicationLabels, shownDate, useTechRadar, warsawDay,
  type FocusKind, type Publication, type PublicationKind, type Relationship, type TechCompany,
} from "@/lib/tech-radar";

type View = "market" | "publications" | "relationships" | "calendar" | "trade" | "northAmerica";
const routes: [View, string, string][] = [
  ["market", "/", "Rynek dziś"], ["publications", "/publikacje/", "Publikacje"],
  ["northAmerica", "/ameryka-polnocna/", "Ameryka Północna"], ["relationships", "/powiazania/", "Powiązania"], ["trade", "/handel/", "Handel i regulacje"], ["calendar", "/kalendarz/", "Kalendarz"],
];
const panel = "rounded-2xl border border-slate-700/70 bg-[#111c2c]";
const control = "min-h-10 rounded-lg border border-slate-600 bg-[#0d1728] px-3 py-2 text-sm text-slate-100";
const link = "text-sky-300 underline decoration-sky-300/50 underline-offset-4 hover:text-sky-100";
const tradeSectors = new Set(["AI i platformy", "Półprzewodniki", "Maszyny do produkcji chipów"]);
const prioritySectors = ["AI i platformy", "Półprzewodniki", "Cyberbezpieczeństwo", "Robotyka", "Oprogramowanie i chmura"];
const sectorColumns = "grid w-full grid-cols-[minmax(0,1fr)_2.75rem_3.5rem_4rem] items-center gap-1.5 px-2.5 sm:grid-cols-[minmax(0,1fr)_3.25rem_4rem_4.5rem] sm:gap-2 sm:px-3";
const validDay = (value: string | null) => value && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) ? value : "";

function PublisherLink({ row }: { row: { url: string; source: string } }) {
  return <a className={link} href={row.url} target="_blank" rel="noreferrer">{row.source}</a>;
}

function PublicationRows({ records, companies, calendar = false }: { records: Publication[]; companies: Record<string, TechCompany>; calendar?: boolean }) {
  return (
    <ul className="divide-y divide-slate-700/70">
      {records.map((item) => {
        const companiesLabel = item.companies.map((id) => companies[id]?.name || id).join(", ");
        const date = calendar ? item.scheduled_at : item.published_at;
        return (
          <li key={item.id} className="space-y-1 px-4 py-4">
            <p className="text-sm text-slate-300">{publicationLabels[item.kind]} · {date ? shownDate(date) : "Data publikacji niepodana"}
              {calendar && item.scheduled_at?.length === 10 && " · Godzina niepodana"}
              {["odwołany", "przesunięty", "skorygowana"].includes(item.status) && <span className="ml-2 font-semibold text-amber-300">{item.status}</span>}
            </p>
            <a href={item.url} className="block font-semibold text-slate-100 hover:text-sky-300" target="_blank" rel="noreferrer">{item.title}</a>
            {calendar && item.scheduled_at && item.status !== "odwołany" && <button type="button" className={`text-xs ${link}`}
              onClick={() => termIcs({ id: item.id, title: item.title, scheduledAt: item.scheduled_at, status: item.status,
                sourceRefs: [{ publisher: item.source, url: item.url }] })}>Dodaj do kalendarza (.ics)</button>}
            {item.detail && <p className="text-sm text-slate-300">{item.detail}</p>}
            <p className="text-sm text-slate-300"><PublisherLink row={item} />{companiesLabel && ` · ${companiesLabel}`}</p>
          </li>
        );
      })}
    </ul>
  );
}

function CompanyDetail({ id, company, companies, quotes, records, relationships }: {
  id: string; company: TechCompany; companies: Record<string, TechCompany>; quotes: Map<string, WorldRow>;
  records: Publication[]; relationships: Relationship[];
}) {
  const [period, setPeriod] = useState(30);
  const [comparison, setComparison] = useState("");
  const today = warsawDay();
  const related = relationships.filter((r) => [r.from, r.to, ...(r.also || [])].includes(id));
  const suggested = [...new Set(related.flatMap((r) => [r.from, r.to, ...(r.also || [])]))]
    .filter((other) => other !== id && quotes.has(other));
  const selected = quotes.get(id);
  const second = quotes.get(comparison);
  const highlights = records.filter((r) => r.companies.includes(id) && r.kind !== "event").slice(0, 3);

  return (
    <div className="space-y-5 border-y border-slate-700 bg-[#0d1728] px-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">{company.name}</h3>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link className={link} href={`/publikacje/?t=${encodeURIComponent(id)}`}>Publikacje</Link>
          <Link className={link} href={`/kalendarz/?t=${encodeURIComponent(id)}`}>Wydarzenia spółki</Link>
          <Link className={link} href={`/powiazania/?t=${encodeURIComponent(id)}`}>Mapa powiązań</Link>
        </div>
      </div>
      {selected && (
        <>
          <div className="flex flex-wrap gap-3">
            <label className="flex items-center gap-2 text-sm">Okres
              <select className={control} value={period} onChange={(e) => setPeriod(Number(e.target.value))}>
                <option value={30}>Miesiąc</option><option value={90}>Kwartał</option><option value={365}>Rok</option>
              </select>
            </label>
            <label className="flex w-full flex-wrap items-center gap-2 text-sm sm:w-auto">Porównaj z
              <select className={`${control} max-w-full`} value={comparison} onChange={(e) => setComparison(e.target.value)}>
                <option value="">Wybierz spółkę</option>
                {suggested.length > 0 && <optgroup label="Udokumentowane powiązania">
                  {suggested.map((other) => <option key={other} value={other}>{companies[other]?.name || other}</option>)}
                </optgroup>}
                <optgroup label="Pozostałe spółki">
                  {[...quotes.values()].filter((row) => row.ticker !== id && !suggested.includes(row.ticker))
                    .sort((a, b) => a.name.localeCompare(b.name)).map((row) => <option key={row.ticker} value={row.ticker}>{row.name}</option>)}
                </optgroup>
              </select>
            </label>
          </div>
          {suggested.length > 0 && <div className="flex flex-wrap gap-2 text-sm">
            {suggested.map((other) => <button key={other} type="button" className={control} aria-pressed={comparison === other}
              onClick={() => setComparison(other)}>Porównaj z {companies[other]?.name || other}</button>)}
          </div>}
          <TechChart key={id} ticker={id} name={company.name} from={addDays(today, -period)} to={today} />
          {second && <TechChart key={second.ticker} ticker={second.ticker} name={second.name} from={addDays(today, -period)} to={today} />}
        </>
      )}
      {!selected && <p className="text-sm text-slate-300">Brak notowań w zestawieniu.</p>}
      <div>
        <h4 className="font-semibold">Udokumentowane relacje</h4>
        {related.length > 0 ? <ul className="mt-2 space-y-3">
          {related.map((r) => <li key={r.id} className="text-sm"><strong>{r.label}</strong><p className="text-slate-300">{r.status} · <PublisherLink row={r} /></p></li>)}
        </ul> : <p className="mt-1 text-sm text-slate-300">Brak relacji w rejestrze dla tej spółki.</p>}
      </div>
      <div>
        <h4 className="font-semibold">Ostatnie publikacje</h4>
        {highlights.length ? <PublicationRows records={highlights} companies={companies} /> : <p className="mt-1 text-sm text-slate-300">Brak materiałów w bieżącym rejestrze.</p>}
      </div>
    </div>
  );
}

const focusTypes: Record<FocusKind, string> = {
  agreement: "Ogłoszona umowa", relationship: "Współpraca", talks: "Rozmowy lub doniesienie",
  statement: "Wypowiedź", report: "Raport", regulation: "Regulacje",
};
const focusFilters: { name: string; kinds: FocusKind[] }[] = [
  { name: "Umowy i współpraca", kinds: ["agreement", "relationship"] },
  { name: "Wypowiedzi", kinds: ["statement"] },
  { name: "Raporty i regulacje", kinds: ["report", "regulation"] },
  { name: "Rozmowy", kinds: ["talks"] },
];

function DailyFocus({ companies, records, sources, checked, relationships }: {
  companies: Record<string, TechCompany>; records: Publication[]; sources: TechSource[]; checked: string; relationships: Relationship[];
}) {
  const [period, setPeriod] = useState(1);
  const [filter, setFilter] = useState("");
  const [expanded, setExpanded] = useState("");
  const cutoff = Date.now() - period * 24 * 3600e3;
  const cutoffDay = warsawDay(new Date(cutoff).toISOString());
  const today = warsawDay();
  const candidates = records.filter((row) => row.focus_kind && row.published_at &&
    (row.published_at.length === 10 ? row.published_at >= cutoffDay && row.published_at <= today :
      Date.parse(row.published_at) >= cutoff && Date.parse(row.published_at) <= Date.now()));
  const selected = focusFilters.find((item) => item.name === filter);
  const visible = selected ? candidates.filter((row) => row.focus_kind && selected.kinds.includes(row.focus_kind)) : candidates;
  const grouped = new Map<string, Publication[]>();
  for (const row of visible) {
    const key = row.companies[0] || row.sectors[0] || "Rynek technologii";
    const group = grouped.get(key) || [];
    group.push(row);
    grouped.set(key, group);
  }
  const scheduledToday = [...records, ...tradeCalendar].filter((row) =>
    row.scheduled_at && warsawDay(row.scheduled_at) === today && row.status !== "odwołany");
  const connected = new Set(relationships.flatMap((row) => [row.from, row.to, ...(row.also || [])]));
  const sourcesOk = sources.filter((source) => source.okAt === checked && !source.error).length;
  return <section className={`${panel} space-y-3 p-3 sm:p-4`} aria-labelledby="daily-focus">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 id="daily-focus" className="text-xl font-semibold">Do sprawdzenia dziś</h2>
        <p className="mt-1 text-xs text-slate-300">Odczyt {shownDate(checked)} · źródła z udanym odczytem {sourcesOk}/{sources.length}</p>
      </div>
      <label className="flex items-center gap-2 text-sm">Okres
        <select className={control} value={period} onChange={(e) => { setPeriod(Number(e.target.value)); setExpanded(""); }}>
          <option value={1}>Ostatnie 24 godziny</option><option value={7}>Ostatnie 7 dni</option><option value={30}>Ostatnie 30 dni</option>
        </select>
      </label>
    </div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Filtry wydarzeń">
      {focusFilters.map(({ name, kinds }) => <button key={name} type="button" aria-pressed={filter === name}
        onClick={() => { setFilter(filter === name ? "" : name); setExpanded(""); }}
        className="flex min-h-11 items-center gap-2 rounded-lg border border-slate-700 px-2 py-1 text-left text-xs hover:border-sky-400 aria-pressed:border-sky-400 aria-pressed:bg-sky-950 sm:px-3 sm:text-sm">
        <strong className="text-base tabular-nums text-sky-200">{candidates.filter((row) => row.focus_kind && kinds.includes(row.focus_kind)).length}</strong>
        <span>{name}</span>
      </button>)}
    </div>
    {scheduledToday.length > 0 && <details className="rounded-lg border border-slate-700 px-3 py-2 text-sm">
      <summary className="cursor-pointer font-semibold text-sky-200">Dziś w kalendarzu · {scheduledToday.length}</summary>
      <CalendarAgenda entries={scheduledToday} connected={connected} companies={companies} today={today} />
    </details>}
    {visible.length > 0 ? <table className="w-full table-fixed text-left text-sm">
      <thead className="text-xs text-slate-300"><tr>
        <th scope="col" className="w-[30%] px-2 py-1.5 sm:w-1/4">Spółka / branża</th>
        <th scope="col" className="px-2 py-1.5">Co się wydarzyło</th>
        <th scope="col" className="hidden w-44 px-2 py-1.5 text-right sm:table-cell">Publikacja</th>
      </tr></thead>
      <tbody className="divide-y divide-slate-700/70 border-t border-slate-700/70">
        {[...grouped].map(([key, rows]) => {
          const first = rows[0];
          const company = companies[key]?.name || key;
          return <Fragment key={key}>
            <tr className="hover:bg-slate-700/25">
              <th scope="row" className="px-2 py-2 align-middle font-semibold">
                <button type="button" className="flex w-full min-w-0 items-center gap-1.5 text-left text-sky-200"
                  aria-expanded={expanded === key} aria-controls={`focus-${first.id}`}
                  onClick={() => setExpanded(expanded === key ? "" : key)} title={company}>
                  <span className="shrink-0" aria-hidden="true">{expanded === key ? "⌄" : "›"}</span>
                  <span className="truncate">{company}</span>
                  {rows.length > 1 && <span className="shrink-0 text-xs tabular-nums text-slate-300">{rows.length}</span>}
                </button>
              </th>
              <td className="truncate px-2 py-2">
                <button type="button" className="block w-full truncate text-left hover:text-sky-200" aria-expanded={expanded === key}
                  aria-controls={`focus-${first.id}`} onClick={() => setExpanded(expanded === key ? "" : key)} title={first.title}>
                  {first.title}
                </button>
              </td>
              <td className="hidden truncate px-2 py-2 text-right text-xs text-slate-300 sm:table-cell">
                <time dateTime={first.published_at || undefined}>{shownDate(first.published_at || today)}</time>
              </td>
            </tr>
            <tr id={`focus-${first.id}`} hidden={expanded !== key}>
              <td colSpan={3} className="bg-[#0d1728] px-3 py-2">
                <ul className="divide-y divide-slate-700/60">
                  {rows.map((row) => <li key={row.id} className="space-y-1 py-2">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <strong>{row.title}</strong>
                      <span className="text-xs text-sky-200">{row.focus_kind && focusTypes[row.focus_kind]}</span>
                    </div>
                    {row.detail && <p className="text-slate-200">{row.detail}</p>}
                    <p className="flex flex-wrap gap-x-2 text-xs text-slate-300">
                      {row.published_at && <time dateTime={row.published_at}>
                        {shownDate(row.published_at)}{row.published_at.length === 10 && " · bez godziny"}
                      </time>}
                      <PublisherLink row={row} />
                      {row.references?.map((ref) => <PublisherLink key={ref.url} row={ref} />)}
                    </p>
                    {row.companies.length > 0 && <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                      {row.companies.map((id) => <Link className={link} key={id} href={`/powiazania/?t=${encodeURIComponent(id)}`}>Powiązania · {companies[id]?.name || id}</Link>)}
                    </div>}
                  </li>)}
                </ul>
              </td>
            </tr>
          </Fragment>;
        })}
      </tbody>
    </table> : <p className="border-t border-slate-700 pt-2 text-sm text-slate-300">Brak pasujących wpisów w zebranych źródłach w tym okresie.</p>}
    <Link href="/publikacje/" className={`inline-block text-xs ${link}`}>Wszystkie publikacje</Link>
  </section>;
}

function Market({ companies, prices, records, relationships, day }: {
  companies: Record<string, TechCompany>; prices: WorldRow[]; records: Publication[]; relationships: Relationship[]; day: string;
}) {
  const [sort, setSort] = useState("name");
  const [continent, setContinent] = useState("");
  const [country, setCountry] = useState("");
  const [focus, setFocus] = useState("");
  const quotes = new Map(prices.map((row) => [row.ticker, row]));
  const countries = [...new Set(Object.values(companies).flatMap((c) => c.country ? [c.country] : []))].sort((a, b) => a.localeCompare(b, "pl"));
  const inLocation = (c: { country?: string; region?: string }) =>
    (!continent || continentOf(c.country || "", c.region || "") === continent) && (!country || c.country === country);
  const groups = [...new Set(Object.values(companies).filter(inLocation).map((c) => c.sector))]
    .sort((a, b) => (prioritySectors.includes(a) ? prioritySectors.indexOf(a) : 99) -
      (prioritySectors.includes(b) ? prioritySectors.indexOf(b) : 99) || a.localeCompare(b, "pl"));
  const today = records.filter((item) => item.published_at && warsawDay(item.published_at) === day && item.kind !== "event" &&
    ((!continent && !country) || item.companies.some((id) => companies[id] && inLocation(companies[id]))));
  const values = prices.filter((row) => row.change_pct != null && inLocation(row));
  const biggest = values.filter((row) => (row.change_pct ?? 0) > 0).sort((a, b) => (b.change_pct ?? 0) - (a.change_pct ?? 0)).slice(0, 3);
  const selectCompany = (id: string) => {
    const row = document.getElementById(`tech-company-${id}`);
    const group = row?.closest("details");
    if (group) group.open = true;
    setFocus(id);
    row?.querySelector("button")?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "nearest", behavior: "instant" });
  };
  const weakest = values.filter((row) => (row.change_pct ?? 0) < 0).sort((a, b) => (a.change_pct ?? 0) - (b.change_pct ?? 0)).slice(0, 3);

  return (
    <div className="space-y-5">
      <Link className={`inline-block ${link}`} href="/ameryka-polnocna/">Przegląd Ameryki Północnej · USA, Kanada, Meksyk</Link>
      <TechMap prices={prices} countries={countries} continent={continent} country={country} select={(area, place) => {
        setContinent(area);
        setCountry(place);
        setFocus("");
      }} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <section aria-label="Branże" className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-semibold">Branże</h2>
          <div className="flex flex-wrap gap-2">
            <select className={control} aria-label="Kolejność spółek" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="name">Nazwa</option><option value="up">Największe wzrosty</option><option value="down">Największe spadki</option>
            </select>
          </div>
        </div>
        {groups.length > 0 ? <div className={panel}>
          <div className={`${sectorColumns} py-2 text-right text-[11px] font-medium text-slate-300`} aria-hidden="true">
            <span className="text-left">Branża</span><span>Spółki</span><span>Publ. dziś</span><span>Śr. d/d</span>
          </div>
          {groups.map((sector) => {
            const members = Object.entries(companies).filter(([id, c]) => c.sector === sector && inLocation(c))
              .sort(([a, ca], [b, cb]) => {
                const x = quotes.get(a)?.change_pct;
                const y = quotes.get(b)?.change_pct;
                if (sort === "name" || (x == null && y == null)) return ca.name.localeCompare(cb.name, "pl");
                if (x == null) return 1;
                if (y == null) return -1;
                return sort === "up" ? y - x : x - y;
              });
            const ids = new Set(members.map(([id]) => id));
            const materials = today.filter((r) => r.sectors.includes(sector) || r.companies.some((id) => ids.has(id)));
            const changes = members.flatMap(([id]) => {
              const value = quotes.get(id)?.change_pct;
              return value == null ? [] : [value];
            });
            const average = changes.length ? changes.reduce((sum, change) => sum + change, 0) / changes.length : null;
            return (
              <details key={sector} className="group border-t border-slate-700/70">
                <summary className={`${sectorColumns} min-h-11 cursor-pointer list-none rounded-lg py-1.5 text-right text-xs tabular-nums hover:bg-slate-700/25 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-sky-300 marker:hidden [&::-webkit-details-marker]:hidden`}>
                  <strong className="flex min-w-0 items-center gap-1.5 text-left text-sm">
                    <span aria-hidden="true" className="shrink-0 text-sky-300 group-open:rotate-90">›</span>
                    <span className="truncate" title={sector}>{sector}</span>
                  </strong>
                  <span className="text-slate-300"><span className="sr-only">Liczba spółek </span>{members.length}</span>
                  <span className={materials.length ? "font-semibold text-sky-300" : "text-slate-400"}>
                    <span className="sr-only">Publikacje dziś </span>{materials.length}
                  </span>
                  <span className={`whitespace-nowrap font-semibold ${tone(average)}`}>
                    <span className="sr-only">Średnia zmiana dzienna </span>{average == null ? "—" : pct(average)}
                  </span>
                </summary>
                <div className="border-t border-slate-700">
                  {tradeSectors.has(sector) && <div className="border-b border-slate-700/60 px-4 py-3 text-sm">
                    <Link className={link} href="/handel/">Handel międzynarodowy i regulacje dla AI i chipów</Link>
                  </div>}
                  <table className="w-full table-fixed text-left text-sm">
                    <thead className="text-xs text-slate-300"><tr>
                      <th scope="col" className="w-1/2 px-3 py-1.5">Spółka</th>
                      <th scope="col" className="w-[28%] px-2 py-1.5 text-right">Kurs</th>
                      <th scope="col" className="px-3 py-1.5 text-right">Zmiana d/d</th>
                    </tr></thead>
                    <tbody className="divide-y divide-slate-700/60 border-t border-slate-700/60">
                      {members.map(([id, company]) => {
                        const quote = quotes.get(id);
                        return <Fragment key={id}>
                          <tr id={`tech-company-${id}`} className="hover:bg-slate-700/25">
                            <th scope="row" className="px-3 py-2 font-medium">
                              <button type="button" aria-expanded={focus === id} onClick={() => setFocus(focus === id ? "" : id)}
                                title={company.name} className="block w-full truncate text-left text-sky-200">
                                <span aria-hidden="true" className="mr-1">{focus === id ? "⌄" : "›"}</span>{company.name}
                              </button>
                            </th>
                            <td className="truncate whitespace-nowrap px-2 py-2 text-right tabular-nums">
                              {quote ? `${num(quote.price)} ${quote.currency}` : "—"}
                            </td>
                            <td className={`px-3 py-2 text-right tabular-nums ${tone(quote?.change_pct)}`}>{pct(quote?.change_pct)}</td>
                          </tr>
                          {focus === id && <tr><td colSpan={3}>
                            <CompanyDetail key={id} id={id} company={company} companies={companies} quotes={quotes}
                              records={records} relationships={relationships} />
                          </td></tr>}
                        </Fragment>;
                      })}
                    </tbody>
                  </table>
                  {materials.length > 0 && <div className="border-t border-slate-700 px-1 pb-1">
                    <h3 className="px-3 pt-3 font-semibold">Dziś w branży</h3>
                    <PublicationRows records={materials.slice(0, 4)} companies={companies} />
                  </div>}
                </div>
              </details>
            );
          })}
        </div> : <p className="text-sm text-slate-300">Brak spółek w katalogu dla tego wyboru.</p>}
        {prices.length > 0 && <p className="text-xs text-slate-300">Średnia obejmuje spółki z dostępną zmianą d/d. Rynki mają różne godziny sesji.</p>}
      </section>
      <aside className="min-w-0 space-y-4">
        <section className={panel} aria-labelledby="tech-today-pubs">
          <h2 id="tech-today-pubs" className="px-4 pt-4 text-lg font-semibold">Co opublikowano dziś</h2>
          {today.length ? <PublicationRows records={today.slice(0, 5)} companies={companies} /> :
            <p className="px-4 py-3 text-sm text-slate-300">Brak dzisiejszych publikacji w zebranych źródłach.</p>}
          <Link className={`block px-4 pb-4 ${link}`} href="/publikacje/">Otwórz rejestr publikacji</Link>
        </section>
        {values.length > 0 && <section className={`${panel} space-y-4 p-4`} aria-labelledby="tech-market-moves">
          <h2 id="tech-market-moves" className="text-lg font-semibold">Zestawienie zmian d/d</h2>
          {([["Największe wzrosty", biggest], ["Największe spadki", weakest]] as const).map(([label, rows]) => (
            <div key={label}>
              <h3 className="mb-1 text-sm font-medium text-slate-300">{label}</h3>
              <ul>{rows.map((row) => <li key={row.ticker} className="flex justify-between gap-3 py-1 text-sm">
                <button type="button" className="text-left text-sky-200 hover:underline" onClick={() => selectCompany(row.ticker)}>{row.name}</button><span className={`shrink-0 tabular-nums ${tone(row.change_pct)}`}>{pct(row.change_pct)}</span>
              </li>)}</ul>
            </div>
          ))}
        </section>}
      </aside>
      </div>
    </div>
  );
}

function RelationshipMap({ rows, companies, records, ticker }: {
  rows: Relationship[]; companies: Record<string, TechCompany>; records: Publication[]; ticker: string;
}) {
  const [focus, setFocus] = useState(ticker);
  const [sector, setSector] = useState("");
  const [recentOnly, setRecentOnly] = useState(false);
  const today = warsawDay();
  const start = addDays(today, -29);
  const inPeriod = (day: string) => day.length === 10 && day >= start && day <= today;
  const sectors = [...new Set(Object.values(companies).map((company) => company.sector))].filter(Boolean).sort((a, b) => a.localeCompare(b, "pl"));
  const companyOptions = Object.keys(companies).filter((id) => !sector || companies[id].sector === sector)
    .sort((a, b) => companies[a].name.localeCompare(companies[b].name, "pl"));
  const shown = rows.filter((row) => {
    const ids = [row.from, row.to, ...(row.also || [])];
    return (!sector || row.topics?.includes(sector) || ids.some((id) => companies[id]?.sector === sector)) &&
      (!focus || ids.includes(focus)) && (!recentOnly || inPeriod(row.date));
  }).sort((a, b) => b.date.localeCompare(a.date));
  const sourcesShown = new Set(shown.map((row) => row.url));
  const news = records.filter((row) => row.published_at && inPeriod(warsawDay(row.published_at)) && !sourcesShown.has(row.url) &&
    (row.focus_kind === "agreement" || row.focus_kind === "relationship") &&
    (!focus || row.companies.includes(focus)) &&
    (!sector || row.sectors.includes(sector) || row.companies.some((id) => companies[id]?.sector === sector)));
  const name = (id: string) => companies[id]?.name || id;
  const graphFocus = focus || [shown[0]?.from, shown[0]?.to].find((id) => id && (!sector || companies[id]?.sector === sector)) || shown[0]?.from || "";
  const selectCompany = (id: string) => {
    setFocus(id);
    if (sector && companies[id]?.sector !== sector) setSector("");
  };

  return <section className="space-y-4" aria-label="Mapa relacji spółek">
    <div className="flex flex-wrap gap-3">
      <label className="flex min-w-0 items-center gap-2 text-sm">Branża
        <select className={`${control} min-w-0`} value={sector} onChange={(e) => {
          const next = e.target.value;
          setSector(next);
          if (next && companies[focus]?.sector !== next) setFocus("");
        }}>
          <option value="">Wszystkie branże</option>
          {sectors.map((item) => <option key={item}>{item}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm">Spółka
        <select className={`${control} min-w-0`} value={focus} onChange={(e) => setFocus(e.target.value)}>
          <option value="">Wszystkie spółki</option>
          {focus && !companyOptions.includes(focus) && <option value={focus}>{name(focus)}</option>}
          {companyOptions.map((id) => <option value={id} key={id}>{name(id)}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm">Okres
        <select className={control} value={recentOnly ? "30" : "all"} onChange={(e) => setRecentOnly(e.target.value === "30")}>
          <option value="all">Wszystkie daty</option><option value="30">Ostatnie 30 dni</option>
        </select>
      </label>
    </div>
    <CompanyNetwork focus={graphFocus} rows={shown} companies={companies} onFocus={selectCompany} />
    {shown.length > 0 ? <div className={`${panel} divide-y divide-slate-700/70`} aria-label="Udokumentowane powiązania">
      {shown.map((row) => <details key={row.id} className="px-3 py-2">
        <summary className="cursor-pointer rounded-sm text-sm font-medium hover:text-sky-200">
          {row.label} <span className="ml-1 text-xs text-slate-300">· {row.status}</span>
        </summary>
        <div className="space-y-1 py-2 text-sm">
          <p>{row.detail}</p>
          <p className="text-xs text-slate-300">{row.type} · {row.date.length === 7 ? row.date : shownDate(row.date)} · <PublisherLink row={row} /></p>
          <div className="flex flex-wrap gap-3 text-xs">
            {[row.from, row.to, ...(row.also || [])].map((id) => <button key={id} type="button" className={link} onClick={() => selectCompany(id)}>{name(id)}</button>)}
          </div>
        </div>
      </details>)}
    </div> : <p className="text-sm text-slate-300">Brak udokumentowanych relacji dla tego wyboru.</p>}
    <section className={`${panel} p-3`} aria-label="Nowe publikacje o współpracy">
      <h2 className="mb-1 font-semibold">Umowy i współpraca w publikacjach · ostatnie 30 dni</h2>
      {news.length > 0 ? <CalendarAgenda entries={news.slice(0, 20)} connected={new Set()} companies={companies} today={today} /> :
        <p className="py-2 text-sm text-slate-300">Brak pasujących publikacji w zebranych źródłach.</p>}
    </section>
  </section>;
}

const hours = new Intl.DateTimeFormat("pl-PL", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" });

const dateCell = new Intl.DateTimeFormat("pl-PL", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
const dateCellWithYear = new Intl.DateTimeFormat("pl-PL", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "UTC" });
const agendaDate = (row: Publication) => row.scheduled_at || row.published_at;

function CalendarAgenda({ entries, connected, companies, today }: {
  entries: Publication[]; connected: Set<string>; companies: Record<string, TechCompany>; today: string;
}) {
  const [expanded, setExpanded] = useState("");
  const groups = new Map<string, Publication[]>();
  for (const row of entries) {
    const value = agendaDate(row);
    if (!value) continue;
    const day = warsawDay(value);
    const group = groups.get(day) || [];
    group.push(row);
    groups.set(day, group);
  }
  return <div>
    {[...groups].map(([day, rows]) => <section key={day} aria-label={shownDate(day)}
      className="grid gap-x-3 border-b border-slate-700/80 last:border-0 sm:grid-cols-[4.5rem_minmax(0,1fr)]">
      <h3 title={shownDate(day)} className="pt-1.5 text-sm font-semibold tabular-nums text-sky-200">
        <time dateTime={day} aria-label={shownDate(day)}>{(day.slice(0, 4) === today.slice(0, 4) ? dateCell : dateCellWithYear).format(new Date(day + "T12:00:00Z"))}</time>
      </h3>
      <ul className="min-w-0 divide-y divide-slate-700/60">
        {rows.map((row) => {
          const value = agendaDate(row);
          const linked = row.companies.filter((id) => connected.has(id));
          const status = ["ogłoszony", "opublikowana"].includes(row.status) ? "" : row.status;
          const showDetails = Boolean(row.detail || row.references?.length);
          return <li key={row.id} className="min-w-0 py-1.5">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm lg:flex-nowrap">
              {value && value.length > 10 && <time dateTime={value} className="shrink-0 text-xs tabular-nums text-slate-300">{hours.format(new Date(value))}</time>}
              {showDetails ? <button type="button" aria-expanded={expanded === row.id}
                onClick={() => setExpanded(expanded === row.id ? "" : row.id)}
                className="flex min-w-0 items-baseline gap-1 text-left font-medium text-slate-100 hover:text-sky-300" title={row.title}>
                <span className="min-w-0 lg:truncate">{row.title}</span><span aria-hidden="true" className="shrink-0 text-xs text-slate-400">{expanded === row.id ? "▴" : "▾"}</span>
              </button> :
                <a className="min-w-0 font-medium text-slate-100 hover:text-sky-300 lg:truncate" title={row.title}
                  href={row.url} target="_blank" rel="noreferrer">{row.title}</a>}
              {status && <span className="shrink-0 text-xs text-amber-200">{status}</span>}
              <span className="shrink-0 text-xs"><PublisherLink row={row} /></span>
              {linked.map((id) => <Link key={id} href={`/powiazania/?t=${encodeURIComponent(id)}`} className={`shrink-0 text-xs ${link}`}
                aria-label={`Powiązania: ${companies[id]?.name || id}`}>Mapa {companies[id]?.name || id}</Link>)}
              {row.scheduled_at && day >= today && row.status !== "odwołany" && row.status !== "data z kalendarza sesji" &&
                <button type="button" className={`shrink-0 text-xs ${link}`} aria-label={`Dodaj do kalendarza: ${row.title}`}
                  onClick={() => termIcs({ id: row.id, title: row.title, scheduledAt: row.scheduled_at, status: row.status,
                    sourceRefs: [{ publisher: row.source, url: row.url }] })}>.ics</button>}
            </div>
            {expanded === row.id && <div className="space-y-1 py-1.5 text-sm text-slate-300">
              {row.detail && <p>{row.detail}</p>}
              {row.references?.length ? <div className="flex flex-wrap gap-3 text-xs">
                {row.references.map((reference) => <PublisherLink row={reference} key={reference.url} />)}
              </div> : null}
            </div>}
          </li>;
        })}
      </ul>
    </section>)}
  </div>;
}

function Calendar({ records, companies, today, ticker, relationships }: {
  records: Publication[]; companies: Record<string, TechCompany>; today: string; ticker: string; relationships: Relationship[];
}) {
  const [company, setCompany] = useState(ticker);
  const [mode, setMode] = useState<"timeline" | "dates">("timeline");
  const [span, setSpan] = useState(7);
  const [start, setStart] = useState(today);
  const [picked, setPicked] = useState("");
  const end = addDays(start, span - 1);
  const connected = new Set(relationships.flatMap((r) => [r.from, r.to, ...(r.also || [])]));
  const byCompany = records.filter((r) => !company || r.companies.includes(company));
  const terms = byCompany.filter((r) => r.scheduled_at)
    .sort((a, b) => (a.scheduled_at || "").localeCompare(b.scheduled_at || ""));
  const upcoming = terms.filter((r) => warsawDay(r.scheduled_at || today) >= today);
  const recent = byCompany.filter((r) => {
    const date = agendaDate(r);
    return date && warsawDay(date) >= addDays(today, -30) &&
      (r.scheduled_at ? warsawDay(date) < today : warsawDay(date) <= today);
  }).sort((a, b) => Date.parse(agendaDate(b) || "") - Date.parse(agendaDate(a) || ""));

  const active = terms.filter((r) => warsawDay(r.scheduled_at || today) >= start && warsawDay(r.scheduled_at || today) <= end);
  const weekdays = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const days = [...new Set(active.map((r) => warsawDay(r.scheduled_at || today)))].filter((day) => !picked || day === picked);

  function step(next: string, range = span) {
    setStart(next);
    setSpan(range);
    setPicked("");
  }

  return (
    <section className={`${panel} space-y-4 p-4`} aria-label="Wydarzenia technologiczne">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="flex flex-wrap items-center gap-2 text-sm">Spółka
          <select className={control} value={company} onChange={(e) => { setCompany(e.target.value); setPicked(""); }}>
            <option value="">Wszystkie spółki</option>
            {Object.entries(companies).sort(([, a], [, b]) => a.name.localeCompare(b.name, "pl"))
              .map(([id, c]) => <option key={id} value={id}>{c.name}</option>)}
          </select>
        </label>
        <div className="flex gap-2" aria-label="Widok">
          <button type="button" className={`${control} aria-pressed:border-sky-400`} aria-pressed={mode === "timeline"}
            onClick={() => setMode("timeline")}>Lista wydarzeń</button>
          <button type="button" className={`${control} aria-pressed:border-sky-400`} aria-pressed={mode === "dates"}
            onClick={() => setMode("dates")}>Widok dat</button>
        </div>
      </div>
      {mode === "timeline" ? <>
        <div>
          <h2 className="border-b border-slate-700 pb-2 text-lg font-semibold">Najbliższe ogłoszone terminy</h2>
          {upcoming.length ? <CalendarAgenda entries={upcoming} connected={connected} companies={companies} today={today} /> :
            <p className="py-3 text-sm text-slate-300">Brak nadchodzących terminów w zebranych źródłach.</p>}
        </div>
        <div>
          <h2 className="border-b border-slate-700 pb-2 text-lg font-semibold">Ostatnie wydarzenia i publikacje</h2>
          {recent.length ? <CalendarAgenda entries={recent.slice(0, 20)} connected={connected} companies={companies} today={today} /> :
            <p className="py-3 text-sm text-slate-300">Brak wydarzeń i publikacji z ostatnich 30 dni w zebranych źródłach.</p>}
          <Link className={link} href={company ? `/publikacje/?t=${encodeURIComponent(company)}` : "/publikacje/"}>Przejdź do rejestru publikacji</Link>
        </div>
      </> : <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" className={control} onClick={() => step(addDays(start, -span))}>Wstecz</button>
            <button type="button" className={control} onClick={() => step(today)}>Dziś</button>
            <button type="button" className={control} onClick={() => step(addDays(start, span))}>Dalej</button>
          </div>
          <div className="flex gap-2">
            <button type="button" className={`${control} aria-pressed:border-sky-400`} aria-pressed={span === 7} onClick={() => step(start, 7)}>7 dni</button>
            <button type="button" className={`${control} aria-pressed:border-sky-400`} aria-pressed={span === 30} onClick={() => step(start, 30)}>30 dni</button>
          </div>
        </div>
        <h2 className="text-lg font-semibold">{shownDate(start)} – {shownDate(end)}</h2>
        {span === 7 && <div className="grid grid-cols-7 gap-1">
          {weekdays.map((day) => {
            const count = active.filter((r) => warsawDay(r.scheduled_at || today) === day).length;
            const weekday = new Intl.DateTimeFormat("pl-PL", { weekday: "short", timeZone: "UTC" })
              .format(new Date(day + "T12:00:00Z"));
            return <button key={day} type="button" aria-label={`${shownDate(day)}, ${count} wydarzeń`} aria-pressed={picked === day}
              onClick={() => setPicked(picked === day ? "" : day)}
              className="min-w-0 rounded-lg border border-slate-700 px-0.5 py-2 text-center text-xs aria-pressed:border-sky-300 aria-pressed:bg-sky-950">
              <span className="block text-slate-300">{weekday}</span><strong className="block text-base">{Number(day.slice(-2))}</strong>
              <span className={count ? "text-sky-300" : "text-slate-400"}>{count || "—"}</span>
            </button>;
          })}
        </div>}
        {days.length === 0 && <p className="text-sm text-slate-300">Brak ogłoszonych terminów w zebranych źródłach dla tego wyboru.</p>}
        <CalendarAgenda entries={active.filter((r) => !picked || warsawDay(r.scheduled_at || today) === picked)}
          connected={connected} companies={companies} today={today} />
      </>}
      <p className="text-xs text-slate-300">Godziny w czasie polskim. Szczegóły otworzysz klikając tytuł.</p>
    </section>
  );
}

const titles = { market: "Technologie dziś", publications: "Publikacje technologiczne", relationships: "Kto z kim współpracuje", calendar: "Kalendarz technologii", trade: "Handel i regulacje AI i chipów", northAmerica: "Technologie w Ameryce Północnej" };

function Inner({ initial }: { initial: View }) {
  const params = useSearchParams();
  const ticker = params.get("t") || "";
  const from = validDay(params.get("od"));
  const to = validDay(params.get("do"));
  const today = warsawDay();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<PublicationKind | "">("");
  const [range, setRange] = useState(from || to ? "custom" : "7");
  const [sector, setSector] = useState("");
  const { data: tech, error: techError } = useTechRadar();
  const { data } = useData();
  const prices = (data?.world?.rows || []).filter((row) => !row.type);
  const companies = tech?.companies ?? Object.fromEntries(prices.map((row) => [row.ticker, { name: row.name, sector: row.sector,
    country: row.country, region: row.region, observed: false }]));
  const publications = (tech?.records || []).slice().sort((a, b) => {
    const time = (item: Publication) => item.published_at ? Date.parse(item.published_at) : -Infinity;
    return time(b) === time(a) ? a.title.localeCompare(b.title) : time(b) - time(a);
  });
  const relationships = tech?.relationships || [];
  const filtered = publications.filter((r) => {
    const date = r.published_at ? warsawDay(r.published_at) : "";
    const text = [r.title, r.source, ...r.sectors, ...r.companies.flatMap((id) => [id, companies[id]?.name])]
      .filter(Boolean).join(" ").toLocaleLowerCase("pl");
    return (r.kind !== "event" || r.published_at != null) && (!ticker || r.companies.includes(ticker)) &&
      (!kind || r.kind === kind) && (!sector || r.sectors.includes(sector) || r.companies.some((id) => companies[id]?.sector === sector)) &&
      (!query || text.includes(query.trim().toLocaleLowerCase("pl"))) &&
      (range === "all" || (date && (range === "custom" ? (!from || date >= from) && (!to || date <= to) :
        date >= addDays(today, 1 - Number(range)) && date <= today)));
  });

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-3 pb-28 pt-5 text-slate-100 sm:px-6 lg:pt-8">
      <header className="space-y-4 border-b border-slate-700 pb-4">
        <p className="text-sm text-slate-300">{shownDate(today)}</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{titles[initial]}</h1>
        <nav className="flex flex-wrap gap-2" aria-label="Rynek technologii">
          {routes.map(([id, href, label]) => <Link key={id} href={href} aria-current={id === initial ? "page" : undefined}
            className="rounded-full border border-slate-600 px-4 py-2 text-sm text-slate-200 hover:border-sky-300 aria-[current=page]:border-sky-400 aria-[current=page]:bg-sky-950 aria-[current=page]:text-sky-100">
            {label}
          </Link>)}
        </nav>
      </header>
      {initial !== "trade" && (!tech || techError) && <p role="status" className="text-sm text-slate-300">
        {techError ? "Rejestr publikacji jest chwilowo niedostępny." : "Ładowanie rejestru publikacji…"}
      </p>}
      {initial === "market" && <>
        {data?.world?.updated && <p className="text-sm text-slate-300">Notowania opóźnione · {shownDate(data.world.updated)} · {data.world.source}</p>}
        {tech && <DailyFocus companies={companies} records={publications} sources={tech.sources} checked={tech.generated_at} relationships={relationships} />}
        <Market companies={companies} prices={prices} records={publications} relationships={relationships} day={today} />
      </>}
      {initial === "publications" && <>
        {ticker && <p className="text-sm">Spółka: {companies[ticker]?.name || ticker} · <Link className={link} href="/publikacje/">Pokaż wszystkie</Link></p>}
        <div className="flex flex-wrap gap-2">
          <input className={`${control} min-w-0 flex-1 basis-44`} type="search" aria-label="Szukaj publikacji" placeholder="Spółka, temat lub wydawca"
            value={query} onChange={(e) => setQuery(e.target.value)} />
          <select className={control} aria-label="Typ publikacji" value={kind} onChange={(e) => setKind(e.target.value as PublicationKind | "")}>
            <option value="">Wszystkie typy</option>
            {Object.entries(publicationLabels).filter(([id]) => id !== "event").map(([id, label]) => <option value={id} key={id}>{label}</option>)}
          </select>
          <select className={`${control} max-w-full`} aria-label="Branża" value={sector} onChange={(e) => setSector(e.target.value)}>
            <option value="">Wszystkie branże</option>
            {[...new Set(Object.values(companies).map((c) => c.sector))].sort().map((name) => <option key={name}>{name}</option>)}
          </select>
          <select className={control} aria-label="Okres publikacji" value={range} onChange={(e) => setRange(e.target.value)}>
            {(from || to) && <option value="custom">{from || "Początek"} – {to || "Dziś"}</option>}
            <option value="1">Dziś</option><option value="7">Ostatnie 7 dni</option><option value="30">Ostatnie 30 dni</option><option value="all">Cały rejestr</option>
          </select>
        </div>
        {filtered.length > 0 ? <section className={panel} aria-label="Wyniki"><PublicationRows records={filtered} companies={companies} /></section>
          : tech && <p className="text-sm text-slate-300">Brak publikacji dla wybranych filtrów.</p>}
        {from && tech && from < tech.retained_since && <p className="text-sm text-slate-300">Wybrany okres zaczyna się przed zakresem rejestru ({shownDate(tech.retained_since)}).</p>}
      </>}
      {initial === "relationships" && <>
        <Link className={link} href="/handel/">Mapa handlu i regulacji między państwami</Link>
        {tech && <RelationshipMap rows={relationships} companies={companies} records={publications} ticker={ticker} />}
      </>}
      {initial === "trade" && <TechTrade initialPlace={params.get("kraj") || ""} latest={publications.filter((row) => row.source === "BIS · Federal Register")} />}
      {initial === "northAmerica" && <TechNorthAmerica companies={companies} prices={prices} records={publications} />}
      {initial === "calendar" && <Calendar records={[...publications, ...tradeCalendar]} companies={companies} today={today} ticker={ticker} relationships={relationships} />}
      {initial !== "trade" && tech && <details className={`${panel} px-4 py-3 text-sm`}>
        <summary className="cursor-pointer">Stan źródeł · sprawdzano {shownDate(tech.generated_at)}</summary>
        <ul className="mt-3 space-y-2 text-slate-300">
          {tech.sources.map((health) => <li key={health.id}>
            <PublisherLink row={{ source: health.publisher, url: health.url }} /> · {health.error ? "Niedostępne" : "Odczytano"}
            {health.error && health.okAt && ` · ostatni udany odczyt ${shownDate(health.okAt)}`}
          </li>)}
        </ul>
      </details>}
      <footer className="flex flex-wrap gap-4 text-sm">
        <Link className={link} href="/analizy/">Dotychczasowy pulpit</Link>
        <Link className={link} href="/fakty/">Rejestr wydawców</Link>
        <Link className={link} href="/swiat-archiwum/">Dotychczasowy Świat</Link>
        <Link className={link} href="/kalendarz-archiwum/">Kalendarz ogólny</Link>
      </footer>
    </main>
  );
}

export function TechRadar({ initial }: { initial: View }) {
  return <Suspense fallback={<main className="p-5 text-slate-300">Ładowanie widoku technologii…</main>}><Inner initial={initial} /></Suspense>;
}
