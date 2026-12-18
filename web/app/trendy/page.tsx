"use client";
import Link from "next/link";
import { useState } from "react";
import { Page } from "@/components/ui";
import { num, pct, tone, useData, useStored } from "@/lib/data";
import { trends } from "@/lib/market-trends";
import { shownDate } from "@/lib/tech-radar";

const box = "rounded-xl border border-slate-700/80 bg-[#101b2c] px-3 py-2";
const link = "text-sky-300 underline decoration-sky-300/50 underline-offset-2";
const themes = [...new Set(trends.map((trend) => trend.sector))];
const blank = { subject: "cyber", horizon: "2030", thesis: "", evidence: "", invalidation: "" };

export default function TrendPage() {
  const { data } = useData();
  const [filter, setFilter] = useState("");
  const [draft, setDraft] = useStored("trendy-scenariusz", blank);
  const [scenarios, setScenarios] = useStored<(typeof blank & { id: string })[]>("trendy-zapisane", []);
  const [saved, setSaved] = useState(false);
  const bitcoin = data?.world?.rows.find((row) => row.ticker === "BTC-USD");
  const vix = data?.world?.rows.find((row) => row.ticker === "^VIX");
  const tab = (value: string) => {
    setFilter(value);
    const topic = trends.find((trend) => trend.sector === value);
    if (topic) { setSaved(false); setDraft({ ...draft, subject: topic.id }); }
  };
  return <Page title="Trendy rynku">
    <div className="flex flex-wrap gap-1" aria-label="Obszary rynku">
      {["", ...themes].map((theme) => <button key={theme} type="button" aria-pressed={filter === theme} onClick={() => tab(theme)}
        className="rounded-md border border-slate-700 px-2 py-1 text-xs aria-pressed:border-sky-400 aria-pressed:bg-sky-950">
        {theme || "Wszystkie"}
      </button>)}
    </div>
    {!filter && <section className={box}>
      <h2 className="font-semibold">Kontekst rynkowy</h2>
      <dl className="mt-1 grid grid-cols-2 gap-3 text-sm">
        <div><dt>Bitcoin</dt><dd className="font-semibold tabular-nums">{bitcoin ? `${num(bitcoin.price, 0)} USD` : "—"}
          {bitcoin && <span className={`ml-1 ${tone(bitcoin.change_pct)}`}>{pct(bitcoin.change_pct)}</span>}</dd>
          {bitcoin && <dd className="text-xs text-slate-300">{shownDate(bitcoin.as_of)}</dd>}</div>
        <div><dt>VIX · oczekiwana zmienność akcji USA</dt><dd className="font-semibold tabular-nums">{vix ? `${num(vix.price, 1)} pkt` : "—"}
          {vix && <span className={`ml-1 ${tone(vix.change_pct)}`}>{pct(vix.change_pct)}</span>}</dd>
          {vix && <dd className="text-xs text-slate-300">{shownDate(vix.as_of)}</dd>}</div>
      </dl>
      <p className="mt-1 text-xs text-slate-300">Bitcoin pokazuje cenę aktywa, a VIX oczekiwaną zmienność S&amp;P 500. Nastroje konsumentów pochodzą z osobnej ankiety. Notowania opóźnione · Yahoo Finance.</p>
    </section>}
    <section className={`${box} divide-y divide-slate-700/70`} aria-label="Raporty i wskaźniki">
      {trends.filter((item) => !filter || item.sector === filter).map((item) => {
        const last = item.values.at(-1)!;
        const max = Math.max(...item.values.map((point) => point.value));
        return <details key={item.id} className="py-1">
          <summary className="flex cursor-pointer list-none items-baseline justify-between gap-2 text-sm">
            <span className="font-medium">› {item.title}</span>
            <span className="shrink-0 text-xs tabular-nums text-sky-200">{num(last.value, item.unit === "szt." ? 0 : 1)} {item.unit} · {last.period}</span>
          </summary>
          <div className="space-y-2 py-2 text-sm">
            <ul className="space-y-1">
              {item.values.map((point) => <li key={point.period} className="grid grid-cols-[5.5rem_minmax(0,1fr)_5.5rem] items-center gap-2">
                <span className="text-xs text-slate-300">{point.period}</span>
                <span aria-hidden="true" className="block h-2 rounded-sm bg-slate-800">
                  <span className="block h-full rounded-sm bg-sky-400/80" style={{ width: `${point.value / max * 100}%` }} />
                </span>
                <span className="text-right text-xs tabular-nums">{num(point.value, item.unit === "szt." ? 0 : 1)} {item.unit}</span>
              </li>)}
            </ul>
            <p className="text-slate-200">{item.note}</p>
            <p className="text-sky-100">{item.question}</p>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
              <a className={link} href={item.url} target="_blank" rel="noreferrer">{item.source}</a>
              {item.companies?.map((row) => <Link className={link} href={`/roadmapy/?t=${encodeURIComponent(row.ticker)}`} key={row.ticker}>{row.name}</Link>)}
              <a href="#scenariusz" className={link} onClick={() => { setSaved(false); setDraft({ ...draft, subject: item.id }); }}>Zapisz hipotezę</a>
            </div>
          </div>
        </details>;
      })}
    </section>
    <section className={`${box} space-y-2`} id="scenariusz">
      <h2 className="font-semibold">Mój scenariusz rynkowy</h2>
      <div className="flex flex-wrap gap-2 text-sm">
        <label className="flex items-center gap-1">Trend <select className="!w-auto max-w-full" value={draft.subject}
          onChange={(e) => { setSaved(false); setDraft({ ...draft, subject: e.target.value }); }}>
          {trends.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}
        </select></label>
        <label className="flex items-center gap-1">Horyzont <input className="!w-20" inputMode="numeric" maxLength={8}
          value={draft.horizon} onChange={(e) => { setSaved(false); setDraft({ ...draft, horizon: e.target.value }); }} /></label>
      </div>
      {([["thesis", "Co według mnie się zmieni?"], ["evidence", "Jakie dane to potwierdzą?"], ["invalidation", "Co mnie przekona, że się mylę?"]] as const)
        .map(([key, title]) => <label key={key} className="block text-xs">{title}
          <textarea rows={2} className="mt-1 block w-full rounded-md border border-slate-700 bg-[#0d1728] p-2 text-sm" value={draft[key]}
            onChange={(e) => { setSaved(false); setDraft({ ...draft, [key]: e.target.value }); }} />
        </label>)}
      <button type="button" disabled={saved || !draft.thesis.trim()}
        className="rounded-md border border-sky-700 bg-sky-950 px-3 py-1 text-sm disabled:opacity-50" onClick={() => {
          setScenarios([{ ...draft, id: String(Date.now()) }, ...scenarios]); setSaved(true);
        }}>{saved ? "Zapisano na tym urządzeniu" : "Zapisz scenariusz"}</button>
      {scenarios.length > 0 && <ul className="divide-y divide-slate-700/70">{scenarios.map((item) => <li key={item.id}>
        <details className="py-1"><summary className="cursor-pointer text-sm">{trends.find((t) => t.id === item.subject)?.sector} · {item.horizon} · {item.thesis}</summary>
          {item.evidence && <p className="text-sm text-slate-300">Potwierdzenie · {item.evidence}</p>}
          {item.invalidation && <p className="text-sm text-slate-300">Warunek zmiany zdania · {item.invalidation}</p>}
        </details>
      </li>)}</ul>}
      <Link href="/proces/" className={`inline-block text-xs ${link}`}>Proces inwestora</Link>
    </section>
  </Page>;
}
