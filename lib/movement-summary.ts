import { bangkokDay } from "./thai-date";

export type DailyMovement = { date: string; in: number; out: number };
type Row = { created_at: string; type: string; quantity: number };

/** Daily IN/OUT for the last `days` Bangkok days, this month's totals, and the previous month's totals
 *  over the same days (1st to today's date), for the month-over-month change. ADJUST is excluded. */
export function summarizeMovements(rows: Row[], now: Date, days: number) {
  const daily: DailyMovement[] = [];
  for (let back = days - 1; back >= 0; back--) {
    daily.push({ date: bangkokDay(new Date(now.getTime() - back * 86_400_000)), in: 0, out: 0 });
  }
  const byDate = new Map(daily.map((day) => [day.date, day]));
  const today = bangkokDay(now);
  const month = today.slice(0, 7);
  const dayOfMonth = Number(today.slice(8, 10));
  const [year, monthNumber] = month.split("-").map(Number);
  const prevMonth = monthNumber === 1 ? `${year - 1}-12` : `${year}-${String(monthNumber - 1).padStart(2, "0")}`;
  const totals = { monthIn: 0, monthOut: 0, prevMonthIn: 0, prevMonthOut: 0 };
  for (const row of rows) {
    if (row.type !== "IN" && row.type !== "OUT") continue;
    const day = bangkokDay(new Date(row.created_at));
    const bucket = byDate.get(day);
    const kind = row.type === "IN" ? "in" : "out";
    if (bucket) bucket[kind] += row.quantity;
    if (day.startsWith(month)) totals[kind === "in" ? "monthIn" : "monthOut"] += row.quantity;
    else if (day.startsWith(prevMonth) && Number(day.slice(8, 10)) <= dayOfMonth) {
      totals[kind === "in" ? "prevMonthIn" : "prevMonthOut"] += row.quantity;
    }
  }
  return { daily, ...totals };
}
