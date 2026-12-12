"use client";

import { Barcode, Download, Plus, ScanLine, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { isLegacyGeneratedBarcode } from "@/lib/ean13";
import { cleanScannedCode, MAX_BARCODE_LENGTH } from "@/lib/scanned-code";

type Item = { productId: string; productName: string; baseUnit: string; barcode?: string; barcodes?: string[] };

type Props = {
  product: Item;
  busy: boolean;
  /** Barcode typed or scanned for binding, kept by the parent so the camera can fill it. */
  scanned: string;
  onScannedChange(value: string): void;
  onGenerate(labelName: string): void;
  /** Bind a barcode; `add` keeps the ones the product has and adds this one too. */
  onRegister(barcode: string, add?: boolean): void;
  /** Take one barcode off the product (a wrong one, or a pack no longer used). */
  onRemove?(barcode: string): void;
  onScan(): void;
  onDownload(labelName: string): void;
  /** Swap an old long generated code for a 13-digit one. */
  onRenew(labelName: string): void;
};

/** A product's barcode: bind the one on the box, or generate one; then print its label. */
export function BarcodeSection({ product, busy, scanned, onScannedChange, onGenerate, onRegister, onRemove, onScan, onDownload, onRenew }: Props) {
  const [labelName, setLabelName] = useState("");
  const nameField = (
    <label>ชื่อบนป้าย<input value={labelName} maxLength={120} placeholder={product.productName} onChange={(e) => setLabelName(e.target.value)} /></label>
  );

  const codes = product.barcodes?.length ? product.barcodes : product.barcode ? [product.barcode] : [];
  if (codes.length) {
    return (
      <section className="product-card-section">
        <h4>บาร์โค้ด</h4>
        <ul className="barcode-list" aria-label="บาร์โค้ดของสินค้านี้">
          {codes.map((code, i) => (
            <li key={code}>
              <Barcode size={18} aria-hidden="true" /><code>{code}</code>
              {i === 0 && codes.length > 1 && <span className="barcode-main">ใช้พิมพ์ป้าย</span>}
              {onRemove && (
                <button type="button" aria-label={`ลบบาร์โค้ด ${code}`} disabled={busy}
                  onClick={() => { if (window.confirm(`ลบบาร์โค้ด ${code} ออกจาก ${product.productName}?`)) onRemove(code); }}>
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
        <form className="product-card-row" onSubmit={(e) => {
          e.preventDefault();
          const code = cleanScannedCode(scanned);
          if (code && !codes.includes(code)) onRegister(code, true);
        }}>
          <label>เพิ่มบาร์โค้ดอีกอัน (กล่องอีกแบบ)<input value={scanned} maxLength={MAX_BARCODE_LENGTH} placeholder="สแกนหรือพิมพ์เลขบาร์โค้ด"
            onChange={(e) => onScannedChange(e.target.value)} /></label>
          <button type="button" className="button ghost" disabled={busy} onClick={onScan}><ScanLine size={16} aria-hidden="true" /> สแกน</button>
          <button className="button ghost" disabled={busy || !cleanScannedCode(scanned) || codes.includes(cleanScannedCode(scanned))}>
            <Plus size={16} aria-hidden="true" /> เพิ่ม
          </button>
        </form>
        <div className="product-card-row">
          {nameField}
          <button type="button" className="button ghost" disabled={busy} onClick={() => onDownload(labelName)}>
            <Download size={16} aria-hidden="true" /> บันทึกป้าย PNG ลงเครื่อง
          </button>
        </div>
        {isLegacyGeneratedBarcode(codes[0]) && (
          <div className="barcode-legacy">
            <span>รหัสนี้เป็นแบบเก่าที่ยาวเกินไป ป้ายที่ปริ้นไว้แล้วจะใช้ไม่ได้หลังเปลี่ยน</span>
            <button type="button" className="button primary" disabled={busy} onClick={() => onRenew(labelName)}>
              <Sparkles size={16} aria-hidden="true" /> เปลี่ยนเป็นเลข 13 หลัก
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="product-card-section">
      <h4>บาร์โค้ด <span className="barcode-missing">ยังไม่มีบาร์โค้ด</span></h4>
      <form className="product-card-row" onSubmit={(e) => { e.preventDefault(); const code = cleanScannedCode(scanned); if (code) onRegister(code); }}>
        <label>มีบาร์โค้ดบนกล่อง?<input value={scanned} maxLength={MAX_BARCODE_LENGTH} placeholder="สแกนหรือพิมพ์เลขบาร์โค้ด"
          onChange={(e) => onScannedChange(e.target.value)} /></label>
        <button type="button" className="button ghost" disabled={busy} onClick={onScan}><ScanLine size={16} aria-hidden="true" /> สแกน</button>
        <button className="button ghost" disabled={busy || !scanned.trim()}>ผูกรหัส</button>
      </form>
      <p className="barcode-or">หรือ ถ้าสินค้าไม่มีบาร์โค้ด</p>
      <div className="product-card-row">
        {nameField}
        <button type="button" className="button primary" disabled={busy} onClick={() => onGenerate(labelName)}>
          <Sparkles size={16} aria-hidden="true" /> สร้างบาร์โค้ดใหม่ + ป้าย PNG
        </button>
      </div>
    </section>
  );
}

/** Banner above the product list: how many have no barcode, with one button to make them all. */
export function MissingBarcodes<T extends Item>({ products, busy, onGenerateAll }: { products: T[]; busy: boolean; onGenerateAll(items: T[]): void }) {
  const missing = products.filter((p) => !p.barcode);
  if (!missing.length) return null;
  return (
    <div className="barcode-banner">
      <span role="status"><Barcode size={18} aria-hidden="true" /> สินค้ายังไม่มีบาร์โค้ด {missing.length} รายการ</span>
      <button type="button" className="button primary" disabled={busy} onClick={() => onGenerateAll(missing)}>
        <Sparkles size={16} aria-hidden="true" /> สร้างบาร์โค้ดให้ทั้งหมด
      </button>
    </div>
  );
}
