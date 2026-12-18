"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CompanyEnthusiasm } from "@/components/market-enthusiasm";
import { CompanyContext, ResearchQueue } from "@/components/company-facts";
import { Page } from "@/components/ui";
import roadmap from "@/lib/company-roadmap.json";
import { useData, useStored } from "@/lib/data";
import { journalDecisions, journalKey, type DecisionEntry } from "@/lib/decision-journal";
import { shownDate, useTechRadar } from "@/lib/tech-radar";

const steps = [
  ["Fakty", "Co nowego w spółce?"],
  ["Plany", "Co zapowiedziano i co już działa?"],
  ["Rynek", "Jak zachował się kurs?"],
  ["Teza", "Co potwierdzi lub podważy Twój wniosek?"],
  ["Decyzja", "Co robisz i kiedy sprawdzisz wynik?"],
] as const;
const action = "rounded-md border border-sky-800 bg-sky-950 px-3 py-1.5 text-sm text-sky-100 hover:border-sky-500 disabled:opacity-40";
const link = "text-sm text-sky-300 underline decoration-sky-300/50 underline-offset-2";
const frame = "calendar-panel px-3 py-2";
const emptyNote = { thesis: "", against: "", verify: "" };

export default function ProcessPage() {
  return <Suspense fallback={<Page title="Proces inwestora"><p>Ładowanie procesu…</p></Page>}><Process /></Suspense>;
}

