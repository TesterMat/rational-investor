import type { RawCandle } from "./chart";
import { reactionAfterDay } from "./market-enthusiasm";
import { addDays, publicationLabels, warsawDay, type Publication, type TechCompany } from "./tech-radar";

const topics = {
  agreement: "Umowa",
  relationship: "Współpraca",
  talks: "Rozmowy",
  statement: "Wypowiedź",
  report: "Raport",
  regulation: "Regulacje",
};

export function factType(row: Publication): string {
  if (row.kind === "company") return row.focus_kind === "report" ? "Wyniki / raport spółki" : "Dokument spółki";
  if (row.kind === "bank") return "Analizy banków";
  return row.focus_kind ? topics[row.focus_kind] : publicationLabels[row.kind];
}

export function recentCompanyFacts(records: Publication[], ticker: string, today: string) {
  const cutoff = addDays(today, -30);
  return records.filter((row) => row.companies.includes(ticker) && row.kind !== "event" && row.published_at &&
    warsawDay(row.published_at) >= cutoff && warsawDay(row.published_at) <= today)
    .sort((a, b) => Date.parse(b.published_at!) - Date.parse(a.published_at!));
}

export function sessionForFacts(records: Publication[], candles: RawCandle[], today: string) {
  const reactions = new Map<string, NonNullable<ReturnType<typeof reactionAfterDay>>>();
  for (const row of records) {
    if (!row.published_at) continue;
    const reaction = reactionAfterDay(candles, warsawDay(row.published_at), today);
    if (reaction) reactions.set(row.id, reaction);
  }
  return reactions;
}

export function researchQueue(records: Publication[], companies: Record<string, TechCompany>, today: string) {
  const earliest = addDays(today, -6);
  const ahead = addDays(today, 3);
  const candidates = records.flatMap((row) => {
    const ticker = row.companies.find((id) => companies[id]);
    if (!ticker || !row.original) return [];
    if (row.kind === "event") {
      const date = row.scheduled_at && warsawDay(row.scheduled_at);
      if (!date || date < today || date > ahead || !["ogłoszony", "przesunięty"].includes(row.status)) return [];
      return [{ ticker, row, date, priority: date === today ? 1 : 3 }];
    }
    const date = row.published_at && warsawDay(row.published_at);
    if (!date || date < earliest || date > today) return [];
    const keyFact = row.kind === "company" || row.focus_kind === "agreement" || row.focus_kind === "relationship";
    const other = !keyFact && !["statement", "report"].includes(row.focus_kind || "");
    if (other && date !== today) return [];  // zwykły komunikat liczy się tylko w dniu publikacji
    const priority = date === today ? (keyFact ? 0 : 1) : date >= addDays(today, -1) ? (keyFact ? 2 : 4) : (keyFact ? 5 : 6);
    return [{ ticker, row, date, priority }];
  }).sort((a, b) => a.priority - b.priority ||
    (a.row.kind === "event" && b.row.kind === "event" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)) ||
    a.row.title.localeCompare(b.row.title, "pl"));

  const picked = new Map<string, typeof candidates[number]>();
  const sources = new Set<string>();
  for (const entry of candidates) {
    if (picked.has(entry.ticker) || sources.has(entry.row.url)) continue;
    picked.set(entry.ticker, entry);
    sources.add(entry.row.url);
    if (picked.size === 20) break;
  }
  return [...picked.values()];
}
