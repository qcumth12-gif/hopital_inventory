import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { runWarehouseAction } from "@/lib/warehouse-service";
import { fakeSupabase, type FakeOptions } from "./support/fake-supabase";

const ADMIN = "U" + "a".repeat(32);
const product = (id: string, balance: number, active = true, sku = "MTH-0001") =>
  ({ product_id: id, sku, product_name: "สบู่", category: "เวชภัณฑ์", base_unit: "ชิ้น", min_stock: 0, active, balance });

function setup(options: FakeOptions, extra: Record<string, Record<string, unknown>[]> = {}) {
  return fakeSupabase({
    warehouse_users: [{ line_user_id: ADMIN, display_name: "A", role: "ADMIN", active: true }],
    products: [product("p1", 0)],
    barcodes: [{ barcode: "8851234567890", product_id: "p1", file_path: "p1.png" }],
    product_photos: [{ product_id: "p1", file_path: "p1/x.jpg" }],
    inventory_transactions: [{ transaction_id: "t1", product_id: "p1", product_name: "สบู่" }],
    ...extra,
  }, options);
}
const act = (db: ReturnType<typeof setup>, body: Record<string, unknown>) =>
  runWarehouseAction(db.client as unknown as SupabaseClient, body, ADMIN);

const migrated: FakeOptions = { foreignKeys: [
  { table: "inventory_transactions", column: "product_id", references: "products", onDelete: "set null" },
  { table: "barcodes", column: "product_id", references: "products", onDelete: "cascade" },
  { table: "product_photos", column: "product_id", references: "products", onDelete: "cascade" },
] };
const original: FakeOptions = { foreignKeys: [
  { table: "inventory_transactions", column: "product_id", references: "products", onDelete: "restrict" },
  { table: "barcodes", column: "product_id", references: "products", onDelete: "restrict" },
  { table: "product_photos", column: "product_id", references: "products", onDelete: "restrict" },
] };

describe("deleteProduct", () => {
  it("removes the product, its barcode, photo and files, keeping history (after the SQL update)", async () => {
    const db = setup(migrated);
    await act(db, { action: "deleteProduct", productId: "p1" });
    expect(db.tables.products).toHaveLength(0);
    expect(db.tables.barcodes).toHaveLength(0);
    expect(db.tables.product_photos).toHaveLength(0);
    expect(db.tables.inventory_transactions[0]).toMatchObject({ product_name: "สบู่", product_id: null });
    expect(db.removed.sort()).toEqual(["barcode-labels/p1.png", "product-photos/p1/x.jpg"]);
  });
  it("still frees the barcode before the SQL update, hiding the product", async () => {
    const db = setup(original);
    await act(db, { action: "deleteProduct", productId: "p1" });
    expect(db.tables.barcodes).toHaveLength(0);
    expect(db.tables.product_photos).toHaveLength(0);
    expect(db.tables.products[0]).toMatchObject({ active: false });
    expect(db.tables.products[0].sku).not.toBe("MTH-0001"); // SKU freed for reuse too
  });
  it("refuses while stock remains and changes nothing", async () => {
    const db = setup(migrated, { products: [product("p1", 3)] });
    await expect(act(db, { action: "deleteProduct", productId: "p1" })).rejects.toThrow("PRODUCT_HAS_STOCK");
    expect(db.tables.barcodes).toHaveLength(1);
  });
});

describe("registerBarcode", () => {
  it("takes back a barcode still held by a deleted (hidden) product", async () => {
    const db = setup(original, {
      products: [product("old", 0, false, "MTH-0001"), product("new", 0, true, "MTH-0002")],
      barcodes: [{ barcode: "8851234567890", product_id: "old", file_path: null }],
    });
    await act(db, { action: "registerBarcode", productId: "new", barcode: "8851234567890" });
    expect(db.tables.barcodes).toEqual([{ barcode: "8851234567890", product_id: "new", file_path: null }]);
  });
  it("still refuses a barcode used by an active product", async () => {
    const db = setup(original, {
      products: [product("p1", 0, true, "MTH-0001"), product("new", 0, true, "MTH-0002")],
    });
    await expect(act(db, { action: "registerBarcode", productId: "new", barcode: "8851234567890" })).rejects.toThrow("BARCODE_ALREADY_ASSIGNED");
  });
});

describe("SKU of a deleted product", () => {
  it("can be given to another product", async () => {
    const db = setup(original, { products: [product("old", 0, false, "ABC-1"), product("p2", 0, true, "MTH-0002")] });
    await act(db, { action: "updateProduct", productId: "p2", sku: "abc-1", productName: "สบู่", category: "x", baseUnit: "ชิ้น", minStock: 0 });
    expect(db.tables.products.find((p) => p.product_id === "p2")?.sku).toBe("ABC-1");
    expect(db.tables.products.find((p) => p.product_id === "old")?.sku).not.toBe("ABC-1");
  });
});
