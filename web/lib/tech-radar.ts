import { useTechRadar as useRegistry } from "@/lib/techradar";

export type TechCompany = { name: string; sector: string; country?: string; region?: string; observed: boolean };
export type FocusKind = "agreement" | "relationship" | "talks" | "statement" | "report" | "regulation";
export type PublicationKind = "news" | "company" | "industry" | "bank" | "event";
export type Publication = {
  id: string;
  kind: PublicationKind;
  title: string;
  url: string;
  source: string;
  original?: boolean;
  focus_kind?: FocusKind;
  references?: { source: string; url: string }[];
  published_at: string | null;
  scheduled_at: string | null;
  status: string;
  companies: string[];
  sectors: string[];
  detail: string;
  history: boolean;
};

export type Relationship = {
  id: string;
  from: string;
  to: string;
  also?: string[];
  topics?: string[];
  label: string;
  type: string;
  status: string;
  detail: string;
  date: string;
  source: string;
  url: string;
  /** Kto komu płaci - tylko gdy wynika to z opisu umowy w źródle. */
  flow?: { payer: string; receiver: string };
  amount?: string | null;
};

const types: Record<string, PublicationKind> = {
  termin: "event", dokument: "company", raport_branzowy: "industry", research: "bank",
};
const earnings = /\b(reports?|announces?)\b.*\b(financial results|quarterly results|earnings)\b/i;

export function useTechRadar() {
  const { data, error } = useRegistry();
  return { error, data: data && {
    generated_at: data.generatedAt,
    retained_since: [warsawDay(data.coverageFrom), addDays(warsawDay(data.generatedAt), -data.keepDays)].sort().at(-1) || "",
    companies: data.companies,
    relationships: data.relationships || [],
    applications: data.applications || [],
    sources: data.sources,
    records: data.records.flatMap((item): Publication[] => {
      const first = item.sourceRefs.find((r) => r.role === "oryginał") ?? item.sourceRefs[0];
      if (!first?.url?.startsWith("https://")) return [];
      return [{
        id: item.id,
        kind: types[item.kind] || (item.kind === "komunikat" && earnings.test(item.title) ? "company" : "news"),
        title: item.title,
        url: first.url,
        source: first.publisher,
        original: first.role === "oryginał",
        references: item.sourceRefs.filter((r) => r !== first && r.url?.startsWith("https://"))
          .map((r) => ({ source: r.publisher, url: r.url })),
        published_at: item.publishedAt,
        scheduled_at: item.scheduledAt,
        status: item.status,
        focus_kind: item.focusKind || undefined,
        companies: item.entities.map((entity) => entity.id),
        sectors: item.topics.map((topic) => topic.name),
        detail: item.summary,
        history: item.history.length > 0,
      }];
    }),
  } };
}

const dateFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw", year: "numeric", month: "2-digit", day: "2-digit" });
const pretty = new Intl.DateTimeFormat("pl-PL", { dateStyle: "long", timeZone: "Europe/Warsaw" });
const withTime = new Intl.DateTimeFormat("pl-PL", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Warsaw" });

export function warsawDay(value = new Date().toISOString()) {
  return value.length === 10 ? value : dateFormat.format(new Date(value));
}

export function shownDate(value: string) {
  return value.length === 10 ? pretty.format(new Date(value + "T12:00:00Z")) : withTime.format(new Date(value));
}

export function addDays(day: string, days: number) {
  const offset = new Date(day + "T12:00:00Z");
  offset.setUTCDate(offset.getUTCDate() + days);
  return offset.toISOString().slice(0, 10);
}

export const publicationLabels: Record<PublicationKind, string> = {
  news: "Komunikat", company: "Raport spółki", industry: "Raport branżowy", bank: "Research banku", event: "Termin",
};
