import type { DailyMovement } from "@/lib/movement-summary";

export type { DailyMovement };
export type DashboardProduct = {
  productId: string; sku: string; productName: string; baseUnit: string; quantity: number; minStock: number;
};
export type RecentMovement = {
  transactionId: string; timestamp: string; type?: string; productName: string; quantity: number;
  unit?: string; operator?: string;
};

export const number = new Intl.NumberFormat("th-TH");
export const EMPTY = "ยังไม่มีรายการ";
