"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, CalendarDays } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { CalendarWidget, type CalendarRow } from "@/components/CalendarWidget";
import { bangkokDate } from "@/lib/calendar";
import { formatThaiDate } from "@/lib/thai-date";
import { NAV_LABELS } from "./SideNav";

async function loadMonth(month: string): Promise<CalendarRow[]> {
  const response = await fetch("/api/warehouse", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "listMonthMovements", month }),
  });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.code);
  return result.items;
}

function crumbs(pathname: string): string[] {
  const page = NAV_LABELS[pathname] ?? (pathname === "/login" ? "เข้าสู่ระบบ" : "");
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return ["ผู้ดูแลระบบ", page].filter(Boolean);
  return [page || "ภาพรวม"];
}

export function TopBar() {
  const pathname = usePathname();
  const [low, setLow] = useState(0);
  const [today, setToday] = useState("");
  const [calendar, setCalendar] = useState(false);
  const closeCalendar = useCallback(() => setCalendar(false), []);

  useEffect(() => {
    // Set after mount so the server and browser render the same HTML.
    queueMicrotask(() => setToday(formatThaiDate(new Date())));
    function onAlerts(event: Event) {
      const count = (event as CustomEvent<{ low?: number }>).detail?.low;
      if (typeof count === "number") setLow(count);
    }
    window.addEventListener("warehouse-alerts", onAlerts);
    return () => window.removeEventListener("warehouse-alerts", onAlerts);
  }, []);

  return (
    <div className="topbar-main">
      <nav aria-label="ตำแหน่งหน้า" className="breadcrumb">{crumbs(pathname).join(" › ")}</nav>
      {today && pathname !== "/login" && (
        <button type="button" className="topbar-date" aria-haspopup="dialog" title="เปิดปฏิทินรับเข้า / เบิกของ"
          onClick={() => setCalendar(true)}>
          <CalendarDays size={15} aria-hidden="true" /><span className="topbar-date-text">{today}</span>
        </button>
      )}
      {calendar && <CalendarWidget today={bangkokDate(new Date().toISOString())} load={loadMonth} onClose={closeCalendar} />}
      <Link href="/stock?status=low" className="topbar-bell" aria-label={low ? `แจ้งเตือน ${low} รายการ` : "แจ้งเตือน"}>
        <Bell size={20} aria-hidden="true" />
        {low > 0 && <span className="bell-badge" aria-hidden="true">{low > 99 ? "99+" : low}</span>}
      </Link>
    </div>
  );
}
