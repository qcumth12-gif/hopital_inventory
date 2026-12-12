"use client";

import { ProductThumb } from "./ProductThumb";
import { ScanLine, Search } from "lucide-react";
import { useMemo, useState, type KeyboardEvent } from "react";

export type PickerProduct = { productId: string; sku: string; productName: string; baseUnit: string; quantity: number; photoUrl?: string };

type Props = {
  products: PickerProduct[];
  selectedId: string;
  onSelect(productId: string): void;
  /** Finds a product by a barcode that is not its SKU. */
  onLookupBarcode(code: string): Promise<PickerProduct | undefined>;
  onScan(): void;
};

const normalize = (text: string) => text.trim().toLowerCase();

/** Find a product by typing (name, SKU or barcode) or by scanning, then show the one chosen. */
export function ProductPicker({ products, selectedId, onSelect, onLookupBarcode, onScan }: Props) {
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const selected = products.find((p) => p.productId === selectedId);
  const matches = useMemo(() => {
    const q = normalize(query);
    if (!q) return [];
    return products.filter((p) => normalize(p.productName).includes(q) || normalize(p.sku).includes(q)).slice(0, 8);
  }, [products, query]);

  function choose(productId: string) {
    onSelect(productId);
    setQuery("");
    setMessage("");
  }

  async function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (matches.length === 1) return choose(matches[0].productId);
    const code = query.trim();
    if (!code || matches.length) return;
    const found = await onLookupBarcode(code).catch(() => undefined);
    if (found) choose(found.productId);
    else setMessage("ไม่พบสินค้าจากรหัสนี้");
  }

  return (
    <div className="product-picker">
      <div className="product-picker-bar">
        <label className="stock-search">
          <Search size={17} aria-hidden="true" />
          <input type="search" value={query} placeholder="พิมพ์ชื่อ, SKU หรือเลขบาร์โค้ด แล้วกด Enter" aria-label="ค้นหาสินค้า"
            onChange={(e) => { setQuery(e.target.value); setMessage(""); }} onKeyDown={(e) => void onKeyDown(e)} />
        </label>
        <button type="button" className="button ghost" onClick={onScan}><ScanLine size={17} aria-hidden="true" /> สแกนบาร์โค้ด</button>
      </div>
      {matches.length > 0 && (
        <ul className="product-picker-list" role="listbox" aria-label="ผลการค้นหา">
          {matches.map((p) => (
            <li key={p.productId} role="option" aria-selected={p.productId === selectedId} onClick={() => choose(p.productId)}>
              <ProductThumb photoUrl={p.photoUrl} name={p.productName} size={36} />
              <div><strong>{p.productName}</strong><small>คงเหลือ {p.quantity} {p.baseUnit}</small></div>
            </li>
          ))}
        </ul>
      )}
      {message && <p className="stock-note" role="status">{message}</p>}
      {selected ? (
        <div className="product-picker-chosen">
          <ProductThumb photoUrl={selected.photoUrl} name={selected.productName} size={56} />
          <div><strong>{selected.productName}</strong><small>คงเหลือ {selected.quantity} {selected.baseUnit}</small></div>
        </div>
      ) : (
        <p className="product-picker-empty">ยังไม่ได้เลือกสินค้า: สแกนหรือพิมพ์ค้นหาด้านบน</p>
      )}
    </div>
  );
}
