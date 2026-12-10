"use client";

import { ArrowDownToLine, ArrowUpFromLine, FileSpreadsheet, History, ListOrdered, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { filterMovements, monthKey, monthLabel, monthsOf, monthTotals, thaiDateTime, type HistoryRow } from "@/lib/movement-history";

const number = new Intl.NumberFormat("th-TH");

/** Receive / withdraw history, one month at a time, with Excel export. */
export function TransactionHistory({ rows, onExport }: { rows: HistoryRow[]; onExport(months: string[]): void }) {
  const months = useMemo(() => monthsOf(rows), [rows]);
  const [picked, setPicked] = useState("");
  const month = picked && months.includes(picked) ? picked : months[0] ?? "";
  const [type, setType] = useState("");
  const [query, setQuery] = useState("");
  const monthRows = useMemo(() => rows.filter((r) => monthKey(r.timestamp) === month), [rows, month]);
  const totals = monthTotals(monthRows);
  const visible = filterMovements(monthRows, { month: "", type, query });

  if (!rows.length) {
    return <div className="stock-empty"><History size={34} aria-hidden="true" /><strong>ยังไม่มีประวัติรับเข้า / เบิกออก</strong></div>;
  }

  return (
    <section className="history">
      <div className="history-toolbar">
        <label className="history-field">เดือน
          <select aria-label="เดือน" value={month} onChange={(e) => setPicked(e.target.value)}>
            {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </select>
        </label>
        <label className="history-field">ประเภท
          <select aria-label="ประเภท" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">ทั้งหมด</option><option value="IN">รับเข้า</option><option value="OUT">เบิกออก</option>
          </select>
        </label>
        <label className="stock-search history-search">
          <Search size={17} aria-hidden="true" />
          <input type="search" value={query} placeholder="ค้นหาสินค้า, SKU, เลขอ้างอิง, ผู้ทำรายการ" aria-label="ค้นหาประวัติ"
            onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="history-export">
          <button type="button" className="button primary" onClick={() => onExport([month])}>
            <FileSpreadsheet size={16} aria-hidden="true" /> Excel เดือนนี้
          </button>
          <button type="button" className="button ghost" onClick={() => onExport(months)}>
            <FileSpreadsheet size={16} aria-hidden="true" /> Excel ทุกเดือน
          </button>
        </div>
      </div>

      <div className="history-totals">
        <div className="history-total in"><ArrowDownToLine size={20} aria-hidden="true" /><div><small>รับเข้ารวม</small><strong data-testid="total-in">{number.format(totals.in)}</strong></div></div>
        <div className="history-total out"><ArrowUpFromLine size={20} aria-hidden="true" /><div><small>เบิกออกรวม</small><strong data-testid="total-out">{number.format(totals.out)}</strong></div></div>
        <div className="history-total"><ListOrdered size={20} aria-hidden="true" /><div><small>จำนวนรายการ</small><strong>{number.format(totals.count)}</strong></div></div>
      </div>

      <div className="stock-table-wrap">
        <table className="stock-table history-table">
          <thead><tr><th>วันที่ / เวลา</th><th>ประเภท</th><th>สินค้า</th><th className="num">จำนวน</th><th className="num">คงเหลือ</th><th>อ้างอิง</th><th>ผู้ทำรายการ</th></tr></thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.transactionId} data-testid="history-row">
                <td data-label="วันที่">{thaiDateTime(r.timestamp)}</td>
                <td data-label="ประเภท"><span className={`type-badge ${r.type === "OUT" ? "out" : "in"}`}>{r.type === "OUT" ? "เบิกออก" : "รับเข้า"}</span></td>
                <td data-label="สินค้า" className="stock-name">{r.productName}<small>{r.sku}</small></td>
                <td data-label="จำนวน" className={`num history-qty ${r.type === "OUT" ? "out" : "in"}`}>{r.type === "OUT" ? "−" : "+"}{number.format(r.quantity)} {r.unit}</td>
                <td data-label="คงเหลือ" className="num">{number.format(r.balanceAfter)}</td>
                <td data-label="อ้างอิง">{r.reference || "–"}</td>
                <td data-label="ผู้ทำรายการ">{r.operator || "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && <p className="stock-note">ไม่พบรายการตามที่ค้นหา</p>}
      </div>
    </section>
  );
}
