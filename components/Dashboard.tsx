"use client";

import { Boxes, CircleAlert, PackageCheck, PackageX } from "lucide-react";
import { useState } from "react";

export type DashboardProduct = {
  productId: string; sku: string; productName: string; baseUnit: string; quantity: number; minStock: number;
};
export type DailyMovement = { date: string; in: number; out: number };

const number = new Intl.NumberFormat("th-TH");

function status(product: DashboardProduct) {
  if (product.quantity <= 0) return "out";
  if (product.quantity <= product.minStock) return "low";
  return "ok";
}

function shortDate(date: string) {
  const [, month, day] = date.split("-");
  return `${Number(day)}/${Number(month)}`;
}

function longDate(date: string) {
  return new Date(`${date}T00:00:00+07:00`).toLocaleDateString("th-TH", {
    weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Bangkok",
  });
}

// Round the axis top up to a 1/2/5 step so gridlines land on readable values.
function niceMax(value: number) {
  if (value <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((m) => m * power >= value / 4)! * power;
  return Math.ceil(value / step) * step;
}

export function Dashboard({ products, daily }: { products: DashboardProduct[]; daily: DailyMovement[] }) {
  const low = products.filter((p) => status(p) === "low").length;
  const out = products.filter((p) => status(p) === "out").length;
  const tiles = [
    { label: "สินค้าทั้งหมด", value: products.length, icon: Boxes, tone: "navy" },
    { label: "พร้อมใช้", value: products.length - low - out, icon: PackageCheck, tone: "teal" },
    { label: "ใกล้หมด", value: low, icon: CircleAlert, tone: "amber" },
    { label: "หมดสต็อก", value: out, icon: PackageX, tone: "coral" },
  ];
  return (
    <div className="dashboard">
      <section className="admin-summary" aria-label="สรุปสต็อก">
        {tiles.map(({ label, value, icon: Icon, tone }) => (
          <div key={label}>
            <span className={`summary-icon ${tone}`}><Icon size={19} /></span>
            <div><strong>{number.format(value)}</strong><small>{label}</small></div>
          </div>
        ))}
      </section>
      <div className="dashboard-grid">
        <MovementChart daily={daily} />
        <LowStockChart products={products} />
      </div>
    </div>
  );
}

function MovementChart({ daily }: { daily: DailyMovement[] }) {
  const [active, setActive] = useState<number>();
  const top = niceMax(Math.max(0, ...daily.flatMap((d) => [d.in, d.out])));
  const ticks = [0, top / 4, top / 2, (top * 3) / 4, top];
  const totalIn = daily.reduce((sum, d) => sum + d.in, 0);
  const totalOut = daily.reduce((sum, d) => sum + d.out, 0);
  const hovered = active === undefined ? undefined : daily[active];

  return (
    <section className="chart-card">
      <header className="chart-head">
        <div>
          <h2>รับเข้าและเบิกออกรายวัน</h2>
          <p>จำนวนหน่วยรวม 14 วันล่าสุด</p>
        </div>
        <ul className="chart-legend">
          <li><span className="swatch series-in" />รับเข้า <b>{number.format(totalIn)}</b></li>
          <li><span className="swatch series-out" />เบิกออก <b>{number.format(totalOut)}</b></li>
        </ul>
      </header>
      <div className="column-chart" aria-hidden="true" onMouseLeave={() => setActive(undefined)}>
        <div className="column-grid">
          {ticks.slice().reverse().map((tick) => (
            <div key={tick}><span>{number.format(tick)}</span></div>
          ))}
        </div>
        <div className="column-plot">
          {daily.map((day, index) => (
            <button key={day.date} type="button" tabIndex={-1}
              className={active === index ? "column-day is-active" : "column-day"}
              onMouseEnter={() => setActive(index)} onFocus={() => setActive(index)}
              onClick={() => setActive(active === index ? undefined : index)}>
              <span className="column-bars">
                <span className="bar series-in" style={{ height: `${(day.in / top) * 100}%` }} />
                <span className="bar series-out" style={{ height: `${(day.out / top) * 100}%` }} />
              </span>
              <span className="column-label">{index % 2 === daily.length % 2 ? "" : shortDate(day.date)}</span>
            </button>
          ))}
        </div>
        {hovered && (
          <div className="chart-tooltip" style={{
            left: `calc(44px + (100% - 44px) * ${(active! + 0.5) / daily.length})`,
          }}>
            <strong>{longDate(hovered.date)}</strong>
            <span><i className="swatch series-in" />รับเข้า {number.format(hovered.in)}</span>
            <span><i className="swatch series-out" />เบิกออก {number.format(hovered.out)}</span>
          </div>
        )}
      </div>
      <table className="sr-only">
        <caption>รับเข้าและเบิกออกรายวัน 14 วันล่าสุด</caption>
        <thead><tr><th>วันที่</th><th>รับเข้า</th><th>เบิกออก</th></tr></thead>
        <tbody>{daily.map((d) => <tr key={d.date}><td>{longDate(d.date)}</td><td>{d.in}</td><td>{d.out}</td></tr>)}</tbody>
      </table>
    </section>
  );
}

function LowStockChart({ products }: { products: DashboardProduct[] }) {
  // Items closest to (or under) their minimum first.
  const watch = products
    .filter((p) => p.minStock > 0 || p.quantity <= 0)
    .map((p) => ({ ...p, ratio: p.minStock > 0 ? p.quantity / p.minStock : 0 }))
    .sort((a, b) => a.ratio - b.ratio || a.quantity - b.quantity)
    .slice(0, 8);
  const scale = Math.max(1, ...watch.map((p) => Math.max(p.quantity, p.minStock)));

  return (
    <section className="chart-card">
      <header className="chart-head">
        <div>
          <h2>คงเหลือเทียบกับยอดขั้นต่ำ</h2>
          <p>8 รายการที่ใกล้ยอดขั้นต่ำที่สุด · เส้นตั้งคือยอดขั้นต่ำ</p>
        </div>
      </header>
      {!watch.length && <p className="chart-empty">ยังไม่มีสินค้าที่ตั้งยอดขั้นต่ำ</p>}
      <ul className="stock-bars">
        {watch.map((p) => {
          const state = status(p);
          return (
            <li key={p.productId} title={`${p.productName}: คงเหลือ ${p.quantity} / ขั้นต่ำ ${p.minStock} ${p.baseUnit}`}>
              <div className="stock-bar-label">
                <strong>{p.productName}</strong>
                <span>
                  {state !== "ok" && (
                    <em className={`stock-flag ${state}`}>
                      {state === "out" ? <PackageX size={12} /> : <CircleAlert size={12} />}
                      {state === "out" ? "หมด" : "ใกล้หมด"}
                    </em>
                  )}
                  {number.format(p.quantity)} / {number.format(p.minStock)} {p.baseUnit}
                </span>
              </div>
              <div className="stock-track">
                <span className="stock-fill" style={{ width: `${(p.quantity / scale) * 100}%` }} />
                {p.minStock > 0 && <span className="stock-min" style={{ left: `${(p.minStock / scale) * 100}%` }} />}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
