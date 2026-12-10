"use client";

import { X } from "lucide-react";
import type { FormEvent } from "react";

type Editable = { productId: string; sku: string; productName: string; category: string; baseUnit: string; minStock: number };
export type ProductChanges = Editable;

/** Popup form to edit one product's details. */
export function ProductEditDialog({ product, busy, onSave, onClose }: {
  product: Editable; busy: boolean; onSave(changes: ProductChanges): void; onClose(): void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    onSave({
      productId: product.productId, sku: product.sku,
      productName: String(f.get("productName")), category: String(f.get("category")),
      baseUnit: String(f.get("baseUnit")), minStock: Number(f.get("minStock")),
    });
  }
  return (
    <div className="photo-viewer" role="dialog" aria-modal="true" aria-label={`แก้ไข ${product.productName}`} onClick={onClose}>
      <form className="withdraw-summary" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <button type="button" className="photo-viewer-close" aria-label="ปิด" onClick={onClose}><X size={18} /></button>
        <h3>แก้ไขสินค้า <small className="edit-sku">{product.sku}</small></h3>
        <div className="form-grid">
          <label>ชื่อสิ่งของ<input name="productName" required maxLength={200} defaultValue={product.productName} /></label>
          <label>หมวดหมู่<input name="category" required maxLength={100} defaultValue={product.category} /></label>
          <label>หน่วยนับ<input name="baseUnit" required maxLength={50} defaultValue={product.baseUnit} /></label>
          <label>ยอดขั้นต่ำ<input name="minStock" type="number" min="0" step="1" required defaultValue={product.minStock} /></label>
        </div>
        <div className="toolbar">
          <button type="button" className="button ghost" onClick={onClose}>ยกเลิก</button>
          <button className="button primary" disabled={busy}>บันทึก</button>
        </div>
      </form>
    </div>
  );
}
