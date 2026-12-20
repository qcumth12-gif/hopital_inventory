"use client";

import { Camera, CircleCheck, ImagePlus } from "lucide-react";

/**
 * Take (or choose) the photo of the expiry date on the box that a withdrawal needs as evidence.
 * Shows the photo once taken, with a retake button.
 */
export function EvidenceCapture({ photo, busy, productName, onTake, onFile, compact = false }: {
  photo?: string; busy: boolean; productName: string; compact?: boolean;
  onTake(): void; onFile(file: File): void;
}) {
  return (
    <div className={`evidence-capture${photo ? " has-photo" : ""}${compact ? " compact" : ""}`}>
      {photo
        // eslint-disable-next-line @next/next/no-img-element -- local data URL
        ? <img src={`data:image/jpeg;base64,${photo}`} alt={`รูปวันหมดอายุ ${productName}`} />
        : !compact && <span className="evidence-need">ต้องถ่ายรูปวันหมดอายุข้างกล่องเป็นหลักฐานก่อนเบิก</span>}
      {photo && <span className="evidence-ok"><CircleCheck size={15} aria-hidden="true" /> มีรูปหลักฐานแล้ว</span>}
      <div className="evidence-actions">
        <button type="button" className={`button ${photo ? "ghost" : "primary"}`} disabled={busy} onClick={onTake}
          aria-label={`${photo ? "ถ่ายใหม่" : "ถ่ายรูปวันหมดอายุ"} ${productName}`}>
          <Camera size={16} aria-hidden="true" /> {photo ? "ถ่ายใหม่" : "ถ่ายรูปวันหมดอายุ"}
        </button>
        <label className="button ghost" title="เลือกรูปจากเครื่อง">
          <ImagePlus size={16} aria-hidden="true" /><span className="sr-only">เลือกรูปวันหมดอายุจากเครื่อง {productName}</span>
          <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (file) onFile(file);
          }} />
        </label>
      </div>
    </div>
  );
}
