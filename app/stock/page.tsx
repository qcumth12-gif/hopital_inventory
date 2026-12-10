import { Warehouse } from "@/components/Warehouse";
import type { StockState } from "@/lib/stock-status";

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string | string[] }> }) {
  const { status } = await searchParams;
  const initialStatus = status === "low" || status === "near" || status === "ok" ? (status as StockState) : undefined;
  return <Warehouse mode="stock" initialStatus={initialStatus} />;
}
