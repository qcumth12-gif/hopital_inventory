"use client";

import { BarChart3 } from "lucide-react";
import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { Card } from "./Card";
import { EMPTY, number, type DailyMovement } from "./types";

const RANGES = [7, 30, 90] as const;

function shortDate(date: string) {
  const [, month, day] = date.split("-");
  return `${day}/${month}`;
}
function longDate(date: string) {
  return new Date(`${date}T12:00:00+07:00`).toLocaleDateString("th-TH", {
    weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok",
  });
}
// Round the axis top up to a 1/2/5 step so gridlines land on readable values.
function niceMax(value: number) {
  if (value <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((m) => m * power >= value / 4)! * power;
  return Math.ceil(value / step) * step;
}

export function MovementChart({ daily }: { daily: DailyMovement[] }) {
  const [range, setRange] = useState<(typeof RANGES)[number]>(30);
  const [active, setActive] = useState<number>();
  const data = daily.slice(-range);
  const n = data.length;
  const top = niceMax(Math.max(0, ...data.flatMap((d) => [d.in, d.out])));
  const ticks = [top, (top * 3) / 4, top / 2, top / 4, 0];
  const x = (i: number) => ((i + 0.5) / n) * 100; // centre of day i's column
  const y = (v: number) => 100 - (v / top) * 100;
  const labelEvery = range === 7 ? 1 : range === 30 ? 5 : 15;
  const hovered = active === undefined ? undefined : data[active];

  function pick(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setActive(Math.max(0, Math.min(n - 1, Math.floor(((event.clientX - box.left) / box.width) * n))));
  }
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight") setActive((a) => Math.min(n - 1, (a ?? -1) + 1));
    else if (event.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? n) - 1));
    else if (event.key === "Escape") setActive(undefined);
  }

  return (
    <Card title="สรุปการเคลื่อนไหวคลังสินค้า" icon={BarChart3} className="ov-chart"
      action={
        <label className="ov-range">ช่วงเวลา :
          <select aria-label="ช่วงเวลา" value={range} onChange={(e) => { setRange(Number(e.target.value) as typeof range); setActive(undefined); }}>
            {RANGES.map((r) => <option key={r} value={r}>{r} วันล่าสุด</option>)}
          </select>
        </label>
      }>
      <ul className="chart-legend">
        <li><span className="swatch series-in" />รับเข้า</li>
        <li><span className="swatch series-out" />เบิกจ่าย</li>
      </ul>
      {!n ? <p className="ov-empty">{EMPTY}</p> : (
        <div className="line-chart">
          <div className="line-y">{ticks.map((t) => <span key={t}>{number.format(t)}</span>)}</div>
          <div className="line-plot" tabIndex={0} role="img"
            aria-label={`แผนภูมิแท่งรับเข้าและเบิกจ่ายรายวัน ${range} วันล่าสุด ใช้ลูกศรซ้ายขวาเพื่อดูแต่ละวัน`}
            onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setActive(undefined)}
            onKeyDown={keys} onBlur={() => setActive(undefined)}>
            {ticks.map((t) => <div key={t} className="line-grid" style={{ top: `${y(t)}%` }} />)}
            <div className={`bar-days ${n > 45 ? "dense" : ""}`} aria-hidden="true">
              {data.map((d, i) => (
                <div key={d.date} className={`bar-day ${i === active ? "active" : ""}`} data-testid="bar-day">
                  {(["in", "out"] as const).map((key) => (
                    <span key={key} className={`bar series-${key} ${d[key] > 0 ? "has-value" : ""}`} style={{ height: `${(d[key] / top) * 100}%` }} />
                  ))}
                </div>
              ))}
            </div>
            {hovered && (
              <div className={`chart-tooltip ${active! > n / 2 ? "flip" : ""}`} style={{ left: `${x(active!)}%` }} role="status">
                <strong>{longDate(hovered.date)}</strong>
                <span><i className="swatch series-in" />รับเข้า {number.format(hovered.in)}</span>
                <span><i className="swatch series-out" />เบิกจ่าย {number.format(hovered.out)}</span>
              </div>
            )}
          </div>
          <div className="line-x" aria-hidden="true">
            {data.map((d, i) => ((n - 1 - i) % labelEvery === 0 ? <span key={d.date} style={{ left: `${x(i)}%` }}>{shortDate(d.date)}</span> : null))}
          </div>
        </div>
      )}
      <table className="sr-only">
        <caption>รับเข้าและเบิกจ่ายรายวัน {range} วันล่าสุด</caption>
        <thead><tr><th>วันที่</th><th>รับเข้า</th><th>เบิกจ่าย</th></tr></thead>
        <tbody>{data.map((d) => <tr key={d.date}><td>{longDate(d.date)}</td><td>{d.in}</td><td>{d.out}</td></tr>)}</tbody>
      </table>
    </Card>
  );
}
