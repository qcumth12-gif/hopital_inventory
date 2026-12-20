"use client";

import Link from "next/link";
import { ExpiryBadge } from "./ExpiryBadge";
import { Pencil, Trash2, CircleAlert, CircleCheck, ImageIcon, PackageX, Plus, ScanLine, Search } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { STOCK_LABEL, stockState, type StockFilter } from "@/lib/stock-status";
import { needsExpiryAlert } from "@/lib/expiry";
import { bangkokDay } from "@/lib/thai-date";
import type { Lot } from "@/lib/lots";

export type StockProduct = {
  productId: string; sku: string; productName: string; category: string;
  baseUnit: string; quantity: number; minStock: number;
  /** Short-lived link to the product photo, when it has one. */
  photoUrl?: string;
  /** YYYY-MM-DD, when set: the earliest expiry among its lots. */
  expiryDate?: string;
  lots?: Lot[];
};

type Props = {
  /** undefined while loading */
  products: StockProduct[] | undefined;
  onShowPhoto(product: StockProduct): void;
  onLookupBarcode(code: string): Promise<StockProduct | undefined>;
  /** Opens the camera; resolves with the scanned code, or undefined if closed. */
  onScanWithCamera?: () => Promise<string | undefined>;
  initialStatus?: StockFilter;
  /** Shows a shortcut to the add-product form. */
  canAddProduct?: boolean;
  /** When given, each row gets edit and delete buttons. */
  onEdit?(product: StockProduct): void;
  onDelete?(product: StockProduct): void;
};

const number = new Intl.NumberFormat("th-TH");
const STATE_ICON = { ok: CircleCheck, near: CircleAlert, low: PackageX };

const normalize = (text: string) => text.trim().toLowerCase();

