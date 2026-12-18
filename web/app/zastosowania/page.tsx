"use client";
import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { CashFlow } from "@/components/cash-flow";
import { Card, Details, Page, Src } from "@/components/ui";
import { plDay, useTechRadar, type Application } from "@/lib/techradar";
import type { Relationship } from "@/lib/tech-radar";

const MONTHS = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"];
/** Data tak dokładna, jak podało źródło: dzień, miesiąc albo brak. */
const shown = (d: string | null) => !d ? "źródło bez daty" : d.length === 10 ? plDay(d) : d.length === 7 ? `${MONTHS[+d.slice(5) - 1]} ${d.slice(0, 4)}` : d;
const cell = "rounded-md border px-2 py-1 text-center text-sm tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400";
const select = "min-w-0 max-w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-sm text-neutral-100";
const chip = "rounded-full border px-2.5 py-0.5 text-xs aria-pressed:border-sky-400 aria-pressed:bg-sky-950 aria-pressed:text-sky-100";

function Row({ a, supplier, pick }: { a: Application; supplier: string; pick: (t: string) => void }) {
  return (
    <li className="grid gap-x-3 gap-y-1 py-2.5 sm:grid-cols-[6.5rem_minmax(0,1fr)_1.25rem_minmax(0,1fr)]">
      <div className="text-xs text-neutral-400 sm:pt-0.5"><span className="tabular-nums text-neutral-200">{shown(a.date)}</span><br className="hidden sm:block" /> <span className="text-sky-200">{a.status}</span></div>
      <div>
        <button type="button" onClick={() => pick(a.supplier)} className="text-left font-semibold text-sky-200 hover:underline">{supplier}</button>
        <div className="text-sm text-neutral-200">{a.technology}</div>
      </div>
      <div className="hidden self-center text-neutral-500 sm:block" aria-hidden="true">→</div>
      <div>
        <div className="font-semibold"><span className="text-neutral-500 sm:hidden" aria-hidden="true">↳ </span>{a.user} <span className="ml-1 text-xs font-normal text-neutral-400">{a.industry}</span></div>
        <div className="text-sm text-neutral-200">{a.use}</div>
        <a className="text-xs text-sky-400 underline" href={a.url} target="_blank" rel="noopener noreferrer">{a.source} ↗</a>
      </div>
    </li>
  );
}

