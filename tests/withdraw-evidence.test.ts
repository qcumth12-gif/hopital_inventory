// @vitest-environment node
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { runWarehouseAction } from "@/lib/warehouse-service";
import { fakeSupabase, type FakeOptions } from "./support/fake-supabase";
import { fakeLotsRpc } from "./support/fake-lots";

const ADMIN = "U" + "a".repeat(32);
const STAFF = "U" + "b".repeat(32);
const jpeg = async () => (await sharp({ create: { width: 1600, height: 1200, channels: 3, background: "#ddd" } }).jpeg().toBuffer()).toString("base64");

function setup(options: FakeOptions = {}) {
  let seq = 0;
  const db = fakeSupabase({
    warehouse_users: [
      { line_user_id: ADMIN, display_name: "แอดมิน", role: "ADMIN", active: true },
      { line_user_id: STAFF, display_name: "พยาบาลเอ", role: "STAFF", active: true },
    ],
    products: [{ product_id: "p1", sku: "MTH-0001", product_name: "Syringe 1 ml", category: "ก", base_unit: "กล่อง", min_stock: 0, active: true, balance: 5, expiry_date: "2027-03-31" }],
    inventory_transactions: [],
    withdrawal_evidence: [],
    barcodes: [],
    product_photos: [],
  }, {
    rpc: (name, args, tables) => {
      if (name !== "warehouse_record_movement") return fakeLotsRpc(name, args, tables);
      const saved = tables.inventory_transactions.find((t) => t.request_id === args.p_request_id);
      const row = saved ?? { transaction_id: `t${++seq}`, request_id: args.p_request_id, created_at: "2026-12-21T03:00:00Z", product_id: args.p_product_id,
        product_name: "Syringe 1 ml", quantity: args.p_quantity, reference: args.p_reference, actor_line_user_id: args.p_actor };
      if (!saved) tables.inventory_transactions.push(row);
      return { data: { transactionId: row.transaction_id }, error: null };
    },
    ...options,
  });
  const as = (user: string) => (body: Record<string, unknown>) => runWarehouseAction(db.client as unknown as SupabaseClient, body, user);
  return { db, staff: as(STAFF), admin: as(ADMIN) };
}

describe("withdrawal evidence", () => {
  it("refuses a withdrawal without a photo, before any stock moves", async () => {
    const { db, staff } = setup();
    await expect(staff({ action: "withdrawStock", productId: "p1", quantity: 1, requestId: "r1" })).rejects.toThrow("EVIDENCE_REQUIRED");
    expect(db.tables.inventory_transactions).toHaveLength(0);
  });

  it("stores the photo as WebP and links it to the withdrawal; a retry keeps one file", async () => {
    const { db, staff } = setup();
    const photo = await jpeg();
    await staff({ action: "withdrawStock", productId: "p1", quantity: 2, requestId: "r1", evidenceJpeg: photo });
    await staff({ action: "withdrawStock", productId: "p1", quantity: 2, requestId: "r1", evidenceJpeg: photo });
    expect(db.tables.inventory_transactions).toHaveLength(1);
    expect(db.tables.withdrawal_evidence).toHaveLength(1);
    const path = `withdraw-evidence/${db.tables.withdrawal_evidence[0].file_path}`;
    expect(path).toMatch(/\.webp$/);
    expect((await sharp(db.files[path]).metadata()).format).toBe("webp");
  });

  it("says the SQL update is needed when the evidence store is missing", async () => {
    const { db, staff } = setup();
    const client = db.client as unknown as { storage: { from: (b: string) => unknown } };
    const real = client.storage.from;
    client.storage.from = (bucket: string) => bucket === "withdraw-evidence"
      ? { upload: async () => ({ data: null, error: { message: "Bucket not found" } }) } : real(bucket);
    await expect(staff({ action: "withdrawStock", productId: "p1", quantity: 1, requestId: "r1", evidenceJpeg: await jpeg() })).rejects.toThrow("EVIDENCE_NEEDS_SQL");
    expect(db.tables.inventory_transactions).toHaveLength(0);
  });

  it("lets an admin see who withdrew what with the photo, and acknowledge it", async () => {
    const { staff, admin } = setup();
    await staff({ action: "withdrawStock", productId: "p1", quantity: 2, reference: "ward 3", requestId: "r1", evidenceJpeg: await jpeg() });
    const { items } = await admin({ action: "listWithdrawals" }) as { items: Record<string, unknown>[] };
    expect(items[0]).toMatchObject({ productName: "Syringe 1 ml", sku: "MTH-0001", quantity: 2, unit: "กล่อง", operator: "พยาบาลเอ",
      reference: "ward 3", expiryDate: "2027-03-31" });
    expect(items[0].photoUrl).toMatch(/^https:\/\/signed\/withdraw-evidence\//);
    expect(items[0].acknowledgedAt).toBeUndefined();

    const done = await admin({ action: "acknowledgeWithdrawals", transactionIds: [items[0].transactionId] }) as { acknowledged: number };
    expect(done.acknowledged).toBe(1);
    const again = await admin({ action: "acknowledgeWithdrawals", transactionIds: [items[0].transactionId] }) as { acknowledged: number };
    expect(again.acknowledged).toBe(0);
    const after = (await admin({ action: "listWithdrawals" }) as { items: Record<string, unknown>[] }).items[0];
    expect(after.acknowledgedBy).toBe("แอดมิน");
  });

  it("keeps the review for admins only", async () => {
    const { staff } = setup();
    await expect(staff({ action: "listWithdrawals" })).rejects.toThrow("FORBIDDEN");
    await expect(staff({ action: "acknowledgeWithdrawals", transactionIds: ["t1"] })).rejects.toThrow("FORBIDDEN");
  });
});

describe("product expiry date", () => {
  it("saves, shows and clears the expiry date", async () => {
    const { admin } = setup();
    const base = { action: "updateProduct", productId: "p1", sku: "MTH-0001", productName: "Syringe 1 ml", category: "ก", baseUnit: "กล่อง", minStock: 0 };
    const set = await admin({ ...base, expiryDate: "2028-02-29" }) as { item: { expiryDate?: string } };
    expect(set.item.expiryDate).toBe("2028-02-29");
    const cleared = await admin({ ...base, expiryDate: "" }) as { item: { expiryDate?: string } };
    expect(cleared.item.expiryDate).toBeUndefined();
    await expect(admin({ ...base, expiryDate: "2027-02-30" })).rejects.toThrow("INVALID_DATE");
  });
});
