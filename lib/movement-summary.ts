import { bangkokDay } from "./thai-date";

export type DailyMovement = { date: string; in: number; out: number };
type Row = { created_at: string; type: string; quantity: number };

/** Daily IN/OUT for the last `days` Bangkok days, plus totals for the current Bangkok month. ADJUST is excluded. */
export function summarizeMovements(rows: Row[], now: Date, days: number) {
  const daily: DailyMovement[] = [];
  for (let back = days - 1; back >= 0; back--) {
    daily.push({ date: bangkokDay(new Date(now.getTime() - back * 86_400_000)), in: 0, out: 0 });
  }
  const byDate = new Map(daily.map((day) => [day.date, day]));
  const month = bangkokDay(now).slice(0, 7);
  let monthIn = 0;
  let monthOut = 0;
  for (const row of rows) {
    if (row.type !== "IN" && row.type !== "OUT") continue;
    const day = bangkokDay(new Date(row.created_at));
    const bucket = byDate.get(day);
    if (row.type === "IN") {
      if (bucket) bucket.in += row.quantity;
      if (day.startsWith(month)) monthIn += row.quantity;
    } else {
      if (bucket) bucket.out += row.quantity;
      if (day.startsWith(month)) monthOut += row.quantity;
    }
  }
  return { daily, monthIn, monthOut };
}
