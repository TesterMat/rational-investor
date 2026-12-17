"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Badge, Card, Details, Page, Src } from "@/components/ui";
import { useData } from "@/lib/data";
import { addDays, plDay, termIcs, useTechRadar, warsawDay, when, type TechRadar, type TechRecord } from "@/lib/techradar";

const TABS = [["aktualnosci", "Aktualności"], ["publikacje", "Publikacje"], ["terminy", "Terminy"]] as const;
type Tab = (typeof TABS)[number][0];
const RANGES = [["Dziś", 1], ["7 dni", 7], ["30 dni", 30]] as const;
const REGISTER = [["spolki", "Raporty spółek", ["komunikat", "blog", "dokument"]], ["branza", "Raporty branżowe", ["raport_branzowy"]],
  ["banki", "Research banków", ["research", "podcast"]]] as const;
const input = "rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-sm text-neutral-100";
const pill = (on: boolean) => `shrink-0 rounded-full px-3 py-1 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${on ? "bg-sky-600 text-white" : "bg-neutral-800 text-neutral-200"}`;

/** Odczyt i zapis parametrów adresu (?w=publikacje&p=MU) bez przeładowania - bezpośrednie linki do widoku i filtra. */
function useQuery() {
  const [q, setQ] = useState<Record<string, string>>({});
  useEffect(() => { setQ(Object.fromEntries(new URLSearchParams(window.location.search))); }, []);
  const set = (patch: Record<string, string>) => {
    const next = { ...q, ...patch };
    Object.keys(next).forEach((k) => { if (!next[k]) delete next[k]; });
    setQ(next);
    const s = new URLSearchParams(next).toString();
    window.history.replaceState(null, "", window.location.pathname + (s ? `?${s}` : ""));
  };
  return [q, set] as const;
}

const hay = (r: TechRecord) => [r.title, r.summary, ...r.entities.flatMap((e) => [e.id, e.name]), ...r.topics.map((t) => t.name), ...r.sourceRefs.map((s) => s.publisher)].join(" ").toLowerCase();
const dayOf = (r: TechRecord) => (r.publishedAt ? warsawDay(r.publishedAt) : null);

function Record({ r, all, kinds }: { r: TechRecord; all: Map<string, TechRecord>; kinds: Record<string, string> }) {
  const src = r.sourceRefs[0];
  const related = r.relatedIds.map((i) => all.get(i)).filter((x): x is TechRecord => !!x);
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400">
        <span className="tabular-nums">{when(r.publishedAt)}</span>
        <Badge>{kinds[r.kind] || r.kind}</Badge>
        {r.status === "skorygowana" && <Badge kind="warn">skorygowana</Badge>}
        {src && src.access !== "Publiczny" && <Badge kind="warn">{src.access}</Badge>}
      </div>
      <h3 className="mt-1 break-words text-sm font-semibold text-neutral-100">{r.title}</h3>
      {r.summary && <p className="mt-1 break-words text-sm text-neutral-300">{r.summary}</p>}
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-400">
        <span>{src?.publisher}</span>
        {src && <a className="font-medium text-sky-400 underline" href={src.url} target="_blank" rel="noreferrer">{src.role === "omówienie" ? "Otwórz omówienie" : "Otwórz źródło"}</a>}
      </div>
      <Details summary="Szczegóły">
        {r.period && <p>Okres raportu: {r.period}</p>}
        {r.entities.length > 0 && <p>Dotyczy: {r.entities.map((e) => `${e.name}${e.id.startsWith("prywatna:") ? " (spółka prywatna)" : ` (${e.id})`} – powiązanie: ${e.basis}`).join("; ")}</p>}
        {r.topics.length > 0 && <p>Temat: {r.topics.map((t) => `${t.name} – ${t.basis}`).join("; ")}</p>}
        {(r.sourceRefs.length > 1 || related.length > 0) && (
          <ul className="list-disc pl-5">
            {r.sourceRefs.slice(1).map((s) => <li key={s.url}><a className="underline" href={s.url} target="_blank" rel="noreferrer">{s.document}</a> – {s.publisher} ({s.role})</li>)}
            {related.map((x) => <li key={x.id}><a className="underline" href={x.sourceRefs[0]?.url} target="_blank" rel="noreferrer">{x.title}</a> – {kinds[x.kind] || x.kind}{x.scheduledAt ? `, termin ${when(x.scheduledAt)}` : ""}</li>)}
          </ul>
        )}
        {r.history.length > 0 && <p>Zmiany: {r.history.map((h) => `${when(h.at)}: ${h.field} – było „${h.was}”`).join("; ")}</p>}
        <p className="text-neutral-500">Źródło sprawdzono {when(src?.checkedAt || r.updatedAt)} (to czas odczytu, nie data publikacji).</p>
      </Details>
    </li>
  );
}

