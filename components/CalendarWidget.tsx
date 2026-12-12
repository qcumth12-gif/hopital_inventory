"use client";

import { ArrowDownToLine, ArrowUpFromLine, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { bangkokDate, dayTotals, monthGrid, shiftMonth } from "@/lib/calendar";
import { monthLabel } from "@/lib/movement-history";

export type CalendarRow = { transactionId: string; timestamp: string; type: string; productName: string; quantity: number; unit: string };

const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const number = new Intl.NumberFormat("th-TH");
const dayLabel = (day: string) => `${Number(day.slice(8))} ${monthLabel(day.slice(0, 7))}`;
const time = (ts: string) => new Date(new Date(ts).getTime() + 7 * 3600e3).toISOString().slice(11, 16);

/** Month calendar of receiving (green) and withdrawing (blue). */
export function CalendarWidget({ today, load, onClose }: { today: string; load(month: string): Promise<CalendarRow[]>; onClose(): void }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const [rows, setRows] = useState<CalendarRow[]>();
  const [picked, setPicked] = useState(today);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    queueMicrotask(() => { if (live) { setRows(undefined); setFailed(false); } });
    load(month).then((r) => { if (live) setRows(r); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [month, load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const totals = useMemo(() => dayTotals(rows ?? []), [rows]);
  const monthIn = [...totals.values()].reduce((n, t) => n + t.in, 0);
  const monthOut = [...totals.values()].reduce((n, t) => n + t.out, 0);
  const dayRows = (rows ?? []).filter((r) => bangkokDate(r.timestamp) === picked)
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  function go(by: number) {
    const next = shiftMonth(month, by);
    setMonth(next);
    setPicked(next === today.slice(0, 7) ? today : `${next}-01`);
  }

  return (
    <div className="cal-backdrop" onClick={onClose}>
      <section className="cal-card" role="dialog" aria-modal="true" aria-label="ปฏิทินรับเข้า / เบิกของ" onClick={(e) => e.stopPropagation()}>
        <header className="cal-head">
          <button type="button" className="cal-nav" aria-label="เดือนก่อน" onClick={() => go(-1)}><ChevronLeft size={18} /></button>
          <h2>{monthLabel(month)}</h2>
          <button type="button" className="cal-nav" aria-label="เดือนถัดไป" onClick={() => go(1)}><ChevronRight size={18} /></button>
          <button type="button" className="cal-close" aria-label="ปิดปฏิทิน" onClick={onClose}><X size={18} /></button>
        </header>

        <div className="cal-legend">
          <span><i className="cal-dot in" /> รับเข้า <strong data-testid="cal-total-in">{number.format(monthIn)}</strong></span>
          <span><i className="cal-dot out" /> เบิก <strong data-testid="cal-total-out">{number.format(monthOut)}</strong></span>
        </div>

        <div className="cal-grid" aria-busy={!rows}>
          {WEEKDAYS.map((d) => <span key={d} className="cal-weekday" aria-hidden="true">{d}</span>)}
          {monthGrid(month).flat().map((day, i) => {
            if (!day) return <span key={`blank-${i}`} className="cal-blank" />;
            const t = totals.get(day);
            const parts = [t?.in ? `รับเข้า ${t.in}` : "", t?.out ? `เบิก ${t.out}` : ""].filter(Boolean).join(", ");
            return (
              <button key={day} type="button"
                className={`cal-day${day === today ? " today" : ""}${day === picked ? " picked" : ""}`}
                aria-label={`${dayLabel(day)}${parts ? `: ${parts}` : ""}`} aria-pressed={day === picked}
                onClick={() => setPicked(day)}>
                <span className="cal-num">{Number(day.slice(8))}</span>
                <span className="cal-marks">
                  {t?.in ? <span className="cal-mark in">+{t.in}</span> : null}
                  {t?.out ? <span className="cal-mark out">−{t.out}</span> : null}
                </span>
              </button>
            );
          })}
        </div>

        <div className="cal-day-detail">
          <h3>{dayLabel(picked)}</h3>
          {failed ? <p className="cal-empty">โหลดข้อมูลไม่สำเร็จ ลองเปิดใหม่อีกครั้ง</p>
            : !rows ? <p className="cal-empty">กำลังโหลด…</p>
            : dayRows.length ? (
              <ul aria-label={`รายการวันที่ ${dayLabel(picked)}`}>
                {dayRows.map((r) => (
                  <li key={r.transactionId} className={r.type === "OUT" ? "out" : "in"}>
                    {r.type === "OUT" ? <ArrowUpFromLine size={15} aria-hidden="true" /> : <ArrowDownToLine size={15} aria-hidden="true" />}
                    <span className="cal-item-name">{r.productName}</span>
                    <span className="cal-item-qty">{r.type === "OUT" ? "เบิก −" : "รับ +"}{number.format(r.quantity)} {r.unit}</span>
                    <time>{time(r.timestamp)}</time>
                  </li>
                ))}
              </ul>
            ) : <p className="cal-empty">ไม่มีการรับเข้าหรือเบิกในวันนี้</p>}
        </div>
      </section>
    </div>
  );
}
