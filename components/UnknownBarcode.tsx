import Link from "next/link";
import { PackagePlus, SearchX } from "lucide-react";
import { addProductHref } from "@/lib/add-product-link";

/** Shown on the scan page when a barcode matches no product. */
export function UnknownBarcode({ barcode }: { barcode: string }) {
  return (
    <section className="unknown-barcode" role="alert">
      <SearchX size={22} aria-hidden="true" />
      <div>
        <strong>ไม่พบสินค้าจากบาร์โค้ดนี้</strong>
        <p>บาร์โค้ด <code>{barcode}</code> ยังไม่มีในระบบ</p>
      </div>
      <Link className="button primary" href={addProductHref(barcode)}>
        <PackagePlus size={18} aria-hidden="true" /> เพิ่มสินค้านี้
      </Link>
    </section>
  );
}
