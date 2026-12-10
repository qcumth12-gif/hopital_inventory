import Link from "next/link";
import { ChevronRight, ClipboardList } from "lucide-react";
import { Card } from "./Card";
import { EMPTY, number, type RecentMovement } from "./types";

const KINDS = {
  IN: { cls: "in", pill: "รับเข้า", verb: "รับเข้าคลัง", sign: "+" },
  OUT: { cls: "out", pill: "เบิกจ่าย", verb: "เบิกของ", sign: "-" },
  ADJUST: { cls: "adjust", pill: "ปรับปรุง", verb: "ปรับปรุงสต็อก", sign: "±" },
} as const;

function dateTime(iso: string) {
  return new Date(iso).toLocaleString("th-TH", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Bangkok",
  });
}

export function RecentTable({ recent, isAdmin }: { recent: RecentMovement[]; isAdmin: boolean }) {
  return (
    <Card title="รายการล่าสุด" icon={ClipboardList} className="ov-recent"
      action={isAdmin ? <Link href="/admin/transactions" className="ov-more">ดูทั้งหมด <ChevronRight size={14} aria-hidden="true" /></Link> : undefined}>
      {!recent.length ? <p className="ov-empty">{EMPTY}</p> : (
        <div className="stock-table-wrap">
          <table className="stock-table recent-table">
            <thead><tr><th>วันที่ / เวลา</th><th>รายการ</th><th>ประเภท</th><th className="num">จำนวน</th><th>ผู้ดำเนินการ</th></tr></thead>
            <tbody>
              {recent.map((m) => {
                const kind = KINDS[m.type as keyof typeof KINDS] ?? KINDS.IN;
                return (
                  <tr key={m.transactionId}>
                    <td className="recent-time">{dateTime(m.timestamp)}</td>
                    <td>{kind.verb} : {m.productName}<small className="recent-sub" aria-hidden="true">{dateTime(m.timestamp)}</small></td>
                    <td><span className={`type-pill ${kind.cls}`}>{kind.pill}</span></td>
                    <td className="num">{kind.sign}{number.format(m.quantity)}{m.unit ? ` ${m.unit}` : ""}</td>
                    <td>{m.operator || "-"}</td>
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
