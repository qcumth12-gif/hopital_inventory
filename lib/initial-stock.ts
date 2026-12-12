/** The quantity typed into "จำนวนที่รับเข้า" on the add-product form: a whole number ≥ 1, or 0 for none. */
export function initialStock(value: unknown): number {
  const n = Number(typeof value === "string" ? value.trim() : value);
  return Number.isInteger(n) && n >= 1 ? n : 0;
}
