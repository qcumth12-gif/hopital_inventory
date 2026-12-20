"use client";

import { CalendarPlus, X } from "lucide-react";

export type LotRow = { expiryDate: string; quantity: string };

/**
 * Rows of "how many boxes, expiring when", e.g. 1 box on 12/12/2026 and 1 on 13/12/2026.
 * `total` is what the rows share; any amount not given a date is shown as "no expiry date".
 */
export function LotRows({ rows, onChange, total, unit, label = "วันหมดอายุ" }: {
  rows: LotRow[]; onChange(rows: LotRow[]): void; total: number; unit: string; label?: string;
}) {
  const counted = rows.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
  const left = total - counted;
  const set = (i: number, patch: Partial<LotRow>) => onChange(rows.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  return (
    <fieldset className="lot-rows">
      <legend>{label}</legend>
      {rows.map((row, i) => (
        <div className="lot-row" key={i}>
          <label><span className="sr-only">จำนวนชุดที่ {i + 1}</span>
            <input type="number" min="1" step="1" inputMode="numeric" aria-label={`จำนวนชุดที่ ${i + 1}`} value={row.quantity}
              onChange={(e) => set(i, { quantity: e.target.value })} />
          </label>
          <span className="lot-unit">{unit} หมด</span>
          <input type="date" aria-label={`วันหมดอายุชุดที่ ${i + 1}`} value={row.expiryDate} onChange={(e) => set(i, { expiryDate: e.target.value })} />
          <button type="button" className="lot-remove" aria-label={`ลบชุดที่ ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))}><X size={15} /></button>
        </div>
      ))}
      <div className="lot-foot">
        <button type="button" className="button ghost" disabled={left <= 0}
          onClick={() => onChange([...rows, { expiryDate: "", quantity: String(Math.max(1, left)) }])}>
          <CalendarPlus size={16} aria-hidden="true" /> เพิ่มวันหมดอายุอีกชุด
        </button>
        {left > 0 && rows.length > 0 && <small>ไม่ระบุวันหมดอายุ {left} {unit}</small>}
        {left < 0 && <small className="lot-over" role="alert">เกินจำนวน {-left} {unit}</small>}
      </div>
    </fieldset>
  );
}