export default function Applications() {
  const { data, error } = useTechRadar();
  const [industry, setIndustry] = useState("");
  const [supplier, setSupplier] = useState("");
  const [sector, setSector] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setIndustry(q.get("b") || ""); setSupplier(q.get("t") || ""); setSector(q.get("s") || "");
  }, []);
  const go = (b: string, t: string, sec: string) => {
    setIndustry(b); setSupplier(t); setSector(sec);
    const q = new URLSearchParams({ ...(b && { b }), ...(t && { t }), ...(sec && { s: sec }) }).toString();
    window.history.replaceState(null, "", window.location.pathname + (q ? `?${q}` : ""));
  };
  const all = data?.applications || [];
  const companies = data?.companies || {};
  const name = (id: string) => companies[id]?.name || id;
  const sectorOf = (id: string) => companies[id]?.sector || "Inne technologie";
  const sectors = [...new Set(Object.values(companies).map((c) => c.sector))].sort((x, y) => x.localeCompare(y, "pl"));
  const inSector = sector ? all.filter((a) => sectorOf(a.supplier) === sector) : all;
  const scoped = supplier ? all.filter((a) => a.supplier === supplier) : inSector;
  const industries = [...new Set(scoped.map((a) => a.industry))].sort((x, y) => scoped.filter((a) => a.industry === y).length - scoped.filter((a) => a.industry === x).length);
  const suppliers = [...new Set(inSector.map((a) => a.supplier))].sort((x, y) => name(x).localeCompare(name(y), "pl"));
  // Najnowsze umowy na górze; wpisy bez daty na końcu
  const visible = scoped.filter((a) => !industry || a.industry === industry).sort((x, y) => (y.date || "").localeCompare(x.date || ""));
  const count = (t: string, b: string) => all.filter((a) => a.supplier === t && a.industry === b).length;
  const options = Object.keys(companies).filter((id) => (!sector || companies[id].sector === sector) && all.some((a) => a.supplier === id))
    .sort((x, y) => name(x).localeCompare(name(y), "pl"));
  const missing = Object.entries(companies).filter(([id, c]) => (!sector || c.sector === sector) && !all.some((a) => a.supplier === id))
    .map(([, c]) => c.name).sort((x, y) => x.localeCompare(y, "pl"));
  const matrixIndustries = [...new Set(inSector.map((a) => a.industry))].sort((x, y) => inSector.filter((a) => a.industry === y).length - inSector.filter((a) => a.industry === x).length);

  return (
    <Page title="Gdzie trafia technologia" meta={<span className="text-xs text-neutral-400">{all.length ? `Stan wpisów: ${plDay(all[0].checkedAt)}` : ""}</span>}>
      <p className="text-sm text-neutral-300">Wybierz spółkę, żeby zobaczyć, kto jej płaci i do jakich branż trafia jej technologia. Najnowsze umowy są na górze. Każdy wpis pochodzi z komunikatu dostawcy lub odbiorcy, więc lista nie jest pełna.</p>
      {error && <p className="text-sm text-amber-300">Nie udało się wczytać danych.</p>}
      {all.length > 0 && <div className="flex flex-wrap gap-3">
        <label className="flex min-w-0 flex-wrap items-center gap-2 text-sm">Sektor
          <select value={sector} onChange={(e) => go("", "", e.target.value)} className={select}>
            <option value="">Wszystkie sektory ({all.length})</option>
            {sectors.map((x) => <option key={x} value={x}>{x} ({all.filter((a) => sectorOf(a.supplier) === x).length})</option>)}
          </select>
        </label>
        <label className="flex min-w-0 flex-wrap items-center gap-2 text-sm">Spółka
          <select value={supplier} onChange={(e) => go("", e.target.value, sector)} className={select}>
            <option value="">Wszystkie spółki</option>
            {supplier && !options.includes(supplier) && <option value={supplier}>{name(supplier)}</option>}
            {options.map((id) => <option key={id} value={id}>{name(id)} ({all.filter((a) => a.supplier === id).length})</option>)}
          </select>
        </label>
      </div>}
      {data && !scoped.length && <p className="text-sm text-neutral-300">Brak zweryfikowanych danych dla tego wyboru.</p>}
      {supplier && data && <CashFlow focus={supplier} companies={companies} relationships={(data.relationships || []) as Relationship[]}
        applications={all} onFocus={(id) => go("", id, "")} />}
      {scoped.length > 0 && <>
        <div className="flex flex-wrap gap-1.5" aria-label="Branże odbiorców">
          <button type="button" aria-pressed={!industry} onClick={() => go("", supplier, sector)} className={`${chip} border-neutral-700`}>Wszystkie branże · {scoped.length}</button>
          {industries.map((b) => <button key={b} type="button" aria-pressed={industry === b} onClick={() => go(industry === b ? "" : b, supplier, sector)}
            className={`${chip} border-neutral-700`}>{b} · {scoped.filter((a) => a.industry === b).length}</button>)}
        </div>
        <Card title={`${supplier ? name(supplier) : sector || "Wszystkie spółki"} · od najnowszych`} right={<span className="text-xs text-neutral-400">{visible.length}</span>}>
          <div className="hidden grid-cols-[6.5rem_minmax(0,1fr)_1.25rem_minmax(0,1fr)] gap-x-3 text-xs text-neutral-400 sm:grid"><span>Data i status</span><span>Dostawca i technologia</span><span /><span>Odbiorca i zastosowanie</span></div>
          <ul className="divide-y divide-slate-700/60">
            {visible.map((a) => <Row key={a.id} a={a} supplier={name(a.supplier)} pick={(t) => go("", t, "")} />)}
          </ul>
        </Card>
        {!supplier && <Details summary="Przegląd: ile wpisów ma każda spółka w każdej branży">
          <div className="overflow-x-auto">
            <div className="grid min-w-max items-center gap-1.5 text-xs" style={{ gridTemplateColumns: `minmax(5.5rem,auto) repeat(${matrixIndustries.length}, minmax(5.5rem,1fr))` }}>
              <span />
              {matrixIndustries.map((b) => <span key={b} className="px-1 py-1 text-center font-semibold text-neutral-300">{b}</span>)}
              {suppliers.map((t) => <Fragment key={t}>
                <button type="button" onClick={() => go("", t, "")} className="py-1 pr-2 text-left text-sm font-semibold text-sky-200">{name(t)}</button>
                {matrixIndustries.map((b) => {
                  const n = count(t, b);
                  return n ? <button key={b} type="button" aria-label={`${name(t)}, ${b}: ${n}`} onClick={() => go(b, t, "")}
                    className={`${cell} border-sky-800 bg-sky-950/70 text-sky-100 hover:border-sky-400`}>{n}</button>
                    : <span key={b} className={`${cell} border-neutral-800 text-neutral-700`} aria-hidden="true">·</span>;
                })}
              </Fragment>)}
            </div>
          </div>
          <p className="text-xs text-neutral-400">Liczba to liczba znalezionych komunikatów, a nie wielkość sprzedaży – jedna umowa może być warta więcej niż trzy inne.</p>
        </Details>}
        {missing.length > 0 && !supplier && <Details summary={`Spółki z katalogu bez potwierdzonego wpisu (${missing.length})`}>
          <p className="text-sm text-neutral-300">{missing.join(", ")}</p>
          <p className="text-xs text-neutral-400">Brak wpisu oznacza tylko, że nie znaleziono komunikatu z nazwanym odbiorcą spoza branży technologicznej – nie że takich odbiorców nie ma.</p>
        </Details>}
        <Src>Status podaje, co mówi źródło: zapowiedź, umowa, produkt w sprzedaży albo sama deklaracja dostawcy. Źródła rzadko podają wartość umów, dlatego aplikacja nie pokazuje wielkości przepływu ani nie ocenia wpływu na wyniki i kurs. <Link className="text-sky-400 underline" href="/powiazania/">Powiązania między spółkami</Link></Src>
      </>}
    </Page>
  );
}
