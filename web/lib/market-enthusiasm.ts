import type { RawCandle } from "./chart";
import type { WorldRow } from "./data";

export const companyScale = 5;

export function breadth(rows: WorldRow[]) {
  const withChange = rows.filter((row) => row.as_of && row.change_pct != null && Number.isFinite(row.change_pct));
  const day = withChange.map((row) => row.as_of).sort().at(-1);
  const values = withChange.filter((row) => row.as_of === day).map((row) => row.change_pct!);
  const rising = values.filter((value) => value > 0).length;
  const falling = values.filter((value) => value < 0).length;
  return { day, rising, falling, flat: values.length - rising - falling, count: values.length,
    value: values.length ? (rising - falling) / values.length * 100 : null };
}

export function reactionAfterDay(candles: RawCandle[], eventDay: string, today: string) {
  // Dzienna świeca z dzisiaj może nadal powstawać. Przy dacie bez godziny użyj kolejnej sesji.
  const closed = candles.filter((row) => typeof row[0] === "string" && row[0] < today &&
    Number.isFinite(row[4]) && row[4] > 0);
  const after = closed.findIndex(([date]) => date > eventDay);
  if (after < 1) return null;
  const before = closed[after - 1];
  const next = closed[after];
  // Odrzuć okno, które przecina długą lukę w danych.
  if (Date.parse(String(next[0])) - Date.parse(String(before[0])) > 7 * 86400e3) return null;
  return { from: String(before[0]), to: String(next[0]), value: (next[4] / before[4] - 1) * 100 };
}
