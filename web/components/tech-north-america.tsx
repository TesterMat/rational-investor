"use client";
import Link from "next/link";
import { useState } from "react";
import { BASE, num, pct, tone, type WorldRow } from "@/lib/data";
import { shownDate, type Publication, type TechCompany } from "@/lib/tech-radar";

const countries = {
  CA: { name: "Kanada", x: 208, y: 62, context: "Pakowanie chipów i badania", body: "Kanada ogłosiła wsparcie rozbudowy zdolności zaawansowanego pakowania w zakładzie IBM w Bromont i ośrodku C2MI.", url: "https://ised-isde.canada.ca/site/ised/en/strategic-response-fund-ibm-and-c2mi-advanced-semiconductor-packaging-project-public-statement" },
  US: { name: "USA", x: 202, y: 111, context: "Układy AI, chmura i ograniczenia eksportowe", body: "BIS publikuje warunki eksportu wybranych akceleratorów oraz odrębne przepisy dotyczące zdalnego dostępu do mocy obliczeniowej.", url: "https://www.federalregister.gov/d/2026-23529" },
  MX: { name: "Meksyk", x: 195, y: 151, context: "Rozwój łańcucha dostaw półprzewodników", body: "USA i Meksyk ogłosiły partnerstwo w ramach funduszu ITSI, zaczynając od oceny infrastruktury, kadr i otoczenia regulacyjnego.", url: "https://2021-2025.state.gov/new-partnership-with-mexico-to-explore-semiconductor-supply-chain-opportunities/" },
} as const;

const annual = [
  { id: "AMZN", name: "Amazon", country: "USA", closed: "2025-12-31", revenue: 716.924, profit: 77.670,
    url: "https://ir.aboutamazon.com/news-release/news-release-details/2026/Amazon-com-Announces-Fourth-Quarter-Results/default.aspx" },
  { id: "AAPL", name: "Apple", country: "USA", closed: "2026-09-26", revenue: 478.834, profit: 132.175,
    url: "https://www.apple.com/newsroom/pdfs/fy2026q4/FY26_Q4_Consolidated_Financial_Statements.pdf" },
  { id: "GOOGL", name: "Alphabet", country: "USA", closed: "2025-12-31", revenue: 402.836, profit: 132.170,
    url: "https://s206.q4cdn.com/479360582/files/doc_news/2026/Feb/04/attachments/2025q4-alphabet-earnings-release.pdf" },
  { id: "MSFT", name: "Microsoft", country: "USA", closed: "2026-06-30", revenue: 331.839, profit: 133.749,
    url: "https://www.microsoft.com/investor/reports/ar26/" },
  { id: "NVDA", name: "NVIDIA", country: "USA", closed: "2026-01-25", revenue: 215.938, profit: 120.067,
    url: "https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Announces-Financial-Results-for-Fourth-Quarter-and-Fiscal-2026/default.aspx" },
  { id: "SHOP", name: "Shopify", country: "Kanada", closed: "2025-12-31", revenue: 11.556, profit: 1.231,
    url: "https://shopifyinvestors.gcs-web.com/static-files/9e6d9585-2f53-4cff-8582-dfb6b2d9ba7a#page=75" },
] as const;

const panel = "rounded-2xl border border-slate-700/70 bg-[#111c2c]";
const link = "text-sky-200 underline underline-offset-4";

