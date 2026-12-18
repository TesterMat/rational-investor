"use client";
import { useState } from "react";
import { BASE, pct, type WorldRow } from "@/lib/data";

const places = [
  ["USA", "Ameryka Północna", -99, 38], ["Kanada", "Ameryka Północna", -108, 57], ["Meksyk", "Ameryka Północna", -102, 23],
  ["Chiny", "Azja", 105, 34], ["Tajwan", "Azja", 121, 24], ["Japonia", "Azja", 140, 38],
  ["Korea Płd.", "Azja", 128, 37], ["Indie", "Azja", 78, 22], ["Singapur", "Azja", 104, 1],
  ["Izrael", "Azja", 35, 31], ["Wielka Brytania", "Europa", -3, 54], ["Francja", "Europa", 2, 46],
  ["Francja/Włochy", "Europa", 9, 44], ["Holandia", "Europa", 5, 53], ["Niemcy", "Europa", 11, 51],
  ["Polska", "Europa", 19, 52], ["Szwecja", "Europa", 17, 61], ["Finlandia", "Europa", 27, 65],
  ["Brazylia", "Ameryka Południowa", -51, -14], ["Argentyna/Urugwaj", "Ameryka Południowa", -60, -35],
  ["RPA", "Afryka", 25, -29], ["Australia", "Oceania", 135, -24], ["Nowa Zelandia/Australia", "Oceania", 172, -41],
] as const;
const countryContinent = new Map<string, string>(places.map(([country, continent]) => [country, continent]));
export const continentOf = (country: string, region: string) => countryContinent.get(country) || region;

const continents = [
  ["Ameryka Północna", -102, 65], ["Ameryka Południowa", -59, -17], ["Europa", 15, 58],
  ["Afryka", 20, 1], ["Azja", 100, 54], ["Oceania", 147, -18],
] as const;

export function TechMap({ prices, countries, continent, country, select }: {
  prices: WorldRow[]; countries: string[]; continent: string; country: string;
  select: (continent: string, country: string) => void;
}) {
  const [detail, setDetail] = useState(false);
  const localCountries = countries.filter((name) => !continent || continentOf(name, "") === continent);
  return (
    <section className="space-y-3 rounded-2xl border border-slate-700 bg-[#171a20] px-4 py-4" aria-labelledby="market-map">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="market-map" className="text-xl font-semibold">Technologie na świecie</h2>
        <button type="button" className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-sky-200" aria-pressed={detail}
          onClick={() => setDetail(!detail)}>{detail ? "Pokaż kontynenty" : "Pokaż kraje na mapie"}</button>
      </div>
      <div className="relative mx-auto aspect-[900/357] w-full overflow-hidden rounded-xl border border-slate-800 bg-[#14181f]">
        {/* Local Natural Earth geometry, public domain. The buttons carry the interactive labels. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${BASE}/tech-world-map.svg`} alt="" aria-hidden className="absolute inset-0 h-full w-full" />
        {detail ? places.filter(([name, group]) => localCountries.includes(name) && (!continent || continent === group)).map(([name, group, x, y]) =>
          <button type="button" key={name} title={name} aria-label={name} aria-pressed={country === name}
            style={{ left: `${(x + 180) / 3.6}%`, top: `${(83 - y) / 1.428}%` }}
            className="absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#14181f] bg-sky-300 hover:z-10 hover:ring-4 hover:ring-sky-200 aria-pressed:z-10 aria-pressed:ring-4 aria-pressed:ring-white"
            onClick={() => select(group, country === name ? "" : name)} />)
          : continents.map(([name, x, y]) => {
            const rows = prices.filter((row) => continentOf(row.country, row.region) === name && row.change_pct != null);
            const average = rows.length ? rows.reduce((total, row) => total + (row.change_pct ?? 0), 0) / rows.length : null;
            return <button type="button" key={name} aria-pressed={continent === name}
              style={{ left: `${(x + 180) / 3.6}%`, top: `${(83 - y) / 1.428}%` }}
              onClick={() => select(continent === name ? "" : name, "")}
              className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg border border-slate-500 bg-[#14181f]/95 px-1 py-1 text-[8px] sm:px-2 sm:text-[11px] font-medium hover:border-sky-300 aria-pressed:border-sky-300 aria-pressed:bg-sky-950 lg:text-sm">
              {name}{average != null && <span className={`ml-1 ${average > 0 ? "text-emerald-300" : average < 0 ? "text-rose-300" : "text-slate-200"}`}>{pct(average)}</span>}
            </button>;
          })}
      </div>
      <div className="flex flex-wrap gap-2">
        <select className="min-w-0 rounded-lg border border-slate-600 bg-[#14181f] px-3 py-2 text-sm" aria-label="Kontynent"
          value={continent} onChange={(e) => select(e.target.value, "")}>
          <option value="">Wszystkie kontynenty</option>{continents.map(([name]) => <option key={name}>{name}</option>)}
        </select>
        <select className="min-w-0 rounded-lg border border-slate-600 bg-[#14181f] px-3 py-2 text-sm" aria-label="Kraj"
          value={country} onChange={(e) => select(continent, e.target.value)}>
          <option value="">Wszystkie kraje</option>{localCountries.map((name) => <option key={name}>{name}</option>)}
        </select>
        {(continent || country) && <button className="px-2 text-sm text-sky-200 underline" type="button" onClick={() => select("", "")}>Cały świat</button>}
      </div>
      <p className="text-xs text-slate-300">Kraje według katalogu spółek. Na mapie średnia zmiana d/d spółek z dostępnymi notowaniami.</p>
    </section>
  );
}
