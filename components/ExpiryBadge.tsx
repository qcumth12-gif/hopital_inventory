import { CalendarClock } from "lucide-react";
import { expiryLabel, expiryState } from "@/lib/expiry";
import { bangkokDay } from "@/lib/thai-date";

/** A product's expiry: red once expired, amber within 30 days, plain otherwise; nothing with no date. */
export function ExpiryBadge({ expiryDate, today = bangkokDay(new Date()) }: { expiryDate?: string; today?: string }) {
  const state = expiryState(expiryDate, today);
  if (!state || !expiryDate) return null;
  return (
    <span className={`expiry-badge ${state}`}>
      <CalendarClock size={13} aria-hidden="true" /> {expiryLabel(expiryDate, today)}
    </span>
  );
}
