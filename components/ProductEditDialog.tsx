"use client";

import { X } from "lucide-react";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { LotRows, type LotRow } from "./LotRows";
import type { Lot } from "@/lib/lots";
import { ChoiceField } from "./ChoiceField";

type Editable = { productId: string; sku: string; productName: string; category: string; baseUnit: string; minStock: number; expiryDate?: string; quantity?: number; lots?: Lot[] };
export type ProductChanges = Editable;

/**
 * Popup to edit everything about one product: its details (SKU, name, category, unit, minimum),
 * plus the photo and barcode sections the page passes in, which save on their own.
 */
export function ProductEditDialog({ product, busy, categoryOptions = [], unitOptions = [], photo, barcode, onSave, onSaveLots, onClose }: {
  product: Editable; busy: boolean; categoryOptions?: string[]; unitOptions?: string[];
  photo?: ReactNode; barcode?: ReactNode;
  onSave(changes: Omit<ProductChanges, "quantity" | "lots">): void;
  /** Expiry dates of the stock on hand, by lot (saved on its own). */
  onSaveLots?(rows: LotRow[]): void;
  onClose(): void;
}) {
  const formId = useId();
  const [lotRows, setLotRows] = useState<LotRow[]>(() => (product.lots ?? []).filter((lot) => lot.expiryDate)
    .map((lot) => ({ expiryDate: lot.expiryDate!, quantity: String(lot.quantity) })));
  const onHand = product.quantity ?? 0;
  const lotsOver = lotRows.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0) > onHand;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    onSave({
      productId: product.productId, sku: String(f.get("sku")).trim() || product.sku,
      productName: String(f.get("productName")), category: String(f.get("category")),
      baseUnit: String(f.get("baseUnit")), minStock: Number(f.get("minStock")),
    });
  }
  return (
    <div className="photo-viewer" role="dialog" aria-modal="true" aria-label={`แก้ไข ${product.productName}`} onClick={onClose}>
      <div className="withdraw-summary product-edit" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="photo-viewer-close" aria-label="ปิด" onClick={onClose}><X size={18} /></button>
        <h3>แก้ไขสินค้า <small className="edit-sku">{product.sku}</small></h3>
        {photo}
        <form id={formId} onSubmit={submit} className="product-card-section">
          <h4>ข้อมูลสินค้า</h4>
          <div className="form-grid">
            <label>ชื่อสิ่งของ (รวมขนาด เช่น 20 ml)<input name="productName" required maxLength={200} defaultValue={product.productName} /></label>
            <label>รหัสสินค้า (SKU)<input name="sku" required maxLength={80} defaultValue={product.sku} /></label>
            <ChoiceField label="หมวดหมู่" name="category" maxLength={100} options={categoryOptions} defaultValue={product.category} />
            <ChoiceField label="หน่วยนับ" name="baseUnit" maxLength={50} options={unitOptions} defaultValue={product.baseUnit} />
            <label>ยอดขั้นต่ำ<input name="minStock" type="number" min="0" step="1" required defaultValue={product.minStock} /></label>
          </div>
        </form>
        {onSaveLots && onHand > 0 && (
          <section className="product-card-section edit-lots">
            <h4>วันหมดอายุของที่มีในคลัง ({onHand} {product.baseUnit})</h4>
            <p className="edit-lots-hint">ถ้ามีหลายกล่องที่หมดอายุไม่พร้อมกัน ให้แยกเป็นชุด ระบบจะเตือนผู้เบิกให้หยิบกล่องที่หมดก่อน</p>
            <LotRows rows={lotRows} onChange={setLotRows} total={onHand} unit={product.baseUnit} label="แยกตามวันหมดอายุ" />
            <div className="toolbar">
              <button type="button" className="button ghost" disabled={busy || lotsOver} onClick={() => onSaveLots(lotRows)}>บันทึกวันหมดอายุ</button>
            </div>
          </section>
        )}
        {barcode}
        <div className="toolbar product-edit-actions">
          <button type="button" className="button ghost" onClick={onClose}>ปิด</button>
          <button className="button primary" form={formId} disabled={busy}>บันทึกข้อมูล</button>
        </div>
      </div>
    </div>
  );
}
