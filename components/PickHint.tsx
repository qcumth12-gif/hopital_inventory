import { PackageSearch, TriangleAlert } from "lucide-react";
import { expiryState, formatExpiry } from "@/lib/expiry";
import { fefoPicks, hasSeveralDates, type Lot } from "@/lib/lots";
import { bangkokDay } from "@/lib/thai-date";

/**
 * Tells the person withdrawing which boxes to take: the ones that expire first.
 * Shown when the stock has more than one expiry date, or when the box to take is expired / expiring.
 */
export function PickHint({ lots, quantity, unit, today = bangkokDay(new Date()) }: { lots?: Lot[]; quantity: number; unit: string; today?: string }) {
  const picks = fefoPicks(lots, quantity).filter((pick) => pick.quantity > 0);
  const dated = picks.filter((pick) => pick.expiryDate);
  if (!dated.length) return null;
  const worst = dated.map((pick) => expiryState(pick.expiryDate, today)).find((s) => s === "expired") ?? dated.map((pick) => expiryState(pick.expiryDate, today)).find((s) => s === "soon");
  if (!hasSeveralDates(lots) && !worst) return null;
  return (
    <div className={`pick-hint${worst ? ` ${worst}` : ""}`} role="note">
      {worst === "expired" ? <TriangleAlert size={16} aria-hidden="true" /> : <PackageSearch size={16} aria-hidden="true" />}
      <span>
        <strong>หยิบกล่องที่หมดอายุก่อน:</strong>{" "}
        {picks.map((pick, i) => (
          <span key={i} className="pick-item">{pick.quantity} {unit} {pick.expiryDate ? `หมด ${formatExpiry(pick.expiryDate)}` : "(ไม่ระบุวันหมดอายุ)"}{i < picks.length - 1 ? ", " : ""}</span>
        ))}
        {worst === "expired" && <em> · มีของหมดอายุแล้ว ตรวจก่อนใช้</em>}
      </span>
    </div>
  );
}
