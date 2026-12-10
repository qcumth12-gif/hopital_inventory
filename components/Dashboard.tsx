"use client";

import Link from "next/link";
import {
  ArrowDownToLine, ArrowUpFromLine, Bell, Boxes, ChevronRight, CircleAlert, ClipboardList, History, PackageCheck,
  PackageMinus, PackageX, ScanLine, Zap, type LucideIcon,
} from "lucide-react";
import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { STOCK_LABEL, stockState } from "@/lib/stock-status";
import type { DailyMovement } from "@/lib/movement-summary";

export type { DailyMovement };
export type DashboardProduct = {
  productId: string; sku: string; productName: string; baseUnit: string; quantity: number; minStock: number;
};
export type RecentMovement = { transactionId: string; timestamp: string; type?: string; productName: string; quantity: number };
export type DashboardProps = {
  products: DashboardProduct[]; daily: DailyMovement[]; monthIn: number; monthOut: number;
  recent: RecentMovement[]; isAdmin: boolean;
};

const number = new Intl.NumberFormat("th-TH");
const EMPTY = "ยังไม่มีรายการ";

function shortDate(date: string) {
  const [, month, day] = date.split("-");
  return `${day}/${month}`;
}
function longDate(date: string) {
  return new Date(`${date}T12:00:00+07:00`).toLocaleDateString("th-TH", {
    weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok",
  });
}
function dateTime(iso: string) {
  return new Date(iso).toLocaleString("th-TH", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok",
  });
}
// Round the axis top up to a 1/2/5 step so gridlines land on readable values.
function niceMax(value: number) {
  if (value <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((m) => m * power >= value / 4)! * power;
  return Math.ceil(value / step) * step;
}

export function Dashboard({ products, daily, monthIn, monthOut, recent, isAdmin }: DashboardProps) {
  const low = products.filter((p) => stockState(p) === "low").length;
  const tiles: { label: string; value: number; icon: LucideIcon; tone: string }[] = [
    { label: "สินค้าทั้งหมด", value: products.length, icon: Boxes, tone: "navy" },
    { label: "เบิกเดือนนี้", value: monthOut, icon: ArrowUpFromLine, tone: "blue" },
    { label: "รับเข้าเดือนนี้", value: monthIn, icon: ArrowDownToLine, tone: "teal" },
    { label: "สต็อกต่ำ", value: low, icon: CircleAlert, tone: low ? "coral" : "navy" },
  ];
  return (
    <div className="overview">
      <section className="kpi-row" aria-label="สรุป">
        {tiles.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="kpi" data-kpi>
            <span className={`kpi-icon ${tone}`}><Icon size={22} aria-hidden="true" /></span>
            <div><strong>{number.format(value)}</strong><small>{label}</small></div>
            {label === "สต็อกต่ำ" && low > 0 && <Link href="/stock?status=low" className="kpi-link">ดูเพิ่มเติม <ChevronRight size={14} /></Link>}
          </div>
        ))}
      </section>
      <div className="overview-grid">
        <MovementChart daily={daily} />
        <Alerts products={products} />
        <Recent recent={recent} isAdmin={isAdmin} />
        <Shortcuts isAdmin={isAdmin} />
      </div>
    </div>
  );
}

function Card({ title, icon: Icon, action, children, className = "" }: {
  title: string; icon: LucideIcon; action?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={`ov-card ${className}`} aria-label={title}>
      <header className="ov-head"><h2><Icon size={18} aria-hidden="true" />{title}</h2>{action}</header>
      <div className="ov-body">{children}</div>
    </section>
  );
}

function MovementChart({ daily }: { daily: DailyMovement[] }) {
  const [active, setActive] = useState<number>();
  const top = niceMax(Math.max(0, ...daily.flatMap((d) => [d.in, d.out])));
  const ticks = [top, (top * 3) / 4, top / 2, top / 4, 0];
  const n = daily.length;
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 50);
  const y = (v: number) => 100 - (v / top) * 100;
  const path = (key: "in" | "out") => daily.map((d, i) => `${i ? "L" : "M"}${x(i)},${y(d[key])}`).join(" ");
  const hovered = active === undefined ? undefined : daily[active];

  function pick(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setActive(Math.max(0, Math.min(n - 1, Math.round(((event.clientX - box.left) / box.width) * (n - 1)))));
  }
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight") setActive((a) => Math.min(n - 1, (a ?? -1) + 1));
    else if (event.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? n) - 1));
    else if (event.key === "Escape") setActive(undefined);
  }

  return (
    <Card title="สรุปการเคลื่อนไหวคลังสินค้า" icon={ScanLine} className="ov-chart"
      action={<span className="ov-chip">ช่วงเวลา: 30 วันล่าสุด</span>}>
      <ul className="chart-legend">
        <li><span className="swatch series-in" />รับเข้า</li>
        <li><span className="swatch series-out" />เบิกจ่าย</li>
      </ul>
      {!n ? <p className="ov-empty">{EMPTY}</p> : (
        <div className="line-chart">
          <div className="line-y">{ticks.map((t) => <span key={t}>{number.format(t)}</span>)}</div>
          <div className="line-plot" tabIndex={0} role="img"
            aria-label="กราฟรับเข้าและเบิกจ่ายรายวัน 30 วันล่าสุด ใช้ลูกศรซ้ายขวาเพื่อดูแต่ละวัน"
            onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setActive(undefined)}
            onKeyDown={keys} onBlur={() => setActive(undefined)}>
            {ticks.map((t) => <div key={t} className="line-grid" style={{ top: `${y(t)}%` }} />)}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path d={path("in")} className="line series-in-line" vectorEffect="non-scaling-stroke" />
              <path d={path("out")} className="line series-out-line" vectorEffect="non-scaling-stroke" />
            </svg>
            {hovered && <>
              <div className="line-cross" style={{ left: `${x(active!)}%` }} />
              <span className="line-dot series-in" style={{ left: `${x(active!)}%`, top: `${y(hovered.in)}%` }} />
              <span className="line-dot series-out" style={{ left: `${x(active!)}%`, top: `${y(hovered.out)}%` }} />
              <div className={`chart-tooltip ${active! > n / 2 ? "flip" : ""}`} style={{ left: `${x(active!)}%` }} role="status">
                <strong>{longDate(hovered.date)}</strong>
                <span><i className="swatch series-in" />รับเข้า {number.format(hovered.in)}</span>
                <span><i className="swatch series-out" />เบิกจ่าย {number.format(hovered.out)}</span>
              </div>
            </>}
          </div>
          <div className="line-x" aria-hidden="true">
            {daily.map((d, i) => (i % 5 === (n - 1) % 5 ? <span key={d.date} style={{ left: `${x(i)}%` }}>{shortDate(d.date)}</span> : null))}
          </div>
        </div>
      )}
      <table className="sr-only">
        <caption>รับเข้าและเบิกจ่ายรายวัน 30 วันล่าสุด</caption>
        <thead><tr><th>วันที่</th><th>รับเข้า</th><th>เบิกจ่าย</th></tr></thead>
        <tbody>{daily.map((d) => <tr key={d.date}><td>{longDate(d.date)}</td><td>{d.in}</td><td>{d.out}</td></tr>)}</tbody>
      </table>
    </Card>
  );
}

