"use client";
import { useStored } from "@/lib/data";

const CHECKS = [
  "Rozumiem model biznesowy – umiem wyjaśnić, na czym firma zarabia.",
  "Zweryfikowałem instrument (ticker, giełda) i źródła informacji.",
  "Dane finansowe są aktualne (ostatni raport kwartalny).",
  "Wiem, ile moim zdaniem spółka jest warta i dlaczego.",
  "Sprawdziłem, ile zapasu zostaje przy obecnej cenie.",
  "Uwzględniłem politykę monetarną i stopy procentowe.",
  "Sprawdziłem lock-upy, emisje i zmiany indeksowe.",
  "Znam argumenty przeciwne mojemu wnioskowi.",
  "Uwzględniłem prowizje, spread i kurs walutowy.",
  "Nie działam pod wpływem FOMO ani paniki.",
  "Kwota mieści się w moich limitach.",
  "Wiem, co musiałoby się stać, żebym zmienił zdanie.",
];

/** Lista kontrolna przed decyzją. Zapisuje się tylko na tym urządzeniu. */
export function DecisionFilter() {
  const [checks, setChecks] = useStored<boolean[]>("decyzja-checks", CHECKS.map(() => false));
  const done = CHECKS.filter((_, i) => checks[i]).length;
  return <div>
    <p className="mb-1 text-xs text-slate-300">Nie chodzi o to, ile mądrych decyzji podejmiesz, tylko ilu głupich unikniesz. <b className="text-slate-100">{done}/{CHECKS.length}</b></p>
    <ul className="divide-y divide-slate-700/70">
      {CHECKS.map((text, i) => <li key={i}><label className="flex items-start gap-3 py-1.5 text-sm">
        <input type="checkbox" className="mt-1 !w-auto" checked={!!checks[i]}
          onChange={(e) => setChecks(CHECKS.map((_, j) => (j === i ? e.target.checked : !!checks[j])))} />{text}
      </label></li>)}
    </ul>
    <div className="mt-2 h-2 rounded-full bg-slate-700"><div className="h-2 rounded-full bg-sky-500" style={{ width: `${(done / CHECKS.length) * 100}%` }} /></div>
    <p className="mt-2 text-sm">{done === CHECKS.length
      ? "Wszystkie punkty sprawdzone. To nie gwarantuje zysku ani słuszności decyzji."
      : "Zostały niesprawdzone punkty. Brak transakcji jest pełnoprawną decyzją."}</p>
    <button type="button" className="mt-1 text-xs text-sky-300 underline" onClick={() => setChecks(CHECKS.map(() => false))}>Wyczyść</button>
  </div>;
}
