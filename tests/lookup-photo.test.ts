import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { runWarehouseAction } from "@/lib/warehouse-service";
import { fakeSupabase } from "./support/fake-supabase";

const ADMIN = "U" + "a".repeat(32);
const setup = (photos: Record<string, unknown>[]) => fakeSupabase({
  warehouse_users: [{ line_user_id: ADMIN, display_name: "A", role: "ADMIN", active: true }],
  products: [{ product_id: "p1", sku: "MTH-0001", product_name: "Senka", category: "เวชภัณฑ์", base_unit: "ชิ้น", min_stock: 0, active: true, balance: 5 }],
  barcodes: [{ barcode: "4550516621269", product_id: "p1", file_path: "p1.png" }],
  product_photos: photos,
});
const lookup = (db: ReturnType<typeof setup>) =>
  runWarehouseAction(db.client as unknown as SupabaseClient, { action: "lookupBarcode", barcode: "4550516621269" }, ADMIN);

describe("lookupBarcode", () => {
  it("includes the product photo so the scan page shows its picture", async () => {
    const { item } = await lookup(setup([{ product_id: "p1", file_path: "p1/x.jpg" }])) as { item: { photoUrl?: string; barcode?: string } };
    expect(item.photoUrl).toBe("https://signed/product-photos/p1/x.jpg");
    expect(item.barcode).toBe("4550516621269");
  });
  it("works without a photo", async () => {
    const { item } = await lookup(setup([])) as { item: { photoUrl?: string } };
    expect(item.photoUrl).toBeUndefined();
  });
  it("finds a code the scanner sent with an Enter and a symbology tag", async () => {
    const db = setup([]);
    const { item } = await runWarehouseAction(db.client as unknown as SupabaseClient,
      { action: "lookupBarcode", barcode: "]E04550516621269\r\n" }, ADMIN) as { item: { productId: string; barcode: string } };
    expect(item.productId).toBe("p1");
    expect(item.barcode).toBe("4550516621269");
  });
});

describe("setProductPhoto", () => {
  it("returns a link to the new photo, not the replaced one", async () => {
    const db = setup([{ product_id: "p1", file_path: "p1/old.jpg" }]);
    const result = await runWarehouseAction(db.client as unknown as SupabaseClient,
      { action: "setProductPhoto", productId: "p1", jpeg: "/9j/AAAA" }, ADMIN) as { photoUrl?: string };
    expect(db.uploaded).toHaveLength(1);
    expect(result.photoUrl).toBe(`https://signed/${db.uploaded[0]}`);
    expect(result.photoUrl).not.toContain("old.jpg");
    expect(db.removed).toContain("product-photos/p1/old.jpg");
  });
});
