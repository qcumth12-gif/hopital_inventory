import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { useId } from "react";
import { smoothPath } from "@/lib/smooth-path";
import { number } from "./types";

/** Change against the previous period, in percent. Unknown (null) when there was nothing before. */
export function percentChange(current: number, previous: number): number | null {
  return previous > 0 ? ((current - previous) / previous) * 100 : null;
}

function Sparkline({ values, tone }: { values: number[]; tone: string }) {
  const id = useId();
  if (values.length < 2) return null;
  const max = Math.max(1, ...values);
  const points: [number, number][] = values.map((v, i) => [(i / (values.length - 1)) * 100, 28 - (v / max) * 24]);
  const line = smoothPath(points);
  return (
    <svg className={`kpi-spark ${tone}`} viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.3" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L100,30L0,30Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function KpiCard({ label, value, icon: Icon, tone, change, series, href }: {
  label: string; value: number; icon: LucideIcon; tone: string;
  change?: number | null; series?: number[]; href?: string;
}) {
  return (
    <div className="kpi" data-kpi>
      <span className={`kpi-icon ${tone}`}><Icon size={24} aria-hidden="true" /></span>
      <div className="kpi-text">
        <strong>{number.format(value)}</strong>
        <small>{label}</small>
        {typeof change === "number" && (
          <span className={`kpi-change ${change < 0 ? "down" : "up"}`}>
            {change < 0 ? "▼" : "▲"} {change < 0 ? "-" : "+"}{Math.abs(change).toFixed(1)}%
          </span>
        )}
        {href && <Link href={href} className="kpi-link">ดูเพิ่มเติม <ChevronRight size={14} aria-hidden="true" /></Link>}
      </div>
      {series && <Sparkline values={series} tone={tone} />}
    </div>
  );
}
