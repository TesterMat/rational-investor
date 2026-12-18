"use client";
import { useEffect, useRef } from "react";
import { ColorType, LineSeries, createChart, type UTCTimestamp } from "lightweight-charts";
import { chartFileStem, toBars, type RawCandle } from "@/lib/chart";
import { num, useJson } from "@/lib/data";

type ChartData = { source: string; currency: string; candles: RawCandle[] };

export function TechChart({ ticker, name, from, to }: { ticker: string; name: string; from: string; to: string }) {
  const box = useRef<HTMLDivElement>(null);
  const { data, error } = useJson<ChartData>(`charts/${chartFileStem(ticker)}.json`);
  const bars = data ? toBars(data.candles).filter((bar) => typeof bar.t === "string" && bar.t >= from && bar.t <= to) : [];
  const first = bars[0];
  const last = bars.at(-1);
  const change = first && last && first.c ? (last.c / first.c - 1) * 100 : null;

  useEffect(() => {
    if (!box.current || !data) return;
    const points = toBars(data.candles)
      .filter((bar) => typeof bar.t === "string" && bar.t >= from && bar.t <= to)
      .map((bar) => ({ time: (Date.parse(String(bar.t)) / 1000) as UTCTimestamp, value: bar.c }));
    if (points.length < 2) return;
    const chart = createChart(box.current, {
      height: 190, autoSize: true,
      layout: { background: { type: ColorType.Solid, color: "#14181f" }, textColor: "#b9b4a8" },
      grid: { horzLines: { color: "#262b34" }, vertLines: { color: "#1c2028" } },
      rightPriceScale: { minimumWidth: 68 },
      handleScroll: false, handleScale: false,
    });
    chart.addSeries(LineSeries, { color: "#d9c79a", lineWidth: 2, priceLineVisible: false }).setData(points);
    chart.timeScale().setVisibleRange({ from: (Date.parse(from) / 1000) as UTCTimestamp, to: (Date.parse(to) / 1000) as UTCTimestamp });
    return () => chart.remove();
  }, [data, from, to]);

  return (
    <section className="space-y-2" aria-label={`Wykres: ${name}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-semibold">{name}</h4>
        {last && <span className="text-sm text-slate-300">{num(last.c)} {data?.currency} · {change == null ? "—" : `${change > 0 ? "+" : ""}${num(change)}%`} w okresie</span>}
      </div>
      {(error || (data && bars.length < 2)) && <p className="text-sm text-slate-400">Brak wykresu w wybranym okresie.</p>}
      {!data && !error && <p className="text-sm text-slate-400">Ładowanie wykresu…</p>}
      {bars.length >= 2 && <div ref={box} aria-hidden="true" className="w-full overflow-hidden rounded-lg" />}
      {last && first && <p className="text-xs text-slate-400">{data?.source} · {String(first.t)} – {String(last.t)}</p>}
    </section>
  );
}
