"use client";

import { useEffect, useState } from "react";

/** Full-screen spinner while an action is saving; waits 150 ms so fast actions do not flash. */
export function BusyOverlay({ busy, message = "กำลังดำเนินการ กรุณารอสักครู่…" }: { busy: boolean; message?: string }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const timer = window.setTimeout(() => setShown(true), 150);
    return () => { window.clearTimeout(timer); setShown(false); };
  }, [busy]);
  if (!busy || !shown) return null;
  return (
    <div className="busy-overlay" role="status" aria-live="polite">
      <div className="busy-card">
        <span className="busy-spinner" aria-hidden="true"><i /><i /><i /></span>
        <strong>{message}</strong>
      </div>
    </div>
  );
}
