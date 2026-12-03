import { createInventoryStore } from "@/lib/mock-inventory";

describe("mock inventory rules", () => {
  it("preserves a leading-zero barcode and returns its conversion", () => {
    const store = createInventoryStore();
    const result = store.findByBarcode("0880123456789");
    expect(result?.product.sku).toBe("MED-001");
    expect(result?.quantityPerScan).toBe(1);
  });

  it("rejects the full cart when one item has insufficient stock", () => {
    const store = createInventoryStore();
    const before = store.getProduct("P0001")!.quantity;
    const result = store.checkout("REQ-ATOMIC", [
      { productId: "P0001", quantity: 2 },
      { productId: "P0003", quantity: 999 },
    ]);
    expect(result).toMatchObject({ success: false, code: "INSUFFICIENT_STOCK" });
    expect(store.getProduct("P0001")!.quantity).toBe(before);
  });

  it("returns the same result without a second deduction for an identical retry", () => {
    const store = createInventoryStore();
    const first = store.checkout("REQ-SAME", [{ productId: "P0001", quantity: 2 }]);
    const afterFirst = store.getProduct("P0001")!.quantity;
    const retry = store.checkout("REQ-SAME", [{ productId: "P0001", quantity: 2 }]);
    expect(retry).toEqual(first);
    expect(store.getProduct("P0001")!.quantity).toBe(afterFirst);
  });

  it("rejects reuse of a request ID with a different payload", () => {
    const store = createInventoryStore();
    store.checkout("REQ-CONFLICT", [{ productId: "P0001", quantity: 1 }]);
    expect(store.checkout("REQ-CONFLICT", [{ productId: "P0001", quantity: 2 }]))
      .toMatchObject({ success: false, code: "REQUEST_CONFLICT" });
  });

  it("blocks normal checkout for a lot-tracked product", () => {
    const store = createInventoryStore();
    expect(store.checkout("REQ-LOT", [{ productId: "P0018", quantity: 1 }]))
      .toMatchObject({ success: false, code: "LOT_WORKFLOW_REQUIRED" });
  });
});
