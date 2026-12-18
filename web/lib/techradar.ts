"use client";
import { useJson } from "@/lib/data";
import type { FocusKind, Relationship, TechCompany } from "@/lib/tech-radar";

export type SourceRef = { publisher: string; document: string; url: string; role: string; access: string; checkedAt: string };
export type TechRecord = {
  id: string; kind: string; title: string; summary: string;
  entities: { id: string; name: string; basis: string }[]; topics: { name: string; basis: string }[];
  focusKind?: FocusKind | "" | null;
  publishedAt: string | null; scheduledAt: string | null; status: string; period: string | null;
  sourceRefs: SourceRef[]; relatedIds: string[]; primaryId: string | null; updatedAt: string;
  history: { at: string; field: string; was: string | null }[];
};
export type TechSource = { id: string; publisher: string; kind: string; url: string; okAt?: string | null; count?: number | null; error?: string | null; errorAt?: string | null };
export type RegistryRow = { group: string; publisher: string; url?: string | null; frequency: string; frequencyBasis: string; access: string };
export type Application = {
  id: string; supplier: string; technology: string; industry: string; user: string; use: string; status: string;
  date: string | null; source: string; url: string; checkedAt: string;
};
export type TechRadar = {
  schema: number; generatedAt: string; coverageFrom: string; keepDays: number; kinds: Record<string, string>;
  companies?: Record<string, TechCompany>; relationships?: Relationship[]; applications?: Application[];
  sources: TechSource[]; registry: RegistryRow[]; records: TechRecord[];
};

export const useTechRadar = () => useJson<TechRadar>("tech-radar.json");

const DAY = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" });
/** Dzień kalendarzowy w Warszawie (RRRR-MM-DD) - niezależnie od strefy przeglądarki. */
export const warsawDay = (d: Date | string) => (typeof d === "string" && d.length === 10 ? d : DAY.format(typeof d === "string" ? new Date(d) : d));
export const addDays = (day: string, n: number) => { const d = new Date(day + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const plDay = (day: string) => `${day.slice(8, 10)}.${day.slice(5, 7)}.${day.slice(0, 4)}`;
/** Data z godziną w czasie polskim; sam dzień zostaje dniem (bez dopisywania godziny). */
export const when = (v: string | null) => {
  if (!v) return "data nieustalona";
  if (v.length === 10) return plDay(v);
  return new Date(v).toLocaleString("pl-PL", { timeZone: "Europe/Warsaw", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

/** Plik .ics: sam dzień = pozycja całodniowa bez alarmu; znana godzina = wydarzenie z przypomnieniem. */
export function termIcs(r: Pick<TechRecord, "id" | "title" | "status" | "scheduledAt"> & { sourceRefs: Pick<SourceRef, "publisher" | "url">[] }) {
  if (!r.scheduledAt || r.status === "odwołany") return;
  const esc = (s: string) => (s || "").replace(/[,;\\]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
  const stamp = (x: Date) => x.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const allDay = r.scheduledAt.length === 10;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//RationalInvestor//PL", "BEGIN:VEVENT", `UID:${r.id}@rational-investor`, `DTSTAMP:${stamp(new Date())}`];
  if (allDay) lines.push(`DTSTART;VALUE=DATE:${r.scheduledAt.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${addDays(r.scheduledAt, 1).replace(/-/g, "")}`);
  else { const d = new Date(r.scheduledAt); lines.push(`DTSTART:${stamp(d)}`, `DTEND:${stamp(new Date(d.getTime() + 3600e3))}`); }
  lines.push(`SUMMARY:${esc(r.title)}`, `DESCRIPTION:${esc(`${r.sourceRefs[0]?.publisher || ""}\n${r.sourceRefs[0]?.url || ""}`)}`);
  if (!allDay) lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(r.title)}`, "TRIGGER:-PT60M", "END:VALARM");
  lines.push("END:VEVENT", "END:VCALENDAR");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
  a.download = "termin.ics";
  a.click();
}
