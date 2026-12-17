"use client";
import { useState } from "react";
import { BASE } from "@/lib/data";
import { shownDate, type Publication } from "@/lib/tech-radar";
import documents from "@/lib/tech-trade.json";

const places = {
  US: { name: "USA", x: 202, y: 112, labelY: 28 },
  CA: { name: "Kanada", x: 208, y: 62, labelY: -22 },
  MX: { name: "Meksyk", x: 195, y: 153, labelY: 28 },
  IR: { name: "Iran", x: 587, y: 128, labelY: 28 },
  CN: { name: "Chiny", x: 707, y: 111, labelY: -24 },
  TW: { name: "Tajwan", x: 753, y: 150, labelY: 27 },
  JP: { name: "Japonia", x: 799, y: 111, labelY: -24 },
  EU: { name: "UE", x: 494, y: 108, labelY: 28 },
  NL: { name: "Holandia", x: 463, y: 77, labelY: -24 },
} as const;

const topics = {
  compute: "Akceleratory AI i dostęp do mocy",
  equipment: "Produkcja chipów i narzędzia",
  materials: "Surowce krytyczne",
  logistics: "Energia i transport",
} as const;

const kinds = {
  agreement: { name: "Porozumienie", color: "#7dd3fc" },
  rule: { name: "Regulacja", color: "#fbbf24" },
  report: { name: "Raport", color: "#c4b5fd" },
  risk: { name: "Zakłócenie dostaw", color: "#fda4af" },
} as const;

type Place = keyof typeof places;
type Topic = keyof typeof topics;
type Kind = keyof typeof kinds;
type TradeDocument = {
  id: string;
  kind: Kind;
  places: Place[];
  scope?: string;
  topics: Topic[];
  title: string;
  date: string;
  effective?: string;
  consultation?: string;
  status: string;
  summary: string;
  sources: { label: string; url: string }[];
};

const registry = (documents as TradeDocument[]).slice().sort((a, b) => b.date.localeCompare(a.date));
export const tradeCalendar: Publication[] = registry.flatMap((row) => row.consultation ? [{
  id: row.id + "-consultation",
  kind: "event",
  title: "Termin uwag · " + row.title,
  url: row.sources[0].url,
  source: row.sources[0].label,
  published_at: null,
  scheduled_at: row.consultation,
  status: "ogłoszony",
  companies: [],
  sectors: ["Handel i regulacje"],
  detail: row.summary,
  history: false,
}] : []);

const controls = "min-h-10 max-w-full rounded-lg border border-slate-600 bg-[#0d1728] px-3 py-2 text-sm text-slate-100";
const panel = "rounded-2xl border border-slate-700/70 bg-[#111c2c]";

