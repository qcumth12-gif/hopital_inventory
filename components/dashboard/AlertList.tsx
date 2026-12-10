import Link from "next/link";
import { Bell, ChevronRight, Package } from "lucide-react";
import { STOCK_LABEL, stockState } from "@/lib/stock-status";
import { Card } from "./Card";
import { EMPTY, number, type DashboardProduct } from "./types";

const ORDER = { low: 0, near: 1, ok: 2 };
const NOTE = { low: " (ต่ำกว่าค่าต่ำสุด)", near: " (ใกล้หมด)", ok: "" };

export function AlertList({ products }: { products: DashboardProduct[] }) {
  // Worst first; fewer than 3 problems are filled up with the lowest normal items, as in the mockup.
  const items = products
    .map((p) => ({ ...p, state: stockState(p), ratio: p.quantity / Math.max(1, p.minStock) }))
    .sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.ratio - b.ratio)
    .slice(0, 3);
  return (
    <Card title="แจ้งเตือนสำคัญ" icon={Bell} className="ov-alerts"
      action={<Link href="/stock?status=low" className="ov-more">ดูทั้งหมด <ChevronRight size={14} aria-hidden="true" /></Link>}>
      {!items.length ? <p className="ov-empty">{EMPTY}</p> : (
        <ul className="alert-list">
          {items.map((p) => (
            <li key={p.productId} className={`alert-item ${p.state}`}>
              <span className="alert-thumb" aria-hidden="true"><Package size={22} /></span>
              <div className="alert-text">
                <strong>{p.productName}</strong>
                <small>เหลือ {number.format(p.quantity)} {p.baseUnit}{NOTE[p.state]}</small>
              </div>
              <span className={`stock-badge ${p.state}`}>{STOCK_LABEL[p.state]}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