function Filters({ q, set, tr, watch, range }: { q: Record<string, string>; set: (p: Record<string, string>) => void; tr: TechRadar; watch: boolean; range?: boolean }) {
  const topics = useMemo(() => Array.from(new Set(tr.records.flatMap((r) => r.topics.map((t) => t.name)))).sort(), [tr]);
  const kinds = useMemo(() => Array.from(new Set(tr.records.map((r) => r.kind))).filter((k) => k !== "termin"), [tr]);
  const active = q.s || q.p || q.b || q.t || q.o || (range && q.d);
  return (
    <div className="space-y-2">
      {range && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Zakres dni">
          {RANGES.map(([l, n]) => <button key={l} aria-pressed={(q.d || "7") === String(n)} onClick={() => set({ d: n === 7 ? "" : String(n) })} className={pill((q.d || "7") === String(n))}>{l}</button>)}
          {watch && <button aria-pressed={!!q.o} onClick={() => set({ o: q.o ? "" : "1" })} className={pill(!!q.o)}>Obserwowane</button>}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <input aria-label="Szukaj spółki, tickera lub tematu" placeholder="Spółka, ticker lub temat" value={q.s || ""} onChange={(e) => set({ s: e.target.value })} className={`${input} min-w-0 flex-1 basis-40`} />
        <select aria-label="Branża" value={q.b || ""} onChange={(e) => set({ b: e.target.value })} className={`${input} min-w-0 max-w-full`}>
          <option value="">Wszystkie technologie</option>{topics.map((t) => <option key={t}>{t}</option>)}
        </select>
        {range && (
          <select aria-label="Typ materiału" value={q.t || ""} onChange={(e) => set({ t: e.target.value })} className={`${input} min-w-0 max-w-full`}>
            <option value="">Każdy typ</option>{kinds.map((k) => <option key={k} value={k}>{tr.kinds[k] || k}</option>)}
          </select>
        )}
        {active && <button onClick={() => set({ s: "", p: "", b: "", t: "", o: "", d: "" })} className="rounded-lg px-3 py-1.5 text-sm text-sky-400 underline">Wyczyść filtry</button>}
      </div>
      {q.p && <p className="text-xs text-neutral-400">Filtr podmiotu: <b className="text-neutral-200">{q.p}</b> <button className="text-sky-400 underline" onClick={() => set({ p: "" })}>usuń</button></p>}
    </div>
  );
}

function useFiltered(tr: TechRadar | null, q: Record<string, string>, watched: Set<string>) {
  return useMemo(() => (tr?.records || []).filter((r) =>
    (!q.s || hay(r).includes(q.s.toLowerCase())) && (!q.p || r.entities.some((e) => e.id === q.p)) &&
    (!q.b || r.topics.some((t) => t.name === q.b)) && (!q.t || r.kind === q.t) && (!q.o || r.entities.some((e) => watched.has(e.id)))), [tr, q, watched]);
}

function News({ tr, list, q, all }: { tr: TechRadar; list: TechRecord[]; q: Record<string, string>; all: Map<string, TechRecord> }) {
  const today = warsawDay(new Date());
  const from = addDays(today, -(Number(q.d || 7) - 1));
  const shown = list.filter((r) => r.kind !== "termin" && !r.primaryId && dayOf(r) && dayOf(r)! >= from && dayOf(r)! <= today);
  if (!shown.length) return <p className="py-6 text-sm text-neutral-400">Brak materiałów dla wybranych filtrów w tym okresie. To nie jest błąd źródła – zmień zakres dni albo wyczyść filtry.</p>;
  return <ul className="divide-y divide-neutral-800">{shown.slice(0, 150).map((r) => <Record key={r.id} r={r} all={all} kinds={tr.kinds} />)}</ul>;
}

function Registry({ tr, list, q, set, all }: { tr: TechRadar; list: TechRecord[]; q: Record<string, string>; set: (p: Record<string, string>) => void; all: Map<string, TechRecord> }) {
  const reg = REGISTER.find((x) => x[0] === q.r) || REGISTER[0];
  const kinds = reg[2] as readonly string[];
  const shown = list.filter((r) => kinds.includes(r.kind));
  const group = reg[0] === "banki" ? "bank" : reg[0] === "branza" ? "branza" : "";
  const last = (publisher: string) => tr.records.find((r) => r.kind !== "termin" && r.sourceRefs.some((s) => s.publisher.toLowerCase().includes(publisher.toLowerCase().replace(/ \(.*/, ""))));
  return (
    <>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Rejestr">
        {REGISTER.map(([id, label]) => <button key={id} role="tab" aria-selected={reg[0] === id} onClick={() => set({ r: id === "spolki" ? "" : id })} className={pill(reg[0] === id)}>{label}</button>)}
      </div>
      {shown.length ? <ul className="divide-y divide-neutral-800">{shown.slice(0, 200).map((r) => <Record key={r.id} r={r} all={all} kinds={tr.kinds} />)}</ul>
        : <p className="py-4 text-sm text-neutral-400">Brak pozycji w rejestrze dla wybranych filtrów{group === "bank" ? " – żadne publiczne źródło banku nie dostarczyło dotąd materiału o technologii albo nie jest jeszcze podłączone" : ""}.</p>}
      {group && (
        <div className="mt-3 border-t border-neutral-800 pt-3">
          <h3 className="text-sm font-semibold">Wydawcy w rejestrze</h3>
          <p className="mb-2 text-xs text-neutral-400">Częstotliwość i dostęp wpisujemy tylko wtedy, gdy wydawca je ogłosił albo widać je w archiwum. „Nieustalona” znaczy, że nie mamy potwierdzenia – terminów na podstawie zwyczaju nie tworzymy.</p>
          <ul className="divide-y divide-neutral-800 text-sm">
            {tr.registry.filter((x) => x.group === group).map((x) => { const l = last(x.publisher); return (
              <li key={x.publisher} className="py-2">
                <div className="flex flex-wrap items-center gap-2"><b>{x.publisher}</b>{x.url && <a className="text-xs text-sky-400 underline" href={x.url} target="_blank" rel="noreferrer">strona wydawcy</a>}</div>
                <div className="text-xs text-neutral-400">Częstotliwość: {x.frequency}{x.frequency !== "nieustalona" ? ` (${x.frequencyBasis})` : ""} · Dostęp: {x.access} · Ostatnia pozycja u nas: {l ? `${when(l.publishedAt)} – ${l.title}` : "brak – źródło niepodłączone lub bez materiałów o technologii"}</div>
              </li>); })}
          </ul>
        </div>
      )}
    </>
  );
}

function Terms({ tr, list, all }: { tr: TechRadar; list: TechRecord[]; all: Map<string, TechRecord> }) {
  const today = warsawDay(new Date());
  const [month, setMonth] = useState(today.slice(0, 7));
  const [sel, setSel] = useState(today);
  const terms = list.filter((r) => r.kind === "termin" && r.scheduledAt);
  const byDay = useMemo(() => {
    const m = new Map<string, { terms: TechRecord[]; pubs: TechRecord[] }>();
    const at = (d: string) => m.get(d) || m.set(d, { terms: [], pubs: [] }).get(d)!;
    list.forEach((r) => { if (r.kind === "termin" && r.scheduledAt) at(warsawDay(r.scheduledAt)).terms.push(r); else if (!r.primaryId && dayOf(r)) at(dayOf(r)!).pubs.push(r); });
    return m;
  }, [list]);
  const first = new Date(month + "-01T12:00:00Z");
  const offset = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const shift = (n: number) => { const d = new Date(first); d.setUTCMonth(d.getUTCMonth() + n); setMonth(d.toISOString().slice(0, 7)); };
  const title = first.toLocaleDateString("pl-PL", { month: "long", year: "numeric", timeZone: "UTC" });
  const day = byDay.get(sel);
  const upcoming = terms.filter((r) => warsawDay(r.scheduledAt!) >= today).sort((a, b) => a.scheduledAt!.localeCompare(b.scheduledAt!));
  const Term = ({ r }: { r: TechRecord }) => (
    <li className="py-2 text-sm">
      <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400">
        <span className="tabular-nums">{r.scheduledAt!.length === 10 ? `${plDay(r.scheduledAt!)} · Godzina niepodana` : when(r.scheduledAt)}</span>
        <Badge kind={r.status === "odwołany" ? "bad" : r.status === "przesunięty" ? "warn" : "ok"}>{r.status}</Badge>
      </div>
      <div className="break-words font-medium">{r.title}</div>
      <div className="flex flex-wrap gap-x-3 text-xs text-neutral-400">
        <span>{r.sourceRefs[0]?.publisher}</span>
        <a className="text-sky-400 underline" href={r.sourceRefs[r.sourceRefs.length - 1]?.url} target="_blank" rel="noreferrer">Otwórz ogłoszenie</a>
        {r.status !== "odwołany" && <button className="text-sky-400 underline" onClick={() => termIcs(r)}>Dodaj do kalendarza (.ics)</button>}
      </div>
    </li>
  );
  return (
    <>
      <div className="flex items-center justify-between">
        <button aria-label="Poprzedni miesiąc" onClick={() => shift(-1)} className="rounded-lg px-3 py-1 text-lg">‹</button>
        <h3 className="text-base font-semibold capitalize">{title}</h3>
        <button aria-label="Następny miesiąc" onClick={() => shift(1)} className="rounded-lg px-3 py-1 text-lg">›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-neutral-500">{["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"].map((d) => <div key={d}>{d}</div>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: offset }, (_, i) => <div key={`x${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const d = `${month}-${String(i + 1).padStart(2, "0")}`, e = byDay.get(d);
          const label = `${plDay(d)}: ${e?.terms.length || 0} terminów, ${e?.pubs.length || 0} publikacji`;
          return (
            <button key={d} aria-label={label} aria-pressed={sel === d} onClick={() => setSel(d)}
              className={`flex h-12 flex-col items-center justify-center rounded-lg text-sm tabular-nums ${sel === d ? "bg-sky-900/60 ring-1 ring-sky-500" : d === today ? "bg-neutral-800" : "hover:bg-neutral-800/60"}`}>
              {i + 1}
              <span className="flex h-2 gap-0.5">{e?.terms.length ? <i className="h-1.5 w-1.5 rounded-full bg-sky-400" /> : null}{e?.pubs.length ? <i className="h-1.5 w-1.5 rounded-full bg-neutral-400" /> : null}</span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-neutral-500"><i className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-sky-400" />ogłoszony termin <i className="ml-3 mr-1 inline-block h-1.5 w-1.5 rounded-full bg-neutral-400" />opublikowany materiał</p>
      <div className="border-t border-neutral-800 pt-3">
        <h3 className="text-sm font-semibold">{plDay(sel)} – wydarzenia</h3>
        {day?.terms.length ? <ul className="divide-y divide-neutral-800">{day.terms.map((r) => <Term key={r.id} r={r} />)}</ul> : <p className="py-1 text-sm text-neutral-400">Brak ogłoszonych terminów na ten dzień w śledzonych źródłach.</p>}
        {day?.pubs.length ? <ul className="divide-y divide-neutral-800">{day.pubs.map((r) => <Record key={r.id} r={r} all={all} kinds={tr.kinds} />)}</ul> : null}
      </div>
      <div className="border-t border-neutral-800 pt-3">
        <h3 className="text-sm font-semibold">Najbliższe ogłoszone terminy</h3>
        {upcoming.length ? <ul className="divide-y divide-neutral-800">{upcoming.slice(0, 40).map((r) => <Term key={r.id} r={r} />)}</ul>
          : <p className="py-1 text-sm text-neutral-400">Śledzeni wydawcy nie ogłosili jeszcze żadnego przyszłego terminu.</p>}
        <Src>Tu trafiają tylko terminy ogłoszone przez wydawcę. Daty szacowane przez agregatory i wyliczane z reguł (wyniki z Yahoo, przeglądy indeksów, 13F) są osobno w <Link className="text-sky-400 underline" href="/kalendarz/">dotychczasowym Kalendarzu</Link>.</Src>
      </div>
    </>
  );
}

export default function Published() {
  const { data: tr, error } = useTechRadar();
  const { data } = useData();
  const [q, set] = useQuery();
  const tab: Tab = (TABS.find((t) => t[0] === q.w)?.[0] || "aktualnosci") as Tab;
  const watched = useMemo(() => new Set((data?.companies || []).map((c) => c.ticker)), [data]);
  const list = useFiltered(tr, q, watched);
  const all = useMemo(() => new Map((tr?.records || []).map((r) => [r.id, r])), [tr]);
  const stale = tr ? (Date.now() - new Date(tr.generatedAt).getTime()) / 3600e3 > 3 : false;
  const failing = (tr?.sources || []).filter((s) => s.error);
  return (
    <Page title="Co opublikowano">
      <p className="text-sm text-neutral-400">Co ogłoszono lub opublikowano w technologiach, kto i kiedy to podał, gdzie jest oryginał. Bez ocen, prognoz i rekomendacji – wnioski wyciągasz sam. <Link className="text-sky-400 underline" href="/analizy/">Dotychczasowy pulpit</Link></p>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Widok">
        {TABS.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => set({ w: id === "aktualnosci" ? "" : id })} className={pill(tab === id)}>{label}</button>)}
      </div>
      {error && !tr && <Card><p className="text-sm text-red-300">Błąd pobierania danych ({error}). Rejestr publikacji pojawi się po najbliższym cyklu agenta.</p></Card>}
      {!error && !tr && <Card><p className="text-sm text-neutral-400">Ładowanie…</p></Card>}
      {tr && (
        <>
          {stale && <p className="rounded-lg bg-amber-900/40 px-3 py-2 text-sm text-amber-200">Dane nieaktualne: ostatni odczyt źródeł {when(tr.generatedAt)}.</p>}
          <Card>
            <div className="space-y-3">
              <Filters q={q} set={set} tr={tr} watch={watched.size > 0} range={tab === "aktualnosci"} />
              {tab === "aktualnosci" && <News tr={tr} list={list} q={q} all={all} />}
              {tab === "publikacje" && <Registry tr={tr} list={list} q={q} set={set} all={all} />}
              {tab === "terminy" && <Terms tr={tr} list={list} all={all} />}
            </div>
          </Card>
          <Card title="Źródła">
            <p className="mb-2 text-xs text-neutral-400">Rejestr prowadzony od {when(tr.coverageFrom)}, przechowuje {tr.keepDays} dni. Wcześniejszych materiałów może brakować. Ostatni odczyt: {when(tr.generatedAt)}.{failing.length ? ` Źródła z błędem: ${failing.length}.` : ""}</p>
            <ul className="divide-y divide-neutral-800 text-sm">
              {tr.sources.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
                  <span className="min-w-0 break-words">{s.publisher}</span>
                  {s.error ? <Badge kind="bad">błąd: {s.error.slice(0, 60)}</Badge> : <Badge kind="ok">działa{s.count != null ? ` · ${s.count} pozycji` : ""}</Badge>}
                  <span className="text-xs text-neutral-500">ostatni udany odczyt: {s.okAt ? when(s.okAt) : "jeszcze nie było"}</span>
                </li>
              ))}
            </ul>
            <Src>Do rejestru trafiają tylko materiały samego wydawcy (jego kanał komunikatów, dokument w SEC). Nagłówki z agregatorów prasowych nie są tu faktami – zostają w <Link className="text-sky-400 underline" href="/radar/">Radarze</Link>.</Src>
          </Card>
        </>
      )}
    </Page>
  );
}
