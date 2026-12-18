import { shownDate, warsawDay } from "@/lib/tech-radar";

const clock = new Intl.DateTimeFormat("pl-PL", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" });

export function CalendarDate({ value, withTime = false }: { value: string; withTime?: boolean }) {
  const day = warsawDay(value);
  const short = `${day.slice(8)}.${day.slice(5, 7)}${day.slice(0, 4) !== warsawDay().slice(0, 4) ? `.${day.slice(2, 4)}` : ""}`;
  return <time dateTime={value} title={shownDate(value)} className="calendar-date whitespace-nowrap">
    <span aria-hidden="true">{short}</span>
    {withTime && value.length > 10 && <span aria-hidden="true" className="ml-1 block text-[11px] font-normal text-slate-400 sm:inline">
      {clock.format(new Date(value))}
    </span>}
    <span className="sr-only">{shownDate(value)}</span>
  </time>;
}