export function StockTable({ products, onShowPhoto, onLookupBarcode, onScanWithCamera, initialStatus, canAddProduct, onEdit, onDelete }: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<StockFilter | "">(initialStatus ?? "");
  const today = bangkokDay(new Date());
  const [barcodeHit, setBarcodeHit] = useState<{ query: string; product: StockProduct }>();
  const [lookupMessage, setLookupMessage] = useState("");

  const categories = useMemo(
    () => [...new Set((products ?? []).map((p) => p.category))].sort((a, b) => a.localeCompare(b, "th")),
    [products],
  );

  const visible = useMemo(() => {
    const q = normalize(query);
    if (barcodeHit && barcodeHit.query === q) return [barcodeHit.product];
    return (products ?? []).filter((p) =>
      (!q || normalize(p.productName).includes(q) || normalize(p.sku).includes(q)) &&
      (!category || p.category === category) &&
      (!status || (status === "expiring" ? needsExpiryAlert(p, today) : stockState(p) === status)));
  }, [products, query, category, status, barcodeHit, today]);

  async function lookup(code: string) {
    const clean = code.trim();
    if (!clean) return;
    setLookupMessage("");
    const product = await onLookupBarcode(clean).catch(() => undefined);
    if (product) setBarcodeHit({ query: normalize(clean), product });
    else setLookupMessage("ไม่พบสินค้าจากรหัสนี้");
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    // A USB scanner types the code and presses Enter; only look it up if nothing matched by name or SKU.
    if (!visible.length || (barcodeHit && barcodeHit.query !== normalize(query))) void lookup(query);
  }

  async function scan() {
    const code = await onScanWithCamera?.();
    if (!code) return;
    setQuery(code);
    await lookup(code);
  }

  return (
    <section className="stock-page">
      <form className="stock-filters" role="search" onSubmit={submit}>
        <label className="stock-search">
          <Search size={17} aria-hidden="true" />
          <input type="search" value={query} placeholder="ค้นหาชื่อ, รหัส MTH-xxxx หรือสแกนบาร์โค้ด"
            aria-label="ค้นหาสินค้า" onChange={(e) => { setQuery(e.target.value); setLookupMessage(""); }} />
        </label>
        {onScanWithCamera && (
          <button type="button" className="button ghost" onClick={() => void scan()}>
            <ScanLine size={17} aria-hidden="true" /> สแกน
          </button>
        )}
        {canAddProduct && (
          <Link href="/admin/products" className="button">
            <Plus size={17} aria-hidden="true" /> เพิ่มสินค้า
          </Link>
        )}
        <select aria-label="หมวดหมู่" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">ทุกหมวดหมู่</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="สถานะ" value={status} onChange={(e) => setStatus(e.target.value as StockFilter | "")}>
          <option value="">ทุกสถานะ</option>
          <option value="low">{STOCK_LABEL.low}</option>
          <option value="near">{STOCK_LABEL.near}</option>
          <option value="ok">{STOCK_LABEL.ok}</option>
          <option value="expiring">ใกล้หมดอายุ / หมดอายุ (3 เดือน)</option>
        </select>
      </form>
      {lookupMessage && <p className="stock-note" role="status">{lookupMessage}</p>}

      {products && !products.length ? (
        <div className="stock-empty">
          <ImageIcon size={34} aria-hidden="true" />
          <strong>ยังไม่มีสินค้าในคลัง</strong>
          <span>เพิ่มสินค้าได้ที่เมนู จัดการสินค้า</span>
        </div>
      ) : (
        <div className="stock-table-wrap">
          {products && (
            <p className="stock-count" role="status">
              สินค้าทั้งหมด <strong>{number.format(visible.length)}</strong> รายการ
              {visible.length !== products.length && <> (จาก {number.format(products.length)} รายการ)</>}
            </p>
          )}
          <table className="stock-table">
            <thead>
              <tr><th className="num stock-index-head">ลำดับ</th><th>รูป</th><th>รหัส</th><th>ชื่อ</th><th className="num">คงเหลือ</th><th>หน่วย</th><th className="num">ขั้นต่ำ</th><th>สถานะ</th>{onEdit && <th aria-label="จัดการ" />}</tr>
            </thead>
            <tbody>
              {!products && Array.from({ length: 6 }, (_, i) => (
                <tr key={i} data-testid="stock-skeleton" className="stock-skeleton" aria-hidden="true">
                  {Array.from({ length: onEdit ? 9 : 8 }, (_, j) => <td key={j}><span /></td>)}
                </tr>
              ))}
              {visible.map((p, index) => {
                const state = stockState(p);
                const Icon = STATE_ICON[state];
                return (
                  <tr key={p.productId} data-testid="stock-row">
                    <td data-label="ลำดับ" className="num stock-index">{number.format(index + 1)}</td>
                    <td data-label="รูป">
                      {p.photoUrl ? (
                        <button type="button" className="stock-photo has-photo" onClick={() => onShowPhoto(p)} aria-label={`ดูรูป ${p.productName}`}>
                          {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URL */}
                          <img src={p.photoUrl} alt={p.productName} loading="lazy" decoding="async" />
                        </button>
                      ) : (
                        <button type="button" className="stock-photo" disabled aria-label={`ไม่มีรูป ${p.productName}`}>
                          <ImageIcon size={16} aria-hidden="true" />
                        </button>
                      )}
                    </td>
                    <td data-label="รหัส" className="stock-sku">{p.sku}</td>
                    <td data-label="ชื่อ" className="stock-name">{p.productName}<small>{p.category}</small><ExpiryBadge expiryDate={p.expiryDate} /></td>
                    <td data-label="คงเหลือ" className="num stock-qty">{number.format(p.quantity)}</td>
                    <td data-label="หน่วย">{p.baseUnit}</td>
                    <td data-label="ขั้นต่ำ" className="num">{number.format(p.minStock)}</td>
                    <td data-label="สถานะ">
                      <span className={`stock-badge ${state}`} data-testid="stock-badge">
                        <Icon size={13} aria-hidden="true" />{STOCK_LABEL[state]}
                      </span>
                    </td>
                    {onEdit && (
                      <td data-label="จัดการ" className="stock-actions">
                        <button type="button" className="stock-action" aria-label={`แก้ไข ${p.productName}`} title="แก้ไข" onClick={() => onEdit(p)}>
                          <Pencil size={15} aria-hidden="true" />
                        </button>
                        {onDelete && (
                          <button type="button" className="stock-action danger" aria-label={`ลบ ${p.productName}`}
                            title={p.quantity === 0 ? "ลบสินค้า" : "ลบได้เมื่อคงเหลือเป็น 0"} disabled={p.quantity !== 0} onClick={() => onDelete(p)}>
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {products && products.length > 0 && !visible.length && <p className="stock-note">ไม่พบสินค้าที่ตรงกับเงื่อนไข</p>}
        </div>
      )}
    </section>
  );
}
