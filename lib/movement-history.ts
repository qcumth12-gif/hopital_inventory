/** One receive/withdraw line in the history page and its Excel export. */
export type HistoryRow = {
  transactionId: string; timestamp: string; type: string; productName: string; sku: string; unit: string;
  quantity: number; balanceAfter: number; reference: string; operator: string;
};

const MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];

/** "YYYY-MM" of the moment in Bangkok time. */
export function monthKey(timestamp: string): string {
  return new Date(new Date(timestamp).getTime() + 7 * 3600e3).toISOString().slice(0, 7);
}

export function monthLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  return `${MONTHS[month - 1]} ${year + 543}`;
}

export const monthsOf = (rows: HistoryRow[]) => [...new Set(rows.map((r) => monthKey(r.timestamp)))].sort().reverse();

export function monthTotals(rows: HistoryRow[]) {
  return rows.reduce((t, r) => ({
    in: t.in + (r.type === "IN" ? r.quantity : 0),
    out: t.out + (r.type === "OUT" ? r.quantity : 0),
    count: t.count + 1,
  }), { in: 0, out: 0, count: 0 });
}

export function filterMovements(rows: HistoryRow[], { month, type, query }: { month: string; type: string; query: string }) {
  const q = query.trim().toLowerCase();
  return rows.filter((r) => (!month || monthKey(r.timestamp) === month) && (!type || r.type === type) &&
    (!q || [r.productName, r.sku, r.reference, r.operator].some((v) => v.toLowerCase().includes(q))));
}

/** Date and time in Bangkok, Buddhist year: "11/12/2569 01:30". */
export function thaiDateTime(timestamp: string): string {
  const d = new Date(new Date(timestamp).getTime() + 7 * 3600e3);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear() + 543} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}
