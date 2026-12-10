"use client";

import { ArrowDownToLine, ArrowUpFromLine, Boxes, TriangleAlert } from "lucide-react";
import { stockState } from "@/lib/stock-status";
import { AlertList } from "./dashboard/AlertList";
import { HeroBanner } from "./dashboard/HeroBanner";
import { KpiCard, percentChange } from "./dashboard/KpiCard";
import { MovementChart } from "./dashboard/MovementChart";
import { QuickActions } from "./dashboard/QuickActions";
import { RecentTable } from "./dashboard/RecentTable";
import type { DailyMovement, DashboardProduct, RecentMovement } from "./dashboard/types";

export type { DailyMovement, DashboardProduct, RecentMovement };
export type DashboardProps = {
  products: DashboardProduct[]; daily: DailyMovement[];
  monthIn: number; monthOut: number; prevMonthIn: number; prevMonthOut: number;
  recent: RecentMovement[]; isAdmin: boolean;
};

export function Dashboard({ products, daily, monthIn, monthOut, prevMonthIn, prevMonthOut, recent, isAdmin }: DashboardProps) {
  const low = products.filter((p) => stockState(p) === "low").length;
  const last30 = daily.slice(-30);
  return (
    <div className="overview">
      <HeroBanner />
      <section className="kpi-row" aria-label="สรุป">
        <KpiCard label="สินค้าทั้งหมด" value={products.length} icon={Boxes} tone="teal" />
        <KpiCard label="เบิกเดือนนี้" value={monthOut} icon={ArrowUpFromLine} tone="blue"
          change={percentChange(monthOut, prevMonthOut)} series={last30.map((d) => d.out)} />
        <KpiCard label="รับเข้าเดือนนี้" value={monthIn} icon={ArrowDownToLine} tone="green"
          change={percentChange(monthIn, prevMonthIn)} series={last30.map((d) => d.in)} />
        <KpiCard label="สต็อกต่ำ" value={low} icon={TriangleAlert} tone="amber" href={low > 0 ? "/stock?status=low" : undefined} />
      </section>
      <div className="overview-grid">
        <MovementChart daily={daily} />
        <AlertList products={products} />
        <RecentTable recent={recent} isAdmin={isAdmin} />
        <QuickActions isAdmin={isAdmin} />
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="overview" data-testid="dashboard-skeleton" aria-busy="true" aria-label="กำลังโหลด">
      <div className="skeleton-block hero-skeleton" />
      <div className="kpi-row">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton-block kpi-skeleton" />)}</div>
      <div className="overview-grid">
        <div className="skeleton-block chart-skeleton" /><div className="skeleton-block chart-skeleton" />
        <div className="skeleton-block table-skeleton" /><div className="skeleton-block table-skeleton" />
      </div>
    </div>
  );
}
