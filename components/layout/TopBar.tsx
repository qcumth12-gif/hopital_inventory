"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, CalendarClock, CalendarDays, PackageX } from "lucide-react";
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
  const [expiring, setExpiring] = useState(0);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [today, setToday] = useState("");
  const [calendar, setCalendar] = useState(false);
  const closeCalendar = useCallback(() => setCalendar(false), []);

  useEffect(() => {
    // Set after mount so the server and browser render the same HTML.
    queueMicrotask(() => setToday(formatThaiDate(new Date())));
    function onAlerts(event: Event) {
      const detail = (event as CustomEvent<{ low?: number; expiring?: number }>).detail;
      if (typeof detail?.low === "number") setLow(detail.low);
      if (typeof detail?.expiring === "number") setExpiring(detail.expiring);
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
      <div className="topbar-alerts">
        <button type="button" className="topbar-bell" aria-haspopup="menu" aria-expanded={alertsOpen}
          aria-label={low + expiring ? `แจ้งเตือน ${low + expiring} รายการ` : "แจ้งเตือน"} onClick={() => setAlertsOpen((v) => !v)}>
          <Bell size={20} aria-hidden="true" />
          {low + expiring > 0 && <span className="bell-badge" aria-hidden="true">{low + expiring > 99 ? "99+" : low + expiring}</span>}
        </button>
        {alertsOpen && <>
          <div className="alerts-backdrop" onClick={() => setAlertsOpen(false)} />
          <div className="alerts-menu" role="menu" aria-label="แจ้งเตือน">
            <Link role="menuitem" href="/stock?status=expiring" onClick={() => setAlertsOpen(false)} className={expiring ? "has-alert" : undefined}>
              <CalendarClock size={18} aria-hidden="true" /><span>ใกล้หมดอายุ / หมดอายุ<small>ภายใน 3 เดือน</small></span><b>{expiring}</b>
            </Link>
            <Link role="menuitem" href="/stock?status=low" onClick={() => setAlertsOpen(false)} className={low ? "has-alert" : undefined}>
              <PackageX size={18} aria-hidden="true" /><span>สต็อกต่ำ<small>ต่ำกว่ายอดขั้นต่ำ</small></span><b>{low}</b>
            </Link>
          </div>
        </>}
      </div>
    </div>
  );
}