function Alerts({ products }: { products: DashboardProduct[] }) {
  const order = { low: 0, near: 1, ok: 2 };
  const items = products
    .map((p) => ({ ...p, state: stockState(p) }))
    .filter((p) => p.state !== "ok")
    .sort((a, b) => order[a.state] - order[b.state] || a.quantity / Math.max(1, a.minStock) - b.quantity / Math.max(1, b.minStock))
    .slice(0, 5);
  return (
    <Card title="แจ้งเตือนสำคัญ" icon={Bell} className="ov-alerts"
      action={<Link href="/stock?status=low" className="ov-more">ดูทั้งหมด <ChevronRight size={14} /></Link>}>
      {!items.length ? <p className="ov-empty">{products.length ? "สต็อกทุกรายการอยู่ในเกณฑ์ปกติ" : EMPTY}</p> : (
        <ul className="alert-list">
          {items.map((p) => (
            <li key={p.productId} className={`alert-item ${p.state}`}>
              <div>
                <strong>{p.productName}</strong>
                <small>เหลือ {number.format(p.quantity)} {p.baseUnit} · ขั้นต่ำ {number.format(p.minStock)}</small>
              </div>
              <span className={`stock-badge ${p.state}`}>
                {p.state === "low" ? <PackageX size={13} aria-hidden="true" /> : <CircleAlert size={13} aria-hidden="true" />}
                {STOCK_LABEL[p.state]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Recent({ recent, isAdmin }: { recent: RecentMovement[]; isAdmin: boolean }) {
  const type = (t?: string) => (t === "OUT" ? ["out", "เบิกจ่าย", "-"] : t === "ADJUST" ? ["adjust", "ปรับปรุง", "±"] : ["in", "รับเข้า", "+"]);
  return (
    <Card title="รายการล่าสุด" icon={History} className="ov-recent"
      action={isAdmin ? <Link href="/admin/transactions" className="ov-more">ดูทั้งหมด <ChevronRight size={14} /></Link> : undefined}>
      {!recent.length ? <p className="ov-empty">{EMPTY}</p> : (
        <div className="stock-table-wrap">
          <table className="stock-table recent-table">
            <thead><tr><th>วันที่ / เวลา</th><th>รายการ</th><th>ประเภท</th><th className="num">จำนวน</th></tr></thead>
            <tbody>
              {recent.map((m) => {
                const [cls, label, sign] = type(m.type);
                return (
                  <tr key={m.transactionId}>
                    <td className="recent-time">{dateTime(m.timestamp)}</td>
                    <td>{m.productName}</td>
                    <td><span className={`type-pill ${cls}`}>{label}</span></td>
                    <td className="num">{sign}{number.format(m.quantity)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function Shortcuts({ isAdmin }: { isAdmin: boolean }) {
  const links: { href: string; label: string; icon: LucideIcon }[] = [
    { href: "/checkout", label: "เบิกของ", icon: PackageMinus },
    { href: "/scan", label: "สแกนบาร์โค้ด", icon: ScanLine },
    { href: "/stock", label: "ยอดคงเหลือ", icon: Boxes },
    ...(isAdmin ? [
      { href: "/admin/receive", label: "รับเข้าคลัง", icon: PackageCheck },
      { href: "/admin/products", label: "จัดการสินค้า", icon: ClipboardList },
      { href: "/admin/transactions", label: "ประวัติ", icon: History },
    ] : []),
  ];
  return (
    <Card title="ทางลัด" icon={Zap} className="ov-shortcuts">
      <div className="shortcut-grid">
        {links.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="shortcut"><Icon size={24} aria-hidden="true" /><span>{label}</span></Link>
        ))}
      </div>
    </Card>
  );
}
