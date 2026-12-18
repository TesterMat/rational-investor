"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { plTime, useData } from "@/lib/data";

export function Card({ title, children, right }: { title?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="calendar-panel px-3 py-2.5">
      {title && (
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-neutral-100">{title}</h2>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub, cls = "" }: { label: string; value: ReactNode; sub?: ReactNode; cls?: string }) {
  return (
    <div>
      <div className="text-xs text-neutral-400">{label}</div>
      <div className={`text-xl font-semibold tabular-nums ${cls}`}>{value}</div>
      {sub && <div className="text-xs tabular-nums">{sub}</div>}
    </div>
  );
}

export function Src({ children }: { children: ReactNode }) {
  return <span className="text-[11px] text-neutral-500">{children}</span>;
}

export function Badge({ children, kind = "neutral" }: { children: ReactNode; kind?: "ok" | "warn" | "bad" | "neutral" }) {
  const c = { ok: "bg-emerald-900/50 text-emerald-300", warn: "bg-amber-900/50 text-amber-300",
    bad: "bg-red-900/50 text-red-300", neutral: "bg-neutral-800 text-neutral-300" }[kind];
  return <span className={`rounded-full px-2 py-0.5 text-[11px] ${c}`}>{children}</span>;
}

export const NoData = ({ what = "" }: { what?: string }) => (
  <p className="text-sm text-neutral-400">Brak zweryfikowanych danych{what ? `: ${what}` : ""}.</p>
);

export function Details({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group mt-2">
      <summary className="cursor-pointer text-sm text-sky-400">{summary}</summary>
      <div className="mt-2 space-y-2 text-sm text-neutral-300">{children}</div>
    </details>
  );
}

const GROUPS = [
  ["Dziś", [["/", "Rynek dziś"], ["/swiat/", "Świat i regiony"]]],
  ["Spółki", [["/proces/", "Proces"], ["/wykres/", "Wykresy"], ["/powiazania/", "Powiązania"], ["/roadmapy/", "Roadmapy"], ["/zastosowania/", "Zastosowania"]]],
  ["Wydarzenia", [["/publikacje/", "Publikacje"], ["/kalendarz/", "Kalendarz"], ["/radar/", "Radar wypowiedzi"]]],
  ["Tematy", [["/trendy/", "Trendy"], ["/handel/", "Handel i regulacje"]]],
] as const;

/** Cztery wejścia: Dziś, Spółki, Wydarzenia, Tematy. Komputer: stała kolumna. Telefon: zwarta belka i podstrony aktywnej grupy nad nią. */
export function Nav() {
  const path = usePathname();
  const clean = (path || "/").replace(/\/$/, "") || "/";
  const isActive = (href: string) => clean === (href.replace(/\/$/, "") || "/") || (href === "/kalendarz/" && clean === "/terminy");
  const current = GROUPS.find(([, tabs]) => tabs.some(([href]) => isActive(href))) || GROUPS[0];
  const item = "flex min-h-9 items-center rounded-md px-2 text-[13px]";
  return (
    <nav aria-label="Nawigacja" className="fixed inset-x-0 bottom-0 z-20 border-t border-neutral-800 bg-neutral-950/95 backdrop-blur md:inset-y-0 md:left-0 md:right-auto md:w-48 md:overflow-y-auto md:border-r md:border-t-0 md:px-2 md:py-3">
      <div className="hidden px-2 md:block">
        <div className="text-base font-extrabold tracking-wide">RATIONAL <span className="text-sky-400">INVESTOR</span></div>
      </div>
      <div className="hidden md:block">
        {GROUPS.map(([group, tabs]) => (
          <div key={group}>
            <div className="px-2 pb-0.5 pt-4 text-[10px] uppercase tracking-widest text-neutral-500">{group}</div>
            <ul>
              {tabs.map(([href, label]) => <li key={href}>
                <Link href={href} aria-current={isActive(href) ? "page" : undefined}
                  className={`${item} ${isActive(href) ? "bg-neutral-800 text-sky-300" : "text-neutral-300 hover:bg-neutral-800/60"}`}>{label}</Link>
              </li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="md:hidden">
        {current[1].length > 1 && <ul className="flex gap-1 overflow-x-auto border-b border-neutral-800 px-2 py-1" aria-label={`Podstrony: ${current[0]}`}>
          {current[1].map(([href, label]) => <li key={href} className="shrink-0">
            <Link href={href} aria-current={isActive(href) ? "page" : undefined}
              className={`flex min-h-8 items-center whitespace-nowrap rounded-md px-2.5 text-xs ${isActive(href) ? "bg-neutral-800 text-sky-300" : "text-neutral-300"}`}>{label}</Link>
          </li>)}
        </ul>}
        <ul className="grid grid-cols-4 pb-[env(safe-area-inset-bottom)]">
          {GROUPS.map(([group, tabs]) => <li key={group}>
            <Link href={tabs[0][0]} aria-current={group === current[0] ? "true" : undefined}
              className={`flex min-h-11 items-center justify-center text-[13px] font-medium ${group === current[0] ? "text-sky-300" : "text-neutral-400"}`}>{group}</Link>
          </li>)}
        </ul>
      </div>
    </nav>
  );
}

export function Freshness() {
  const { data, error } = useData();
  if (error) return <Badge kind="bad">Brak danych ({error})</Badge>;
  if (!data?.meta) return <Badge>Ładowanie…</Badge>;
  const age = (Date.now() - new Date(data.meta.generated_at).getTime()) / 60000;
  return <Badge kind={age > 60 ? "warn" : "ok"}>Dane z {plTime(data.meta.generated_at)}{age > 60 ? " – nieaktualne" : ""}</Badge>;
}

export function Page({ title, children, meta }: { title: string; children: ReactNode; meta?: ReactNode }) {
  return (
    <main className="calendar-page">
      <header className="calendar-heading">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
        {meta ?? <Freshness />}
      </header>
      {children}
    </main>
  );
}
