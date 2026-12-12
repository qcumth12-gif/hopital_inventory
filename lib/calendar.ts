/** Month calendar helpers. Months are "YYYY-MM", days "YYYY-MM-DD", both in Bangkok time. */
const BANGKOK_MS = 7 * 3600e3;

export const bangkokDate = (timestamp: string) => new Date(new Date(timestamp).getTime() + BANGKOK_MS).toISOString().slice(0, 10);

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

/** Weeks (Sunday first) of day keys, with null for blank cells. */
export function monthGrid(month: string): (string | null)[][] {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array(first).fill(null);
  for (let d = 1; d <= days; d++) cells.push(`${month}-${String(d).padStart(2, "0")}`);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

/** UTC instants bounding a Bangkok month: from (inclusive) to (exclusive). */
export function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  return {
    from: new Date(Date.UTC(y, m - 1, 1) - BANGKOK_MS).toISOString(),
    to: new Date(Date.UTC(y, m, 1) - BANGKOK_MS).toISOString(),
  };
}

export type DayTotal = { in: number; out: number; inCount: number; outCount: number };

export function dayTotals(rows: { timestamp: string; type: string; quantity: number }[]): Map<string, DayTotal> {
  const map = new Map<string, DayTotal>();
  for (const r of rows) {
    const key = bangkokDate(r.timestamp);
    const t = map.get(key) ?? { in: 0, out: 0, inCount: 0, outCount: 0 };
    if (r.type === "OUT") { t.out += r.quantity; t.outCount++; } else { t.in += r.quantity; t.inCount++; }
    map.set(key, t);
  }
  return map;
}
