"use client";

import { ClipboardCheck, Minus, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { addToCart, cartProblems, removeFromCart, setCartQuantity, type CartItem } from "@/lib/withdraw-cart";
import { ProductPicker, type PickerProduct } from "./ProductPicker";
import { ProductThumb } from "./ProductThumb";
import { EvidenceCapture } from "./EvidenceCapture";
import { PickHint } from "./PickHint";
import { LotRows } from "./LotRows";

export type MovementKind = "withdraw" | "receive";

const TEXT = {
  withdraw: { qty: "จำนวนที่เบิก", ref: "ผู้เบิก / แผนก / ผู้ป่วย", list: "รายการที่จะเบิก", summary: "สรุปรายการเบิก", confirm: "ยืนยันเบิก" },
  receive: { qty: "จำนวนที่รับเข้า", ref: "เลขอ้างอิง / ใบส่งของ", list: "รายการที่จะรับเข้า", summary: "สรุปรายการรับเข้า", confirm: "บันทึกรับเข้า" },
};

type Props = {
  kind?: MovementKind;
  products: PickerProduct[];
  cart: CartItem[];
  onCartChange(cart: CartItem[]): void;
  selectedId: string;
  onSelect(productId: string): void;
  onLookupBarcode(code: string): Promise<PickerProduct | undefined>;
  onScan(): void;
  busy: boolean;
  /** Called after the user confirms the summary. */
  onConfirm(reference: string): void;
  /** Withdrawals: take / choose the photo of the expiry date on a line's box. */
  onEvidence?(productId: string): void;
  onEvidenceFile?(productId: string, file: File): void;
};

/** Build a list of products to withdraw or receive, review and adjust it, then confirm once. */
export function MovementCart({ kind = "withdraw", products, cart, onCartChange, selectedId, onSelect, onLookupBarcode, onScan, busy, onConfirm, onEvidence, onEvidenceFile }: Props) {
  const [quantity, setQuantity] = useState("1");
  const [reference, setReference] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const photoOf = (productId: string) => products.find((p) => p.productId === productId)?.photoUrl;
  const selected = products.find((p) => p.productId === selectedId);
  const t = TEXT[kind];
  // Receiving has no stock limit; only whole numbers from 1.
  const lotTotal = (item: CartItem) => (item.lots ?? []).reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
  const problems = kind === "withdraw" ? cartProblems(cart, products)
    : cart.flatMap((i) => !Number.isInteger(i.quantity) || i.quantity < 1 ? [`${i.productName}: จำนวนต้องเป็นเลขเต็มตั้งแต่ 1`]
      : lotTotal(i) > i.quantity ? [`${i.productName}: จำนวนตามวันหมดอายุเกินจำนวนที่รับ`] : []);
  const productOf = (productId: string) => products.find((p) => p.productId === productId);
  const total = cart.length;
  // A withdrawal needs a photo of each box's expiry date before it can be confirmed.
  const needsEvidence = kind === "withdraw" && !!onEvidence;
  const missingEvidence = needsEvidence ? cart.filter((i) => !i.evidence) : [];
  const blocked = problems.length > 0 || missingEvidence.length > 0;

  // Scan or tap a product, then type the amount straight away.
  const qtyRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (selectedId) qtyRef.current?.focus({ preventScroll: true });
    if (selectedId) qtyRef.current?.select();
  }, [selectedId]);

  function add() {
    if (!selected) return;
    onCartChange(addToCart(cart, selected, Number(quantity)));
    onSelect("");
    setQuantity("1");
  }

  return (
    <div className="withdraw-cart">
      <ProductPicker products={kind === "withdraw" ? products.filter((p) => p.quantity > 0) : products} selectedId={selectedId} onSelect={onSelect}
        onLookupBarcode={onLookupBarcode} onScan={onScan} />
      <div className="withdraw-cart-add">
        <label>{t.qty}{selected && ` (${selected.baseUnit})`}
          <input ref={qtyRef} type="number" min="1" step="1" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        </label>
        <button type="button" className={`button ${selected ? "primary" : "ghost"}`} disabled={!selected || Number(quantity) < 1} onClick={add}>
          <Plus size={17} aria-hidden="true" /> เพิ่มในรายการ
        </button>
      </div>

      <h3 className="withdraw-cart-title">{t.list} ({total})</h3>
      {total === 0 ? <p className="product-picker-empty">ยังไม่มีรายการ: เลือกสินค้าแล้วกด &quot;เพิ่มในรายการ&quot;</p> : (
        <ul className="withdraw-cart-list">
          {cart.map((item) => (
            <li key={item.productId} data-testid="cart-line">
              <ProductThumb photoUrl={photoOf(item.productId)} name={item.productName} size={44} />
              <div><strong>{item.productName}</strong>
                <small>คงเหลือ {products.find((p) => p.productId === item.productId)?.quantity ?? 0} {item.baseUnit}</small></div>
              <div className="withdraw-cart-qty">
                <button type="button" aria-label={`ลดจำนวน ${item.productName}`} disabled={item.quantity <= 1}
                  onClick={() => onCartChange(setCartQuantity(cart, item.productId, item.quantity - 1))}><Minus size={14} /></button>
                <input type="number" min="1" step="1" aria-label={`จำนวน ${item.productName}`} value={item.quantity}
                  onChange={(e) => onCartChange(setCartQuantity(cart, item.productId, Number(e.target.value)))} />
                <button type="button" aria-label={`เพิ่มจำนวน ${item.productName}`}
                  onClick={() => onCartChange(setCartQuantity(cart, item.productId, item.quantity + 1))}><Plus size={14} /></button>
                <span>{item.baseUnit}</span>
              </div>
              <button type="button" className="withdraw-cart-remove" aria-label={`ลบ ${item.productName}`}
                onClick={() => onCartChange(removeFromCart(cart, item.productId))}><Trash2 size={16} /></button>
              {kind === "withdraw" && <PickHint lots={productOf(item.productId)?.lots} quantity={item.quantity} unit={item.baseUnit} />}
              {kind === "receive" && <LotRows unit={item.baseUnit} total={item.quantity}
                rows={item.lots ?? [{ expiryDate: "", quantity: String(item.quantity) }]}
                onChange={(rows) => onCartChange(cart.map((line) => line.productId === item.productId ? { ...line, lots: rows } : line))} />}
              {needsEvidence && <EvidenceCapture compact photo={item.evidence} busy={busy} productName={item.productName}
                onTake={() => onEvidence?.(item.productId)} onFile={(file) => onEvidenceFile?.(item.productId, file)} />}
            </li>
          ))}
        </ul>
      )}
      {problems.length > 0 && <div className="inline-error" role="alert">{problems.map((p) => <p key={p}>{p}</p>)}</div>}
      {missingEvidence.length > 0 && <p className="evidence-missing" role="status">
        ถ่ายรูปวันหมดอายุข้างกล่องให้ครบก่อนกดตกลง (ยังขาด {missingEvidence.length} รายการ)</p>}

      <label className="withdraw-cart-ref">{t.ref}
        <input value={reference} maxLength={160} placeholder="ไม่บังคับ" onChange={(e) => setReference(e.target.value)} />
      </label>
      <div className="toolbar">
        <button type="button" className="button primary" disabled={busy || !total || blocked} onClick={() => setReviewing(true)}>ตกลง</button>
      </div>

      {reviewing && (
        <div className="photo-viewer" role="dialog" aria-modal="true" aria-label={t.summary} onClick={() => setReviewing(false)}>
          <div className="withdraw-summary" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="photo-viewer-close" aria-label="ปิด" onClick={() => setReviewing(false)}><X size={18} /></button>
            <h3><ClipboardCheck size={20} aria-hidden="true" /> {t.summary}</h3>
            <table>
              <thead><tr><th>สินค้า</th><th className="num">จำนวน</th><th aria-label="ลบ" /></tr></thead>
              <tbody>{cart.map((item) => (
                <tr key={item.productId}>
                  <td><span className="summary-product">
                    {item.evidence
                      // eslint-disable-next-line @next/next/no-img-element -- local data URL
                      ? <img className="summary-evidence" src={`data:image/jpeg;base64,${item.evidence}`} alt={`รูปวันหมดอายุ ${item.productName}`} />
                      : <ProductThumb photoUrl={photoOf(item.productId)} name={item.productName} size={32} />}
                    {item.productName}</span>
                    {kind === "withdraw" && <PickHint lots={productOf(item.productId)?.lots} quantity={item.quantity} unit={item.baseUnit} />}</td>
                  <td className="num">
                    <input className="summary-qty" type="number" min="1" step="1" aria-label={`จำนวน ${item.productName}`} value={item.quantity}
                      onChange={(e) => onCartChange(setCartQuantity(cart, item.productId, Number(e.target.value)))} /> {item.baseUnit}
                  </td>
                  <td className="num">
                    <button type="button" className="withdraw-cart-remove" aria-label={`ลบ ${item.productName}`}
                      onClick={() => onCartChange(removeFromCart(cart, item.productId))}><Trash2 size={15} /></button>
                  </td>
                </tr>
              ))}</tbody>
            </table>
            <p className="withdraw-summary-meta">รวม {total} รายการ{reference.trim() && <> · {t.ref} <strong>{reference.trim()}</strong></>}</p>
            {problems.length > 0 && <div className="inline-error" role="alert">{problems.map((p) => <p key={p}>{p}</p>)}</div>}
            <div className="toolbar">
              <button type="button" className="button ghost" onClick={() => setReviewing(false)}>กลับไปแก้ไข</button>
              <button type="button" className="button primary" disabled={busy || !total || blocked} onClick={() => { setReviewing(false); onConfirm(reference.trim()); }}>
                {t.confirm} {total} รายการ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** The withdraw page's list. */
export const WithdrawCart = (props: Omit<Props, "kind">) => <MovementCart {...props} kind="withdraw" />;
