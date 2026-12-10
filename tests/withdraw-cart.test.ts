import { describe, expect, it } from "vitest";
import { addToCart, cartProblems, removeFromCart, setCartQuantity, withRequestIds, type CartItem } from "@/lib/withdraw-cart";

const glove = { productId: "g", productName: "ถุงมือ", baseUnit: "กล่อง", quantity: 10 };
const mask = { productId: "m", productName: "หน้ากาก", baseUnit: "ชิ้น", quantity: 3 };

describe("withdraw cart", () => {
  it("adds products and merges the same one", () => {
    let cart: CartItem[] = [];
    cart = addToCart(cart, glove, 2);
    cart = addToCart(cart, mask, 1);
    cart = addToCart(cart, glove, 3);
    expect(cart.map((i) => [i.productId, i.quantity])).toEqual([["g", 5], ["m", 1]]);
  });
  it("ignores quantities below one", () => {
    expect(addToCart([], glove, 0)).toEqual([]);
  });
  it("changes and removes lines, and a change forgets the request id", () => {
    let cart = withRequestIds(addToCart([], glove, 2), () => "id-1");
    expect(cart[0].requestId).toBe("id-1");
    cart = setCartQuantity(cart, "g", 4);
    expect(cart[0]).toMatchObject({ quantity: 4, requestId: undefined });
    expect(removeFromCart(cart, "g")).toEqual([]);
  });
  it("keeps existing request ids so a retry is not withdrawn twice", () => {
    const cart = withRequestIds([{ ...glove, quantity: 1, requestId: "keep" }, { ...mask, quantity: 1 }], () => "new");
    expect(cart.map((i) => i.requestId)).toEqual(["keep", "new"]);
  });
  it("reports lines asking for more than the stock", () => {
    const cart = addToCart(addToCart([], glove, 2), mask, 5);
    expect(cartProblems(cart, [glove, mask])).toEqual(["หน้ากาก: เบิกได้สูงสุด 3 ชิ้น"]);
  });
});
