"use client";
import type { Application } from "@/lib/techradar";
import type { Relationship, TechCompany } from "@/lib/tech-radar";

type Item = { key: string; id?: string; name: string; note: string; amount?: string | null; date: string; url: string };
/** Najpierw pozycje z kwotą podaną przez źródło, potem od najnowszych. */
const byDate = (a: Item, b: Item) => Number(Boolean(b.amount)) - Number(Boolean(a.amount)) || (b.date || "").localeCompare(a.date || "");

function Column({ title, hint, items, empty, onFocus, limit = 10 }: {
  title: string; hint: string; items: Item[]; empty: string; onFocus?: (id: string) => void; limit?: number;
}) {
  return <div className="min-w-0">
    <h3 className="text-sm font-semibold">{title} <span className="font-normal text-slate-400">· {items.length}</span></h3>
    <p className="mb-1 text-[11px] text-slate-400">{hint}</p>
    {items.length ? <ul className="space-y-1">
      {items.slice(0, limit).map((item) => <li key={item.key} className="rounded-md border border-slate-700 bg-[#0d1728] px-2 py-1 text-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2">
          {item.id && onFocus ? <button type="button" className="text-left font-semibold text-sky-200 hover:underline" onClick={() => onFocus(item.id!)}>{item.name}</button>
            : <span className="font-semibold">{item.name}</span>}
          {item.amount && <span className="text-xs font-semibold text-emerald-300">{item.amount}</span>}
        </div>
        <a className="block truncate text-[11px] text-slate-300 hover:text-sky-200" href={item.url} target="_blank" rel="noreferrer" title={item.note}>
          {item.date ? `${item.date.slice(0, 7)} · ` : ""}{item.note} ↗</a>
      </li>)}
      {items.length > limit && <li className="text-xs text-slate-400">i {items.length - limit} więcej – pełna lista poniżej</li>}
    </ul> : <p className="text-xs text-slate-400">{empty}</p>}
  </div>;
}

/** Kierunek pieniędzy wokół spółki: z lewej ci, którzy jej płacą, z prawej ci, którym płaci ona. */
export function CashFlow({ focus, companies, relationships, applications, onFocus }: {
  focus: string; companies: Record<string, TechCompany>; relationships: Relationship[]; applications: Application[];
  onFocus?: (id: string) => void;
}) {
  const name = (id: string) => companies[id]?.name || id.replace(/^[a-z]+:/, "");
  const rel = (row: Relationship, other: string): Item => ({ key: row.id, id: companies[other] ? other : undefined, name: name(other),
    note: `${row.type} · ${row.label}`, amount: row.amount, date: row.date, url: row.url });
  const incoming = [
    ...relationships.filter((r) => r.flow?.receiver === focus).map((r) => rel(r, r.flow!.payer)),
    ...applications.filter((a) => a.supplier === focus).map((a): Item => ({ key: a.id, name: a.user, note: `${a.industry} · ${a.technology}`,
      date: a.date || "", url: a.url })),
  ].sort(byDate);
  const outgoing = [
    ...relationships.filter((r) => r.flow?.payer === focus).map((r) => rel(r, r.flow!.receiver)),
  ].sort(byDate);
  const neutral = relationships.filter((r) => !r.flow && [r.from, r.to, ...(r.also || [])].includes(focus));
  if (!incoming.length && !outgoing.length && !neutral.length) return null;
  const arrow = "flex items-start justify-center text-2xl text-emerald-300 md:mt-12";

  return <section className="calendar-panel space-y-2 px-3 py-3" aria-label={`Przepływ pieniędzy: ${name(focus)}`}>
    <h2 className="font-semibold">Przepływ pieniędzy · {name(focus)}</h2>
    <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_2rem_minmax(8rem,auto)_2rem_minmax(0,1fr)]">
      <Column title="Płacą spółce" hint="Klienci, odbiorcy technologii i inwestorzy" items={incoming} onFocus={onFocus}
        empty="Brak udokumentowanych odbiorców w zebranych źródłach." />
      <div className={arrow} aria-hidden="true"><span className="md:hidden">↓</span><span className="hidden md:inline">→</span></div>
      <div className="flex items-center justify-center self-start rounded-xl border-2 border-sky-400 bg-sky-900 px-3 py-3 text-center text-lg font-semibold md:mt-10">{name(focus)}</div>
      <div className={arrow} aria-hidden="true"><span className="md:hidden">↓</span><span className="hidden md:inline">→</span></div>
      <Column title="Spółka płaci" hint="Dostawcy i licencje, za które płaci" items={outgoing} onFocus={onFocus}
        empty="Brak udokumentowanych zakupów w zebranych źródłach." />
    </div>
    {neutral.length > 0 && <p className="text-xs text-slate-300">Współpraca bez ustalonego kierunku płatności:{" "}
      {neutral.map((r, i) => <span key={r.id}>{i > 0 && ", "}<a className="text-sky-300 underline" href={r.url} target="_blank" rel="noreferrer">{r.label}</a></span>)}</p>}
    <p className="text-[11px] text-slate-400">Strzałki pokazują kierunek płatności opisany w źródle, nie jej wielkość. Kwota jest widoczna tylko wtedy, gdy podało ją źródło. Lista obejmuje wyłącznie udokumentowane umowy, więc nie jest pełna.</p>
  </section>;
}
