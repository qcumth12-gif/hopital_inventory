import { stockStatus } from "@/lib/mock-inventory";
import type { Product } from "@/types/inventory";
const labels = { normal: "พร้อมใช้", low: "ใกล้หมด", out: "หมดสต็อก" };
export function StockStatus({ product }: { product: Product }) { const status = stockStatus(product); return <span className={`status-pill ${status}`}>{labels[status]}</span>; }
