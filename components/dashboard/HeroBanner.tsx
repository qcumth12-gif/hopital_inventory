"use client";

import { CalendarDays } from "lucide-react";
import { useEffect, useState } from "react";
import { formatThaiDate } from "@/lib/thai-date";

function clock(now: Date) {
  return now.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Bangkok" });
}

export function HeroBanner() {
  // Set after mount so the server and browser render the same HTML.
  const [now, setNow] = useState<Date>();
  useEffect(() => {
    queueMicrotask(() => setNow(new Date()));
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="hero" aria-label="ยินดีต้อนรับ">
      <div className="hero-text">
        <h1>ยินดีต้อนรับสู่ระบบคลังสินค้า</h1>
        <p>โรงพยาบาลมหาวชิราลงกรณธัญบุรี</p>
        <span className="hero-pill">
          <CalendarDays size={16} aria-hidden="true" />
          {now ? `${formatThaiDate(now)} | เวลา ${clock(now)} น.` : " "}
        </span>
      </div>
      <p className="hero-quote" aria-hidden="true">“ดูแลด้วยหัวใจ<br />เพื่อสุขภาพที่ดีกว่า”</p>
    </section>
  );
}
