"use client";

import { ProductThumb } from "./ProductThumb";
import type { Lot } from "@/lib/lots";
import { ScanLine, Search } from "lucide-react";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";

export type PickerProduct = { productId: string; sku: string; productName: string; baseUnit: string; quantity: number; photoUrl?: string; category?: string; barcode?: string; barcodes?: string[]; lots?: Lot[]; expiryDate?: string };

type Props = {
  products: PickerProduct[];
  selectedId: string;
  onSelect(productId: string): void;
  /** Finds a product by a barcode that is not its SKU. */
  onLookupBarcode(code: string): Promise<PickerProduct | undefined>;
  onScan(): void;
};

const normalize = (text: string) => text.trim().toLowerCase();

/**
 * Every product shows as a card with its photo: tap one to choose it. Typing narrows the cards
 * (name, SKU or barcode; Enter looks up an unknown barcode), category chips narrow them too,
 * or scan with the camera.
 */
export function ProductPicker({ products, selectedId, onSelect, onLookupBarcode, onScan }: Props) {
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState("");
  const chosenRef = useRef<HTMLDivElement>(null);
  const selected = products.find((p) => p.productId === selectedId);
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) if (p.category) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    return [...counts].sort(([a], [b]) => a.localeCompare(b, "th"));
  }, [products]);
  const matches = useMemo(() => {
    const q = normalize(query);
    return products
      .filter((p) => !category || p.category === category)
      .filter((p) => !q || normalize(p.productName).includes(q) || normalize(p.sku).includes(q) || [p.barcode, ...(p.barcodes ?? [])].some((code) => normalize(code ?? "") === q))
      .sort((a, b) => a.productName.localeCompare(b.productName, "th"));
  }, [products, query, category]);

  function choose(productId: string) {
    onSelect(productId);
    setQuery("");
    setMessage("");
    // On a phone the chosen box and quantity sit below the cards: bring them into view.
    requestAnimationFrame(() => chosenRef.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" }));
  }

  async function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (matches.length === 1) return choose(matches[0].productId);
    const code = query.trim();
    if (!code || matches.length) return;
    // Not a name: try it as a barcode.
    const found = await onLookupBarcode(code).catch(() => undefined);
    if (found) choose(found.productId);
    else setMessage("ไม่พบสินค้าจากรหัสนี้");
  }

  return (
    <div className="product-picker">
      <div className="product-picker-bar">
        <label className="stock-search">
          <Search size={17} aria-hidden="true" />
          <input type="search" value={query} placeholder="ค้นหาชื่อสินค้า หรือพิมพ์เลขบาร์โค้ดแล้วกด Enter" aria-label="ค้นหาสินค้า"
            onChange={(e) => { setQuery(e.target.value); setMessage(""); }} onKeyDown={(e) => void onKeyDown(e)} />
        </label>
        <button type="button" className="button ghost" onClick={onScan}><ScanLine size={17} aria-hidden="true" /> สแกนบาร์โค้ด</button>
      </div>
      {categories.length > 1 && (
        <div className="picker-chips">
          <button type="button" aria-pressed={!category} onClick={() => setCategory("")}>ทั้งหมด ({products.length})</button>
          {categories.map(([name, count]) => (
            <button key={name} type="button" aria-pressed={category === name} onClick={() => setCategory(name)}>{name} ({count})</button>
          ))}
        </div>
      )}
      {message && <p className="stock-note" role="status">{message}</p>}
      {matches.length ? (
        <ul className="picker-grid" role="listbox" aria-label="รายการสินค้า">
          {matches.map((p) => (
            <li key={p.productId} role="option" aria-selected={p.productId === selectedId} tabIndex={0}
              className={p.quantity > 0 ? undefined : "empty"}
              onClick={() => choose(p.productId)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(p.productId); } }}>
              <ProductThumb photoUrl={p.photoUrl} name={p.productName} size={64} />
              <strong>{p.productName}</strong>
              <small>คงเหลือ {p.quantity} {p.baseUnit}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="product-picker-empty">{products.length ? "ไม่พบสินค้าที่ตรงกับคำค้น" : "ยังไม่มีสินค้า"}</p>
      )}
      {selected ? (
        <div ref={chosenRef} className="product-picker-chosen" role="status" aria-label="สินค้าที่เลือก">
          <ProductThumb photoUrl={selected.photoUrl} name={selected.productName} size={56} />
          <div><strong>{selected.productName}</strong><small>คงเหลือ {selected.quantity} {selected.baseUnit}</small></div>
        </div>
      ) : (
        <p className="product-picker-empty">แตะเลือกสินค้าจากการ์ดด้านบน หรือพิมพ์ค้นหา / สแกนบาร์โค้ด</p>
      )}
    </div>
  );
}