export function TechNorthAmerica({ companies, prices, records }: {
  companies: Record<string, TechCompany>; prices: WorldRow[]; records: Publication[];
}) {
  type Country = keyof typeof countries;
  const [selected, setSelected] = useState<Country | "">("");
  const [metric, setMetric] = useState<"revenue" | "profit">("revenue");
  const place = selected ? countries[selected].name : "";
  const market = Object.entries(companies).filter(([, firm]) => firm.region === "Ameryka Północna" && (!place || firm.country === place));
  const ids = new Set(market.map(([id]) => id));
  const coverage = Object.keys(companies).length;
  const quote = new Map(prices.map((row) => [row.ticker, row]));
  const rows = annual.filter((r) => !place || r.country === place).sort((a, b) => b[metric] - a[metric]);
  const max = rows[0]?.[metric] || 1;
  const news = records.filter((row) => row.published_at && row.companies.some((id) => ids.has(id))).slice(0, 7);

  return (
    <div className="space-y-5">
      <section className={`${panel} space-y-3 p-4`}>
        <h2 className="text-xl font-semibold">USA, Kanada i Meksyk</h2>
        <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="space-y-3">
            <svg viewBox="90 3 260 195" role="group" aria-label="Mapa Ameryki Północnej" className="w-full max-h-80 rounded-xl bg-[#0b1626]">
              <image href={`${BASE}/tech-world-map.svg`} width="900" height="357" aria-hidden="true" />
              {Object.entries(countries).map(([id, c]) => <g key={id} role="button" aria-label={c.name}
                tabIndex={0} aria-pressed={selected === id} className="cursor-pointer focus:outline-none focus-visible:[&>rect]:stroke-white"
                onClick={() => setSelected(selected === id ? "" : id as Country)} onKeyDown={(e) => {
                  if (e.key === " " || e.key === "Enter") { e.preventDefault(); setSelected(selected === id ? "" : id as Country); }
                }}>
                <rect x={c.x - 31} y={c.y - 10} width="62" height="20" rx="6" fill={selected === id ? "#075985" : "#101c30"} stroke="#7dd3fc" />
                <text x={c.x} y={c.y + 4} textAnchor="middle" fill="#e2e8f0" fontSize="11">{c.name}</text>
              </g>)}
            </svg>
            {selected && <button className={link} type="button" onClick={() => setSelected("")}>Cały region</button>}
          </div>
          <div className="space-y-2">
            {Object.entries(countries).filter(([id]) => !selected || id === selected).map(([id, c]) => (
              <article key={id} className="rounded-lg border border-slate-700 p-3">
                <h3 className="font-semibold">{c.name} · {c.context}</h3>
                <p className="my-1 text-sm text-slate-300">{c.body}</p>
                <p className="flex flex-wrap gap-3 text-xs">
                  <a className={link} href={c.url} target="_blank" rel="noreferrer">Otwórz dokument</a>
                  <Link className={link} href={`/handel/?kraj=${id}`}>Handel i regulacje</Link>
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className={`${panel} space-y-3 p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">Wyniki wybranych dużych spółek</h2>
          <div className="flex gap-2 text-sm" aria-label="Miara wyniku">
            {([["revenue", "Przychody"], ["profit", "Zysk netto"]] as const).map(([id, label]) => (
              <button type="button" key={id} aria-pressed={metric === id} onClick={() => setMetric(id)}
                className="rounded-full border border-slate-600 px-3 py-1 aria-pressed:border-sky-300 aria-pressed:bg-sky-950">{label}</button>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-300">Roczne wyniki w mld USD. Pod każdą spółką podano koniec jej roku obrotowego.</p>
        {rows.length ? <ul className="space-y-3">
          {rows.map((r) => <li key={r.id} className="space-y-1">
            <div className="flex items-baseline justify-between gap-3">
              <Link className={link} href={`/publikacje/?t=${r.id}`}>{r.name}</Link>
              <strong className="shrink-0 tabular-nums">{num(r[metric], 1)} mld USD</strong>
            </div>
            <div className="h-1.5 rounded bg-slate-800" aria-hidden><span className="block h-full rounded bg-sky-400" style={{ width: `${100 * r[metric] / max}%` }} /></div>
            <div className="flex flex-wrap justify-between gap-x-3 text-xs text-slate-300">
              <span>{shownDate(r.closed)}</span><a className={link} href={r.url} target="_blank" rel="noreferrer">Raport spółki</a>
              <span>Przychody {num(r.revenue, 1)} · zysk netto {num(r.profit, 1)} mld USD</span>
            </div>
          </li>)}
        </ul> : <p className="text-sm text-slate-300">Brak zweryfikowanych raportów rocznych w zestawieniu dla tego kraju.</p>}
      </section>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className={`${panel} p-4`}>
          <h2 className="text-lg font-semibold">Spółki w katalogu · {market.length}</h2>
          <p className="my-2 text-xs text-slate-300">Pokrycie całej aplikacji: {coverage} spółek w katalogu. Zestawienie obejmuje monitorowane podmioty.</p>
          <ul className="max-h-80 divide-y divide-slate-700 overflow-y-auto">
            {market.map(([id, firm]) => {
              const price = quote.get(id);
              return <li key={id} className="flex items-start justify-between gap-3 py-2 text-sm">
                <div><Link className={link} href={`/publikacje/?t=${encodeURIComponent(id)}`}>{firm.name}</Link>
                  <p className="text-xs text-slate-300">{firm.country} · {firm.sector}</p></div>
                {price && <Link className={`shrink-0 text-right ${tone(price.change_pct)}`} href={`/wykres/?t=${encodeURIComponent(id)}`}>{pct(price.change_pct)}</Link>}
              </li>;
            })}
          </ul>
        </section>
        <section className={`${panel} p-4`}>
          <h2 className="text-lg font-semibold">Ostatnie publikacje spółek</h2>
          {news.length ? <ul className="mt-2 divide-y divide-slate-700">
            {news.map((r) => <li key={r.id} className="py-2 text-sm">
              <a className={link} href={r.url} target="_blank" rel="noreferrer">{r.title}</a>
              <p className="text-xs text-slate-300">{r.source}{r.published_at && ` · ${shownDate(r.published_at)}`}</p>
            </li>)}
          </ul> : <p className="mt-2 text-sm text-slate-300">Brak publikacji z przypisaną spółką dla tego wyboru.</p>}
        </section>
      </div>
    </div>
  );
}
