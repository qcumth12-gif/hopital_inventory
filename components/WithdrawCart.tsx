"use client";

import { ClipboardCheck, Minus, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { addToCart, cartProblems, removeFromCart, setCartQuantity, type CartItem } from "@/lib/withdraw-cart";
import { ProductPicker, type PickerProduct } from "./ProductPicker";

type Props = {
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
};

/** Build a list of products to withdraw, review it, then confirm once. */
export function WithdrawCart({ products, cart, onCartChange, selectedId, onSelect, onLookupBarcode, onScan, busy, onConfirm }: Props) {
  const [quantity, setQuantity] = useState("1");
  const [reference, setReference] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const selected = products.find((p) => p.productId === selectedId);
  const problems = cartProblems(cart, products);
  const total = cart.length;

  function add() {
    if (!selected) return;
    onCartChange(addToCart(cart, selected, Number(quantity)));
    onSelect("");
    setQuantity("1");
  }

  return (
    <div className="withdraw-cart">
      <ProductPicker products={products.filter((p) => p.quantity > 0)} selectedId={selectedId} onSelect={onSelect}
        onLookupBarcode={onLookupBarcode} onScan={onScan} />
      <div className="withdraw-cart-add">
        <label>จำนวนที่เบิก{selected && ` (${selected.baseUnit})`}
          <input type="number" min="1" step="1" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        </label>
        <button type="button" className="button ghost" disabled={!selected || Number(quantity) < 1} onClick={add}>
          <Plus size={17} aria-hidden="true" /> เพิ่มในรายการ
        </button>
      </div>

      <h3 className="withdraw-cart-title">รายการที่จะเบิก ({total})</h3>
      {total === 0 ? <p className="product-picker-empty">ยังไม่มีรายการ: เลือกสินค้าแล้วกด &quot;เพิ่มในรายการ&quot;</p> : (
        <ul className="withdraw-cart-list">
          {cart.map((item) => (
            <li key={item.productId} data-testid="cart-line">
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
            </li>
          ))}
        </ul>
      )}
      {problems.length > 0 && <div className="inline-error" role="alert">{problems.map((p) => <p key={p}>{p}</p>)}</div>}

      <label className="withdraw-cart-ref">ผู้เบิก / แผนก / ผู้ป่วย
        <input value={reference} maxLength={160} placeholder="ไม่บังคับ" onChange={(e) => setReference(e.target.value)} />
      </label>
      <div className="toolbar">
        <button type="button" className="button primary" disabled={busy || !total || problems.length > 0} onClick={() => setReviewing(true)}>ตกลง</button>
      </div>

      {reviewing && (
        <div className="photo-viewer" role="dialog" aria-modal="true" aria-label="สรุปรายการเบิก" onClick={() => setReviewing(false)}>
          <div className="withdraw-summary" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="photo-viewer-close" aria-label="ปิด" onClick={() => setReviewing(false)}><X size={18} /></button>
            <h3><ClipboardCheck size={20} aria-hidden="true" /> สรุปรายการเบิก</h3>
            <table>
              <thead><tr><th>สินค้า</th><th className="num">จำนวน</th></tr></thead>
              <tbody>{cart.map((item) => (
                <tr key={item.productId}><td>{item.productName}</td><td className="num">{`${item.quantity} ${item.baseUnit}`}</td></tr>
              ))}</tbody>
            </table>
            <p className="withdraw-summary-meta">รวม {total} รายการ{reference.trim() && <> · ผู้เบิก <strong>{reference.trim()}</strong></>}</p>
            <div className="toolbar">
              <button type="button" className="button ghost" onClick={() => setReviewing(false)}>กลับไปแก้ไข</button>
              <button type="button" className="button primary" disabled={busy} onClick={() => { setReviewing(false); onConfirm(reference.trim()); }}>
                ยืนยันเบิก {total} รายการ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
