"use client";
import type { Relationship, TechCompany } from "@/lib/tech-radar";

export function CompanyNetwork({ focus, rows, companies, onFocus }: {
  focus: string; rows: Relationship[]; companies: Record<string, TechCompany>; onFocus: (id: string) => void;
}) {
  const members = (row: Relationship) => [row.from, row.to, ...(row.also || [])];
  const related = rows.filter((row) => members(row).includes(focus));
  const neighbors = [...new Set(related.flatMap(members))].filter((id) => id !== focus);
  if (!neighbors.length) return null;
  const name = (id: string) => companies[id]?.name || id;
  const center = 352;
  const height = Math.max(220, neighbors.length * 52 + 30);
  const mid = height / 2;

  return (
    <section className="space-y-2 rounded-2xl border border-slate-700 bg-[#111c2c] px-3 py-3" aria-label="Sieć relacji biznesowych">
      <svg viewBox={`0 0 640 ${height}`} role="group" aria-label={`Mapa powiązań: ${name(focus)}`}
        className="mx-auto max-h-96 w-full text-slate-100">
        {neighbors.map((id, index) => {
          const y = 41 + index * 52;
          return <g key={id} role="button" tabIndex={0} aria-label={`Pokaż powiązania: ${name(id)}`}
            className="cursor-pointer focus:outline-none focus-visible:[&>rect]:stroke-white"
            onClick={() => onFocus(id)} onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onFocus(id); }
            }}>
            <path d={`M ${center - 46} ${mid} C 242 ${mid}, 245 ${y}, 204 ${y}`} fill="none" stroke="#7dd3fc" strokeWidth="2" opacity=".8" />
            <rect x="14" y={y - 19} width="190" height="38" rx="9" fill="#0d1728" stroke="#58728f" strokeWidth="2" />
            <text x="109" y={y + 6} textAnchor="middle" fill="#e2e8f0" fontSize="19">{name(id)}</text>
          </g>;
        })}
        <rect x={center - 46} y={mid - 24} width="260" height="48" rx="12" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="2" />
        <text x={center + 84} y={mid + 7} textAnchor="middle" fill="#f1f5f9" fontSize="22" fontWeight="650">{name(focus)}</text>
      </svg>
      <p className="px-2 text-xs text-slate-300">Linia oznacza wspólne wystąpienie w udokumentowanej relacji. Kierunek i rodzaj współpracy są w wierszach poniżej.</p>
    </section>
  );
}
