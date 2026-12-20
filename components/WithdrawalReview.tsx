"use client";

import { CheckCheck, CircleCheck, Clock, ImageOff, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ExpiryBadge } from "./ExpiryBadge";

export type Withdrawal = {
  transactionId: string; timestamp: string; productName: string; sku: string; unit: string; quantity: number;
  reference: string; operator: string; photoUrl?: string; expiryDate?: string; acknowledgedAt?: string; acknowledgedBy?: string;
};

const when = (iso: string) => new Date(iso).toLocaleString("th-TH", {
  day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok",
});

/**
 * Admin review of withdrawals: who took what, with the photo of the expiry date on the box.
 * Waiting ones come first; tap a photo to see it large, then press "รับทราบ".
 */
export function WithdrawalReview({ rows, busy, onAcknowledge }: { rows: Withdrawal[]; busy: boolean; onAcknowledge(ids: string[]): void }) {
  const [tab, setTab] = useState<"pending" | "done">("pending");
  const [open, setOpen] = useState<Withdrawal>();
  const pending = rows.filter((r) => !r.acknowledgedAt);
  const shown = tab === "pending" ? pending : rows.filter((r) => r.acknowledgedAt);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(undefined); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="withdrawal-review">
      <div className="review-head">
        <div className="picker-chips" role="group" aria-label="สถานะ">
          <button type="button" aria-pressed={tab === "pending"} onClick={() => setTab("pending")}>รอรับทราบ ({pending.length})</button>
          <button type="button" aria-pressed={tab === "done"} onClick={() => setTab("done")}>รับทราบแล้ว ({rows.length - pending.length})</button>
        </div>
        {tab === "pending" && pending.length > 1 && (
          <button type="button" className="button ghost" disabled={busy}
            onClick={() => { if (window.confirm(`รับทราบการเบิกทั้งหมด ${pending.length} รายการ?`)) onAcknowledge(pending.map((r) => r.transactionId)); }}>
            <CheckCheck size={17} aria-hidden="true" /> รับทราบทั้งหมด
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="empty-note">{tab === "pending" ? "ไม่มีรายการรอรับทราบ ✅" : "ยังไม่มีรายการที่รับทราบแล้ว"}</p>
      ) : (
        <ul className="review-list" aria-label={tab === "pending" ? "การเบิกที่รอรับทราบ" : "การเบิกที่รับทราบแล้ว"}>
          {shown.map((r) => (
            <li key={r.transactionId} className={r.acknowledgedAt ? "is-done" : undefined}>
              <button type="button" className="review-photo" aria-label={`ดูรูปวันหมดอายุ ${r.productName}`} disabled={!r.photoUrl} onClick={() => setOpen(r)}>
                {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URL */}
                {r.photoUrl ? <img src={r.photoUrl} alt="" loading="lazy" /> : <ImageOff size={22} aria-hidden="true" />}
              </button>
              <div className="review-body">
                <strong>{r.productName}</strong>
                <span className="review-qty">เบิก {r.quantity} {r.unit}</span>
                <small>โดย <b>{r.operator || "ไม่ทราบชื่อ"}</b> · {when(r.timestamp)}{r.reference && <> · {r.reference}</>}</small>
                <ExpiryBadge expiryDate={r.expiryDate} />
                {r.acknowledgedAt && <small className="review-ack"><CircleCheck size={14} aria-hidden="true" /> รับทราบโดย {r.acknowledgedBy || "-"} · {when(r.acknowledgedAt)}</small>}
              </div>
              {!r.acknowledgedAt && (
                <button type="button" className="button primary review-ok" disabled={busy} onClick={() => onAcknowledge([r.transactionId])}>
                  รับทราบ ✅
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {open && (
        <div className="photo-viewer" role="dialog" aria-modal="true" aria-label={`รูปวันหมดอายุ ${open.productName}`} onClick={() => setOpen(undefined)}>
          <figure className="photo-viewer-card review-viewer" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="photo-viewer-close" aria-label="ปิด" onClick={() => setOpen(undefined)}><X size={18} /></button>
            {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URL */}
            <img src={open.photoUrl} alt={`วันหมดอายุบนกล่อง ${open.productName}`} />
            <figcaption>
              <span><strong>{open.productName}</strong> เบิก {open.quantity} {open.unit}<br />
                <small><Clock size={13} aria-hidden="true" /> {open.operator} · {when(open.timestamp)}</small></span>
              {!open.acknowledgedAt && (
                <button type="button" className="button primary" disabled={busy}
                  onClick={() => { onAcknowledge([open.transactionId]); setOpen(undefined); }}>รับทราบ ✅</button>
              )}
            </figcaption>
          </figure>
        </div>
      )}
    </div>
  );
}
