/** Days before the expiry date when a product counts as "expiring soon". */
export const EXPIRY_SOON_DAYS = 30;

export type ExpiryState = "expired" | "soon" | "ok";

/** Whole days from `today` to `expiry` (both YYYY-MM-DD); negative once past. */
export function daysUntil(expiry: string, today: string): number {
  return Math.round((Date.parse(`${expiry}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

/** Expired (the day itself counts as expired), within 30 days, or fine; undefined with no date. */
export function expiryState(expiry: string | undefined, today: string): ExpiryState | undefined {
  if (!expiry) return undefined;
  const days = daysUntil(expiry, today);
  return days <= 0 ? "expired" : days <= EXPIRY_SOON_DAYS ? "soon" : "ok";
}

/** "31 มี.ค. 2570" */
export function formatExpiry(expiry: string): string {
  return new Date(`${expiry}T00:00:00Z`).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** Short Thai label for a badge: "หมดอายุแล้ว", "อีก 12 วันหมดอายุ" or the date. */
export function expiryLabel(expiry: string, today: string): string {
  const days = daysUntil(expiry, today);
  if (days <= 0) return "หมดอายุแล้ว";
  if (days <= EXPIRY_SOON_DAYS) return `อีก ${days} วันหมดอายุ`;
  return `หมดอายุ ${formatExpiry(expiry)}`;
}
