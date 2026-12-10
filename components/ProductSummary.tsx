"use client";

import { ImageIcon } from "lucide-react";

type Item = { productName: string; baseUnit: string; quantity: number; photoUrl?: string };

/** The always-visible line of a product row: photo icon, name and balance. */
export function ProductSummary({ product, onShowPhoto }: { product: Item; onShowPhoto(): void }) {
  return (
    <summary className="product-summary">
      {product.photoUrl ? (
        <button type="button" className="stock-photo has-photo" aria-label={`ดูรูป ${product.productName}`}
          onClick={(event) => { event.preventDefault(); onShowPhoto(); }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URL */}
          <img src={product.photoUrl} alt={product.productName} loading="lazy" decoding="async" />
        </button>
      ) : (
        <span className="stock-photo" aria-hidden="true"><ImageIcon size={16} /></span>
      )}
      <span className="product-summary-name">{product.productName}</span>
      <span className="product-summary-qty">{product.quantity} {product.baseUnit}</span>
    </summary>
  );
}