function Map({ rows, selected, focus, onPlace, onDocument }: {
  rows: TradeDocument[];
  selected: string;
  focus: Place | "";
  onPlace: (place: Place) => void;
  onDocument: (id: string) => void;
}) {
  const edges = rows.flatMap((row) => row.places.slice(1).map((id) => ({
    row, from: places[row.places[0]], to: places[id], key: row.id + "-" + id,
  })));
  const involved = new Set(rows.flatMap((item) => item.places));
  return (
    <div className="relative aspect-[900/357] min-h-44 overflow-hidden rounded-xl border border-slate-800 bg-[#0b1626]">
      {/* Shared Natural Earth map, public domain. */}
      <svg viewBox="0 0 900 357" role="group" aria-label="Mapa dokumentów handlowych" className="absolute inset-0 h-full w-full">
        <image href={`${BASE}/tech-world-map.svg`} width="900" height="357" aria-hidden="true" />
        <defs>
          <marker id="trade-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
            <path d="M0 0 L7 3.5 L0 7 Z" fill={kinds.rule.color} />
          </marker>
        </defs>
        {edges.map(({ row, from: a, to: b, key }) => {
          const offset = a.x <= b.x ? 10 : -10;
          const lane = row.kind === "rule" ? (row.id === "bis-remote-compute" ? 47 : 14) : Math.max(-28, Math.min(a.y, b.y) - 125);
          const path = `M ${a.x + offset} ${a.y} Q ${(a.x + b.x) / 2} ${lane} ${b.x - offset} ${b.y}`;
          return (
            <g key={key} aria-hidden="true" className="cursor-pointer" onClick={() => onDocument(row.id)}>
              <path d={path} fill="none" stroke="transparent" strokeWidth="19" />
              <path d={path} fill="none" stroke={kinds[row.kind].color} strokeWidth={row.id === selected ? 5 : 2.5}
                strokeDasharray={row.kind === "rule" ? "8 5" : undefined} opacity={row.id === selected ? 1 : 0.73}
                markerEnd={row.kind === "rule" ? "url(#trade-arrow)" : undefined} />
            </g>
          );
        })}
        {Object.entries(places).map(([id, place]) => (
          <g key={id} role="button" tabIndex={0} aria-label={place.name} aria-pressed={focus === id}
            className="cursor-pointer focus:outline-none focus-visible:[&>circle]:stroke-white"
            onClick={() => onPlace(id as Place)} onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPlace(id as Place); }
            }}>
            <circle cx={place.x} cy={place.y} r="23" fill="transparent" />
            <circle cx={place.x} cy={place.y} r={focus === id ? 10 : 7} fill={involved.has(id as Place) ? "#e0f2fe" : "#64748b"}
              stroke={focus === id ? "#38bdf8" : "#0b1626"} strokeWidth="3" />
            <text x={place.x} y={place.y + place.labelY} textAnchor="middle" fill="#e2e8f0" fontWeight="650" fontSize="21"
              stroke="#0b1626" strokeWidth="4" paintOrder="stroke">{place.name}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function PlaceLabel({ row }: { row: TradeDocument }) {
  const names = row.places.map((id) => places[id].name);
  const pair = names.join(row.kind === "rule" ? " → " : " ↔ ");
  return <>{pair}{row.scope && <>{pair && " · "}{row.scope}</>}</>;
}

export function TechTrade({ latest, initialPlace }: { latest: Publication[]; initialPlace: string }) {
  const [focus, setFocus] = useState<Place | "">(Object.hasOwn(places, initialPlace) ? initialPlace as Place : "");
  const [topic, setTopic] = useState<Topic | "">("");
  const [kind, setKind] = useState<Kind | "">("");
  const [selected, setSelected] = useState("bis-chips-china-macau");
  const area = (row: TradeDocument) => !focus || row.places.includes(focus) ||
    row.scope === "Globalny" || (row.scope === "Kierunki poza UE" && focus !== "NL" && focus !== "EU");
  const rows = registry.filter((row) => area(row) && (!topic || row.topics.includes(topic)) && (!kind || row.kind === kind));
  const active = rows.find((row) => row.id === selected) || rows[0];
  const knownNotices = new Set(registry.flatMap((row) => row.sources.flatMap((source) => source.url.match(/20\d{2}-\d{5}/g) || [])));
  const extra = latest.filter((row) => !row.url.match(/20\d{2}-\d{5}/g)?.some((id) => knownNotices.has(id))).slice(0, 7);

  return (
    <div className="space-y-5">
      <section className={`${panel} space-y-3 p-4`} aria-label="Mapa państw i rynków">
        <p className="text-sm text-slate-300">Wybierz kraj lub linię na mapie, aby zobaczyć dokumenty dotyczące handlu technologiami.</p>
        <div className="flex flex-wrap gap-2">
          <select className={controls} aria-label="Państwo lub rynek" value={focus} onChange={(e) => setFocus(e.target.value as Place | "")}>
            <option value="">Wszystkie państwa i rynki</option>
            {Object.entries(places).map(([id, place]) => <option value={id} key={id}>{place.name}</option>)}
          </select>
          <select className={controls} aria-label="Obszar technologii" value={topic} onChange={(e) => setTopic(e.target.value as Topic | "")}>
            <option value="">Wszystkie obszary</option>
            {Object.entries(topics).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
          </select>
          <select className={controls} aria-label="Rodzaj dokumentu" value={kind} onChange={(e) => setKind(e.target.value as Kind | "")}>
            <option value="">Wszystkie dokumenty</option>
            {Object.entries(kinds).map(([id, entry]) => <option value={id} key={id}>{entry.name}</option>)}
          </select>
        </div>
        <Map rows={rows} selected={active?.id || ""} focus={focus} onPlace={(id) => setFocus(focus === id ? "" : id)} onDocument={setSelected} />
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
          <span><span className="mr-1 text-sky-300" aria-hidden>━</span>Porozumienie lub wspólna deklaracja</span>
          <span><span className="mr-1 text-amber-300" aria-hidden>⇢</span>Regulacja i kierunek</span>
          <span>Dokumenty globalne i krajowe są też na liście.</span>
        </div>
      </section>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <section className={`${panel} order-2 lg:order-1`} aria-labelledby="tech-trade-chronology">
          <h2 className="px-4 pt-4 text-lg font-semibold" id="tech-trade-chronology">Dokumenty i wydarzenia</h2>
          {rows.length ? <ul className="mt-3 divide-y divide-slate-700">
            {rows.map((row) => <li key={row.id}>
              <button type="button" className="block w-full px-4 py-3 text-left hover:bg-slate-700/30 aria-pressed:bg-sky-950/60"
                aria-pressed={row.id === active?.id} onClick={() => setSelected(row.id)}>
                <span className="block text-xs text-slate-300">{shownDate(row.date)} · <PlaceLabel row={row} /></span>
                <span className="block font-semibold text-slate-100">{row.title}</span>
                <span className="text-xs" style={{ color: kinds[row.kind].color }}>{kinds[row.kind].name}</span>
              </button>
            </li>)}
          </ul> : <p className="px-4 py-3 text-sm text-slate-300">Brak dokumentów dla tego wyboru.</p>}
        </section>
        {active && <article className={`${panel} space-y-3 p-4 lg:sticky lg:top-4 lg:order-2`} aria-live="polite">
          <p className="text-sm font-medium" style={{ color: kinds[active.kind].color }}>{active.status}</p>
          <h2 className="text-xl font-semibold">{active.title}</h2>
          <p className="text-sm text-slate-300"><PlaceLabel row={active} /></p>
          <p className="text-slate-200">{active.summary}</p>
          <dl className="space-y-2 border-y border-slate-700 py-3 text-sm">
            <div className="flex flex-wrap justify-between gap-2"><dt>Data dokumentu</dt><dd>{shownDate(active.date)}</dd></div>
            {active.effective && <div className="flex flex-wrap justify-between gap-2"><dt>Wejście w życie</dt><dd>{shownDate(active.effective)}</dd></div>}
            {active.consultation && <div className="flex flex-wrap justify-between gap-2"><dt>Termin uwag według dokumentu</dt><dd>{shownDate(active.consultation)}</dd></div>}
          </dl>
          <ul className="space-y-2 text-sm">
            {active.sources.map((source) => <li key={source.url}>
              <a className="text-sky-200 underline underline-offset-4" href={source.url} target="_blank" rel="noreferrer">{source.label}</a>
            </li>)}
          </ul>
        </article>}
      </div>
      {!focus && !topic && (!kind || kind === "rule") && extra.length > 0 && <section className={`${panel} p-4`} aria-labelledby="latest-bis">
        <h2 className="text-lg font-semibold" id="latest-bis">Nowe dokumenty BIS z Federal Register</h2>
        <ul className="mt-2 divide-y divide-slate-700">
          {extra.map((row) => <li className="py-2" key={row.id}><span className="mr-2 text-sm text-slate-300">{row.published_at && shownDate(row.published_at)}</span>
            <a className="text-sky-200 underline underline-offset-4" href={row.url} target="_blank" rel="noreferrer">{row.title}</a></li>)}
        </ul>
      </section>}
    </div>
  );
}
