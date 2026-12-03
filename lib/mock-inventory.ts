import { mockBarcodes, mockProducts, mockTransactions } from "@/data/mock-data";
import type { CheckoutItem, CheckoutResult, InventoryError, Product } from "@/types/inventory";

type OperationResult = CheckoutResult | InventoryError;

function payloadKey(items: CheckoutItem[]) {
  return JSON.stringify([...items].sort((a, b) => a.productId.localeCompare(b.productId)));
}

export function stockStatus(product: Product) {
  if (product.quantity === 0) return "out" as const;
  if (product.quantity <= product.minStock) return "low" as const;
  return "normal" as const;
}

export function createInventoryStore() {
  const products = mockProducts.map((product) => ({ ...product }));
  const operations = new Map<string, { payload: string; result: OperationResult }>();

  return {
    products,
    transactions: mockTransactions.map((transaction) => ({ ...transaction })),
    getProduct(productId: string) {
      return products.find((product) => product.productId === productId);
    },
    findByBarcode(code: string) {
      const barcode = mockBarcodes.find((item) => item.active && item.barcode === code);
      const product = barcode && products.find((item) => item.productId === barcode.productId);
      return barcode && product ? { product, quantityPerScan: barcode.quantityPerScan, barcode } : undefined;
    },
    checkout(requestId: string, items: CheckoutItem[]): OperationResult {
      const payload = payloadKey(items);
      const existing = operations.get(requestId);
      if (existing) {
        if (existing.payload !== payload) return { success: false, code: "REQUEST_CONFLICT", message: "รหัสคำขอถูกใช้กับข้อมูลอื่นแล้ว" };
        return existing.result;
      }
      if (!items.length || items.some((item) => !Number.isInteger(item.quantity) || item.quantity <= 0)) {
        return { success: false, code: "INVALID_QUANTITY", message: "จำนวนต้องเป็นจำนวนเต็มมากกว่า 0" };
      }
      const resolved = items.map((item) => ({ item, product: products.find((product) => product.productId === item.productId) }));
      if (resolved.some(({ product }) => product?.trackLot)) return { success: false, code: "LOT_WORKFLOW_REQUIRED", message: "สินค้านี้ต้องเลือก Lot ก่อนเบิก" };
      if (resolved.some(({ item, product }) => !product || product.quantity < item.quantity)) return { success: false, code: "INSUFFICIENT_STOCK", message: "จำนวนคงเหลือไม่เพียงพอ" };

      const result: CheckoutResult = {
        success: true,
        transactionId: `TX-MOCK-${String(operations.size + 1).padStart(4, "0")}`,
        items: resolved.map(({ item, product }) => {
          product!.quantity -= item.quantity;
          return { productId: item.productId, quantity: item.quantity, balanceAfter: product!.quantity };
        }),
      };
      operations.set(requestId, { payload, result });
      return result;
    },
  };
}

export const inventory = createInventoryStore();