function Process() {
  const requested = useSearchParams().get("t");
  const { data: tech } = useTechRadar();
  const { data } = useData();
  const [progress, setProgress] = useStored("proces-analizy", { ticker: "ANT", step: 0 });
  const [notes, setNotes] = useStored<Record<string, typeof emptyNote>>("proces-notatki", {});
  const [journal, setJournal] = useStored<DecisionEntry[]>(journalKey, []);
  const [selection, setSelection] = useState<{ ticker: string; step: number } | null>(null);
  const [decision, setDecision] = useState(journalDecisions[0]);
  const [saved, setSaved] = useState(false);
  const companies = tech?.companies || {};
  const ids = Object.keys(companies).sort((a, b) => companies[a].name.localeCompare(companies[b].name, "pl"));
  const current = selection || (requested ? { ticker: requested, step: 0 } : progress);
  const ticker = companies[current.ticker] ? current.ticker : ids[0] || current.ticker;
  const name = companies[ticker]?.name || ticker;
  const prices = (data?.world?.rows || []).filter((row) => !row.type);
  const quote = prices.find((row) => row.ticker === ticker);
  const step = Math.min(steps.length - 1, Math.max(0, current.step));
  const note = notes[ticker] || emptyNote;
  const selectStep = (id: string, index: number) => {
    const picked = { ticker: id, step: index };
    setSelection(picked);
    setProgress(picked);
    setSaved(false);
  };
  const path = (route: string) => `/${route}/?t=${encodeURIComponent(ticker)}`;
  const plans = roadmap.filter((row) => row.companies.includes(ticker)).sort((a, b) => b.announced.localeCompare(a.announced));
  const update = (key: keyof typeof note, value: string) => setNotes({ ...notes, [ticker]: { ...note, [key]: value } });

  return <Page title="Proces inwestora">
    {step === 0 && tech && <ResearchQueue records={tech.records} companies={companies} selected={ticker}
      onSelect={(id) => { selectStep(id, 0); setDecision(journalDecisions[0]); }} />}
    <div className={`${frame} space-y-2`}>
      <label className="flex items-center gap-2 text-sm">Spółka
        <select value={ticker} disabled={!ids.length} className="!w-auto min-w-0 max-w-full" onChange={(e) => {
          selectStep(e.target.value, 0); setDecision(journalDecisions[0]);
        }}>
          {!ids.length && <option value={ticker}>Ładowanie katalogu</option>}
          {ids.map((id) => <option key={id} value={id}>{companies[id].name}{!id.includes(":") && ` (${id})`}</option>)}
        </select>
      </label>
      <ol className="grid grid-cols-5 gap-1">
        {steps.map(([title], index) => <li key={title}>
          <button type="button" aria-current={index === step ? "step" : undefined} onClick={() => selectStep(ticker, index)}
            className="w-full rounded-md border border-slate-700 px-0.5 py-1 text-[11px] text-slate-200 aria-[current=step]:border-sky-400 aria-[current=step]:bg-sky-950 sm:text-sm">
            <span className="mr-1 tabular-nums text-sky-300">{index + 1}</span>{title}
          </button>
        </li>)}
      </ol>
    </div>

    <section className={`${frame} space-y-2`} aria-labelledby="process-step">
      <h2 id="process-step" className="text-base font-semibold">{steps[step][1]}</h2>
      {step === 0 && <>
        <CompanyContext key={ticker} ticker={ticker} quote={quote} records={tech?.records || []} embedded />
        <div className="flex flex-wrap gap-3"><Link className={link} href={path("kalendarz")}>Kalendarz spółki</Link>
          <Link className={link} href={path("powiazania")}>Powiązania</Link>
          <Link className={link} href="/trendy/">Trendy rynku</Link></div>
      </>}
      {step === 1 && <>
        {plans.length > 0 ? <ul className="divide-y divide-slate-700/70">
          {plans.slice(0, 3).map((row) => <li key={row.id} className="py-1 text-sm">
            {row.title} <span className="ml-1 text-xs text-slate-300">{row.target || shownDate(row.announced)}</span>
            <a className={`ml-2 ${link}`} href={row.url} target="_blank" rel="noreferrer">{row.source}</a>
          </li>)}
        </ul> : <p className="text-sm text-slate-300">Brak udokumentowanych pozycji w roadmapie {name}.</p>}
        <Link className={link} href={path("roadmapy")}>Pełna roadmapa i statusy</Link>
      </>}
      {step === 2 && <>
        <CompanyEnthusiasm name={name} quote={quote} prices={prices} />
        <div className="flex flex-wrap gap-3">
          {quote && <Link className={link} href={path("wykres")}>Otwórz wykres i porównaj</Link>}
          {ticker === "CBF.WA" && <a className={link} href="https://notowania.pb.pl/instrument/PLR220000018/cyberflks" target="_blank" rel="noreferrer">Notowania GPW · Puls Biznesu</a>}
          <Link className={link} href="/trendy/">Nastroje i zmienność rynku</Link>
        </div>
      </>}
      {step === 3 && <div className="space-y-2">
        {([["thesis", "Mój wniosek"], ["against", "Co może go podważyć?"], ["verify", "Co sprawdzę i kiedy?"]] as const)
          .map(([key, title]) => <label key={key} className="block text-sm">{title}
            <textarea rows={2} className="mt-1 block w-full rounded-md border border-slate-700 bg-[#0d1728] p-2"
              value={note[key]} onChange={(e) => update(key, e.target.value)} />
          </label>)}
      </div>}
      {step === 4 && <>
        {note.thesis ? <p className="whitespace-pre-wrap text-sm text-slate-200">{note.thesis}</p> :
          <p className="text-sm text-slate-300">Wpisz własny wniosek w kroku „Teza”, żeby zapisać decyzję.</p>}
        {note.verify && <p className="text-xs text-slate-300">Do sprawdzenia · {note.verify}</p>}
        <label className="flex flex-wrap items-center gap-2 text-sm">Moja decyzja
          <select className="!w-auto" value={decision} onChange={(e) => { setDecision(e.target.value); setSaved(false); }}>
            {journalDecisions.map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={action} disabled={saved || !note.thesis.trim()} onClick={() => {
            const now = new Date();
            setJournal([{ id: `proces-${now.getTime()}`, time: now.toISOString(), ticker, decision, thesis: note.thesis,
              price: 0, value: 0, against: note.against, invalidation: "", exitPlan: note.verify, emotion: "", checks: [] }, ...journal]);
            setSaved(true);
          }}>{saved ? "Zapisano w dzienniku" : "Zapisz w dzienniku"}</button>
          <Link className={link} href="/decyzja/#dziennik">Przejdź do dziennika</Link>
        </div>
      </>}
    </section>
    <div className="flex justify-between gap-2">
      {step > 0 ? <button type="button" className={action} onClick={() => selectStep(ticker, step - 1)}>Wstecz</button> : <span />}
      {step < steps.length - 1 && <button type="button" className={action} onClick={() => selectStep(ticker, step + 1)}>Dalej · {steps[step + 1][0]}</button>}
    </div>
  </Page>;
}
