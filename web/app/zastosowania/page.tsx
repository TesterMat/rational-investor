"use client";
import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { Card, Details, Page, Src } from "@/components/ui";
import { plDay, useTechRadar, type Application } from "@/lib/techradar";

const MONTHS = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"];
/** Data tak dokładna, jak podało źródło: dzień, miesiąc albo brak. */
const shown = (d: string | null) => !d ? "źródło bez daty" : d.length === 10 ? plDay(d) : d.length === 7 ? `${MONTHS[+d.slice(5) - 1]} ${d.slice(0, 4)}` : d;
const cell = "rounded-md border px-2 py-1 text-center text-sm tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400";

function Row({ a, supplier }: { a: Application; supplier: string }) {
  return (
    <li className="grid gap-x-3 gap-y-1 py-2.5 sm:grid-cols-[minmax(0,1fr)_1.25rem_minmax(0,1fr)]">
      <div>
        <Link href={`/powiazania/?t=${encodeURIComponent(a.supplier)}`} className="font-semibold text-sky-200">{supplier}</Link>
        <div className="text-sm text-neutral-200">{a.technology}</div>
      </div>
      <div className="hidden self-center text-neutral-500 sm:block" aria-hidden="true">→</div>
      <div>
        <div className="font-semibold"><span className="text-neutral-500 sm:hidden" aria-hidden="true">↳ </span>{a.user}</div>
        <div className="text-sm text-neutral-200">{a.use}</div>
      </div>
      <p className="flex flex-wrap gap-x-2 text-xs text-neutral-400 sm:col-span-3">
        <span className="text-sky-200">{a.status}</span>
        <span>{shown(a.date)}</span>
        <a className="text-sky-400 underline" href={a.url} target="_blank" rel="noopener noreferrer">{a.source} ↗</a>
      </p>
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
  const pick = (b: string, t: string) => go(b, t, sector);
  const all = data?.applications || [];
  const name = (id: string) => data?.companies?.[id]?.name || id;
  const sectorOf = (id: string) => data?.companies?.[id]?.sector || "Inne technologie";
  const sectors = [...new Set(Object.values(data?.companies || {}).map((c) => c.sector))].sort((x, y) => x.localeCompare(y));
  const rows = sector ? all.filter((a) => sectorOf(a.supplier) === sector) : all;
  const missing = Object.entries(data?.companies || {}).filter(([id, c]) => (!sector || c.sector === sector) && !all.some((a) => a.supplier === id))
    .map(([, c]) => c.name).sort((x, y) => x.localeCompare(y));
  const industries = [...new Set(rows.map((a) => a.industry))].sort((x, y) => rows.filter((a) => a.industry === y).length - rows.filter((a) => a.industry === x).length);
  const suppliers = [...new Set(rows.map((a) => a.supplier))].sort((x, y) => name(x).localeCompare(name(y)));
  const visible = rows.filter((a) => (!industry || a.industry === industry) && (!supplier || a.supplier === supplier));
  const count = (t: string, b: string) => rows.filter((a) => a.supplier === t && a.industry === b).length;

  return (
    <Page title="Gdzie trafia technologia" meta={<span className="text-xs text-neutral-400">{all.length ? `Stan wpisów: ${plDay(all[0].checkedAt)}` : ""}</span>}>
      <p className="text-sm text-neutral-300">Kto poza branżą technologiczną używa układów, platform i modeli AI – i do czego. Każdy wpis pochodzi z komunikatu dostawcy lub odbiorcy; lista obejmuje tylko to, co udało się potwierdzić w źródle, więc nie jest pełna.</p>
      {error && <p className="text-sm text-amber-300">Nie udało się wczytać danych.</p>}
      {all.length > 0 && <label className="flex flex-wrap items-center gap-2 text-sm">Sektor dostawcy
        <select value={sector} onChange={(e) => go("", "", e.target.value)} className="rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-sm text-neutral-100">
          <option value="">Wszystkie sektory ({all.length})</option>
          {sectors.map((x) => <option key={x} value={x}>{x} ({all.filter((a) => sectorOf(a.supplier) === x).length})</option>)}
        </select>
      </label>}
      {data && !rows.length && <p className="text-sm text-neutral-300">Brak zweryfikowanych danych{sector ? " dla tego sektora" : ""}.</p>}
      {rows.length > 0 && <>
        <Card title="Mapa: dostawca → branża">
          <div className="overflow-x-auto">
            <div className="grid min-w-max items-center gap-1.5 text-xs" style={{ gridTemplateColumns: `minmax(5.5rem,auto) repeat(${industries.length}, minmax(5.5rem,1fr))` }}>
              <span />
              {industries.map((b) => <button key={b} type="button" aria-pressed={industry === b && !supplier} onClick={() => pick(industry === b && !supplier ? "" : b, "")}
                className="px-1 py-1 text-center font-semibold text-neutral-300 hover:text-sky-200 aria-pressed:text-sky-300">{b}</button>)}
              {suppliers.map((t) => <Fragment key={t}>
                <button type="button" aria-pressed={supplier === t && !industry} onClick={() => pick("", supplier === t && !industry ? "" : t)}
                  className="py-1 pr-2 text-left text-sm font-semibold text-sky-200 aria-pressed:text-sky-300">{name(t)}</button>
                {industries.map((b) => {
                  const n = count(t, b);
                  const on = supplier === t && industry === b;
                  return n ? <button key={b} type="button" aria-pressed={on} aria-label={`${name(t)}, ${b}: ${n}`} onClick={() => pick(on ? "" : b, on ? "" : t)}
                    className={`${cell} ${on ? "border-sky-400 bg-sky-900 text-white" : "border-sky-800 bg-sky-950/70 text-sky-100 hover:border-sky-400"}`}>{n}</button>
                    : <span key={b} className={`${cell} border-neutral-800 text-neutral-700`} aria-hidden="true">·</span>;
                })}
              </Fragment>)}
            </div>
          </div>
          <Src>Liczba w polu to liczba potwierdzonych wpisów, nie wielkość sprzedaży. Kliknij pole, nazwę dostawcy albo branży, żeby zawęzić listę.</Src>
        </Card>
        {(industry || supplier) && <p className="text-sm">
          Filtr: <b>{[supplier && name(supplier), industry].filter(Boolean).join(" · ")}</b>{" "}
          <button type="button" className="text-sky-400 underline" onClick={() => pick("", "")}>pokaż wszystko</button>
        </p>}
        {industries.filter((b) => visible.some((a) => a.industry === b)).map((b) => (
          <Card key={b} title={b} right={<span className="text-xs text-neutral-400">{visible.filter((a) => a.industry === b).length}</span>}>
            <div className="hidden grid-cols-[minmax(0,1fr)_1.25rem_minmax(0,1fr)] gap-x-3 text-xs text-neutral-400 sm:grid"><span>Dostawca i technologia</span><span /><span>Odbiorca i zastosowanie</span></div>
            <ul className="divide-y divide-slate-700/60">
              {visible.filter((a) => a.industry === b).map((a) => <Row key={a.id} a={a} supplier={name(a.supplier)} />)}
            </ul>
          </Card>
        ))}
        {missing.length > 0 && <Details summary={`Spółki z katalogu bez potwierdzonego wpisu (${missing.length})`}>
          <p className="text-sm text-neutral-300">{missing.join(", ")}</p>
          <p className="text-xs text-neutral-400">Brak wpisu oznacza tylko, że nie znaleziono komunikatu z nazwanym odbiorcą spoza branży technologicznej – nie że takich odbiorców nie ma.</p>
        </Details>}
        <Src>Status podaje, co mówi źródło: zapowiedź, umowa, produkt w sprzedaży albo sama deklaracja dostawcy. Aplikacja nie ocenia wpływu tych wdrożeń na wyniki ani kurs spółek.</Src>
      </>}
    </Page>
  );
}
