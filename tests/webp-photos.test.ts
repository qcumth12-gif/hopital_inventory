// @vitest-environment node
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { runWarehouseAction } from "@/lib/warehouse-service";
import { fakeSupabase, type FakeOptions } from "./support/fake-supabase";

const ADMIN = "U" + "a".repeat(32);
const jpeg = () => sharp({ create: { width: 1200, height: 900, channels: 3, background: "#3a8" } }).jpeg({ quality: 95 }).toBuffer();
const setup = (photos: Record<string, unknown>[], options: FakeOptions = {}) => {
  const db = fakeSupabase({
    warehouse_users: [{ line_user_id: ADMIN, display_name: "A", role: "ADMIN", active: true }],
    products: ["p1", "p2"].map((id) => ({ product_id: id, sku: id, product_name: id, category: "ก", base_unit: "ชิ้น", min_stock: 0, active: true, balance: 0 })),
    barcodes: [],
    product_photos: photos,
  }, options);
  return { db, act: (body: Record<string, unknown>) => runWarehouseAction(db.client as unknown as SupabaseClient, body, ADMIN) };
};

describe("WebP product photos", () => {
  it("stores a taken photo as a smaller WebP, at most 800px", async () => {
    const { db, act } = setup([]);
    const original = await jpeg();
    await act({ action: "setProductPhoto", productId: "p1", jpeg: original.toString("base64") });
    const [path] = db.uploaded;
    expect(path).toMatch(/^product-photos\/p1\/.+\.webp$/);
    const meta = await sharp(db.files[path]).metadata();
    expect(meta.format).toBe("webp");
    expect(Math.max(meta.width!, meta.height!)).toBeLessThanOrEqual(800);
    expect(db.files[path].length).toBeLessThan(original.length);
    expect(db.tables.product_photos[0].file_path).toBe(path.replace("product-photos/", ""));
  });

  it("keeps the JPEG while the bucket does not take WebP yet", async () => {
    const { db, act } = setup([], { refusedTypes: ["image/webp"] });
    await act({ action: "setProductPhoto", productId: "p1", jpeg: (await jpeg()).toString("base64") });
    expect(db.uploaded).toHaveLength(1);
    expect(db.uploaded[0]).toMatch(/\.jpg$/);
  });

  it("converts old photos and removes the JPEGs", async () => {
    const files = { "product-photos/p1/a.jpg": await jpeg(), "product-photos/p2/b.jpg": await jpeg() };
    const { db, act } = setup([{ product_id: "p1", file_path: "p1/a.jpg" }, { product_id: "p2", file_path: "p2/b.jpg" }], { files });
    const result = await act({ action: "convertPhotosToWebp" }) as { converted: number; remaining: number; savedBytes: number };
    expect(result).toMatchObject({ converted: 2, remaining: 0 });
    expect(result.savedBytes).toBeGreaterThan(0);
    expect(db.tables.product_photos.every((row) => String(row.file_path).endsWith(".webp"))).toBe(true);
    expect(db.removed.sort()).toEqual(["product-photos/p1/a.jpg", "product-photos/p2/b.jpg"]);
  });

  it("asks for the SQL update when the bucket refuses WebP", async () => {
    const { act } = setup([{ product_id: "p1", file_path: "p1/a.jpg" }], { files: { "product-photos/p1/a.jpg": await jpeg() }, refusedTypes: ["image/webp"] });
    await expect(act({ action: "convertPhotosToWebp" })).rejects.toThrow("WEBP_NEEDS_SQL");
  });
});
