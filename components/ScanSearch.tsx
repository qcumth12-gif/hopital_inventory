"use client";

import { Search } from "lucide-react";
import { ProductThumb } from "./ProductThumb";
import { MAX_BARCODE_LENGTH } from "@/lib/scanned-code";

export type SearchableProduct = {
  productId: string; sku: string; productName: string; baseUnit: string; quantity: number;
  photoUrl?: string; barcode?: string; barcodes?: string[];
};

const norm = (text: string) => text.trim().toLowerCase();

/** Products whose name or SKU contains the text, or with that exact barcode; at most `limit`. */
export function searchProducts<T extends SearchableProduct>(products: T[], text: string, limit = 6): T[] {
  const q = norm(text);
  if (!q) return [];
  return products.filter((p) => norm(p.productName).includes(q) || norm(p.sku).includes(q)
    || [p.barcode, ...(p.barcodes ?? [])].some((code) => code && norm(code) === q)).slice(0, limit);
}

/** Search box at the top of the scan page: type a barcode, a name or a SKU; tap a match to open it. */
export function ScanSearch<T extends SearchableProduct>({ products, value, busy, onChange, onSubmit, onPick }: {
  products: T[]; value: string; busy: boolean;
  onChange(value: string): void; onSubmit(text: string): void; onPick(product: T): void;
}) {
  const matches = searchProducts(products, value);
  return (
    <form className="scan-search" role="search" onSubmit={(e) => { e.preventDefault(); if (!busy && value.trim()) onSubmit(value); }}>
      <label className="scan-search-box">
        <Search size={20} aria-hidden="true" />
        <input type="search" aria-label="ค้นหาบาร์โค้ด ชื่อ หรือรหัสสินค้า" value={value} maxLength={MAX_BARCODE_LENGTH} enterKeyHint="search"
          placeholder="บาร์โค้ด ชื่อ หรือรหัสสินค้า" onChange={(e) => onChange(e.target.value)} />
        <button className="button primary" disabled={busy || !value.trim()}>ค้นหา</button>
      </label>
      {matches.length > 0 && (
        <ul className="scan-search-results" aria-label="สินค้าที่ตรงกัน">
          {matches.map((p) => (
            <li key={p.productId}>
              <button type="button" onClick={() => onPick(p)}>
                <ProductThumb photoUrl={p.photoUrl} name={p.productName} size={44} />
                <span><strong>{p.productName}</strong><small>{p.sku} · คงเหลือ {p.quantity} {p.baseUnit}</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
