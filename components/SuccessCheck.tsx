"use client";

import { useEffect } from "react";

const MESSAGES: Record<string, string> = {
  withdrawStock: "เบิกของสำเร็จ",
  receiveStock: "รับของเข้าคลังสำเร็จ",
  createProduct: "เพิ่มสินค้าสำเร็จ",
  deleteProduct: "ลบสินค้าสำเร็จ",
  updateProduct: "บันทึกการแก้ไขสำเร็จ",
};

export const successMessage = (action: string): string | undefined => MESSAGES[action];

/** A short animated tick that confirms a completed action, then closes itself. */
export function SuccessCheck({ message, detail, onDone }: { message: string; detail?: string; onDone(): void }) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 1500);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <div className="success-check" role="status" aria-live="polite" onClick={onDone}>
      <div className="success-check-card">
        <svg viewBox="0 0 52 52" aria-hidden="true">
          <circle className="success-check-circle" cx="26" cy="26" r="24" />
          <path className="success-check-tick" d="M15 27 l7.5 7.5 L37.5 19" />
        </svg>
        <strong>{message}</strong>
        {detail && <span>{detail}</span>}
      </div>
    </div>
  );
}
