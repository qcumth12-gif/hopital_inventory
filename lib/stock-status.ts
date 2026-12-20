export type StockState = "ok" | "near" | "low";
/** Stock page filter: a stock level, or "expiring" (expired or within 3 months). */
export type StockFilter = StockState | "expiring";

export const STOCK_LABEL: Record<StockState, string> = { ok: "ปกติ", near: "ใกล้หมด", low: "ต่ำกว่าขั้นต่ำ" };

export function stockState({ quantity, minStock }: { quantity: number; minStock: number }): StockState {
  if (quantity <= 0 || quantity < minStock) return "low";
  if (quantity < minStock * 1.5) return "near";
  return "ok";
}
