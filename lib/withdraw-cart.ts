export type CartProduct = { productId: string; productName: string; baseUnit: string; quantity: number };
/** One line to withdraw. `quantity` is the amount to take; `requestId` makes a retry safe. */
export type CartItem = {
  productId: string; productName: string; baseUnit: string; quantity: number; requestId?: string;
  /** Withdrawals: photo (JPEG base64) of the expiry date on the box. */
  evidence?: string;
  /** Receipts: how many boxes expire when (rows of the form; the rest has no date). */
  lots?: { expiryDate: string; quantity: string }[];
};

export function addToCart(cart: CartItem[], product: CartProduct, quantity: number): CartItem[] {
  if (!Number.isInteger(quantity) || quantity < 1) return cart;
  const existing = cart.find((i) => i.productId === product.productId);
  if (existing) return setCartQuantity(cart, product.productId, existing.quantity + quantity);
  const { productId, productName, baseUnit } = product;
  return [...cart, { productId, productName, baseUnit, quantity }];
}

export function setCartQuantity(cart: CartItem[], productId: string, quantity: number): CartItem[] {
  // A different amount is a different request, so it needs a fresh id.
  return cart.map((i) => (i.productId === productId ? { ...i, quantity, requestId: undefined } : i));
}

export const removeFromCart = (cart: CartItem[], productId: string) => cart.filter((i) => i.productId !== productId);

export function withRequestIds(cart: CartItem[], newId: () => string): CartItem[] {
  return cart.map((i) => (i.requestId ? i : { ...i, requestId: newId() }));
}

/** Lines that cannot be withdrawn as they stand, as messages. */
export function cartProblems(cart: CartItem[], stock: CartProduct[]): string[] {
  return cart.flatMap((item) => {
    const available = stock.find((p) => p.productId === item.productId)?.quantity ?? 0;
    if (!Number.isInteger(item.quantity) || item.quantity < 1) return [`${item.productName}: จำนวนต้องเป็นเลขเต็มตั้งแต่ 1`];
    return item.quantity > available ? [`${item.productName}: เบิกได้สูงสุด ${available} ${item.baseUnit}`] : [];
  });
}
