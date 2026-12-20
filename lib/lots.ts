/** A batch of one product's stock with the same expiry date (undefined: no date recorded). */
export type Lot = { expiryDate?: string; quantity: number };

/** Which boxes to take for a withdrawal of `quantity`: earliest expiry first (FEFO), undated last. */
export function fefoPicks(lots: Lot[] | undefined, quantity: number): Lot[] {
  const order = [...(lots ?? [])].filter((lot) => lot.quantity > 0)
    .sort((a, b) => (a.expiryDate ?? "9999").localeCompare(b.expiryDate ?? "9999"));
  const picks: Lot[] = [];
  let left = Math.max(0, Math.floor(quantity));
  for (const lot of order) {
    if (left <= 0) break;
    const take = Math.min(left, lot.quantity);
    picks.push({ expiryDate: lot.expiryDate, quantity: take });
    left -= take;
  }
  return picks;
}

/** True when a product's stock has more than one expiry date, so picking the right box matters. */
export const hasSeveralDates = (lots: Lot[] | undefined) => new Set((lots ?? []).filter((l) => l.quantity > 0).map((l) => l.expiryDate ?? "")).size > 1;

/** Rows of a lot form → lots to send: drops empty rows, keeps whole numbers from 1. */
export function lotsFromRows(rows: { expiryDate: string; quantity: string | number }[]): { expiryDate: string; quantity: number }[] {
  return rows.map((row) => ({ expiryDate: row.expiryDate, quantity: Number(row.quantity) }))
    .filter((row) => Number.isInteger(row.quantity) && row.quantity >= 1);
}
