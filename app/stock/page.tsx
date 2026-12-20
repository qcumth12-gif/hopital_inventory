import { Suspense } from "react";
import { Warehouse } from "@/components/Warehouse";
import type { StockFilter } from "@/lib/stock-status";

type SearchParams = Promise<{ status?: string | string[] }>;

// Reading searchParams is request-time data, so it sits inside Suspense.
async function StockWithFilter({ searchParams }: { searchParams: SearchParams }) {
  const { status } = await searchParams;
  const initialStatus = status === "low" || status === "near" || status === "ok" || status === "expiring" ? (status as StockFilter) : undefined;
  return <Warehouse mode="stock" initialStatus={initialStatus} />;
}

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return <Suspense fallback={<Warehouse mode="stock" />}><StockWithFilter searchParams={searchParams} /></Suspense>;
}
