import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { runWarehouseAction } from "@/lib/warehouse-service";
import { fakeSupabase } from "./support/fake-supabase";

const ADMIN = "U" + "a".repeat(32);
const product = (id: string) => ({ product_id: id, sku: `MTH-${id}`, product_name: id, category: "เวชภัณฑ์", base_unit: "ชิ้น", min_stock: 0, active: true, balance: 0 });
const setup = (oneBarcodePerProduct = false) => {
  const db = fakeSupabase({
    warehouse_users: [{ line_user_id: ADMIN, display_name: "A", role: "ADMIN", active: true }],
    products: [product("p1"), product("p2")],
    barcodes: [{ barcode: "8851111111111", product_id: "p1", file_path: "p1.png" }, { barcode: "8852222222222", product_id: "p2", file_path: null }],
    product_photos: [],
  }, { oneBarcodePerProduct });
  const act = (body: Record<string, unknown>) => runWarehouseAction(db.client as unknown as SupabaseClient, body, ADMIN);
  return { db, act };
};

describe("several barcodes per product", () => {
  it("adds a second barcode, finds the product by either, and lists the label's one first", async () => {
    const { act } = setup();
    const added = await act({ action: "registerBarcode", productId: "p1", barcode: "0123", add: true }) as { barcodes: string[] };
    expect(added.barcodes.sort()).toEqual(["0123", "8851111111111"]);
    const found = await act({ action: "lookupBarcode", barcode: "0123" }) as { item: { productId: string } };
    expect(found.item.productId).toBe("p1");
    const { items } = await act({ action: "listProducts" }) as { items: { productId: string; barcode?: string; barcodes: string[] }[] };
    const p1 = items.find((p) => p.productId === "p1")!;
    expect(p1.barcode).toBe("8851111111111");
    expect(p1.barcodes).toEqual(["8851111111111", "0123"]);
  });

  it("refuses a barcode another product holds", async () => {
    const { act } = setup();
    await expect(act({ action: "registerBarcode", productId: "p1", barcode: "8852222222222", add: true })).rejects.toThrow("BARCODE_ALREADY_ASSIGNED");
  });

  it("says the SQL update is needed while the database allows only one", async () => {
    const { act } = setup(true);
    await expect(act({ action: "registerBarcode", productId: "p1", barcode: "0123", add: true })).rejects.toThrow("ONE_BARCODE_ONLY");
  });

  it("removes one barcode and its label file", async () => {
    const { db, act } = setup();
    await act({ action: "registerBarcode", productId: "p1", barcode: "0123", add: true });
    const left = await act({ action: "removeBarcode", productId: "p1", barcode: "8851111111111" }) as { barcodes: string[] };
    expect(left.barcodes).toEqual(["0123"]);
    expect(db.removed).toContain("barcode-labels/p1.png");
    await expect(act({ action: "lookupBarcode", barcode: "8851111111111" })).rejects.toThrow("BARCODE_NOT_FOUND");
  });
});
