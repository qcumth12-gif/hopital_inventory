// @vitest-environment node
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { runWarehouseAction } from "@/lib/warehouse-service";
import { fakeSupabase } from "./support/fake-supabase";
import { fakeLotsRpc } from "./support/fake-lots";

const STAFF = "U" + "b".repeat(32);
type P = { quantity: number; expiryDate?: string; lots: { expiryDate?: string; quantity: number }[] };

function setup(balance = 0) {
  let seq = 0;
  const db = fakeSupabase({
    warehouse_users: [{ line_user_id: STAFF, display_name: "เอ", role: "STAFF", active: true }],
    products: [{ product_id: "g", sku: "MTH-1", product_name: "ถุงมือ", category: "ก", base_unit: "กล่อง", min_stock: 0, active: true, balance, created_at: "2026-01-01" }],
    inventory_transactions: [], withdrawal_evidence: [], barcodes: [], product_photos: [],
  }, {
    rpc: (name, args, tables) => {
      if (name !== "warehouse_record_movement") return fakeLotsRpc(name, args, tables);
      const product = tables.products.find((p) => p.product_id === args.p_product_id)!;
      const saved = tables.inventory_transactions.find((t) => t.request_id === args.p_request_id);
      if (saved) return { data: { transactionId: saved.transaction_id }, error: null };
      const q = args.p_quantity as number;
      if (args.p_type === "OUT" && q > (product.balance as number)) return { data: null, error: { code: "P0001", message: "INSUFFICIENT_STOCK" } };
      product.balance = (product.balance as number) + (args.p_type === "IN" ? q : -q);
      const row = { transaction_id: `t${++seq}`, request_id: args.p_request_id, product_id: args.p_product_id, quantity: q };
      tables.inventory_transactions.push(row);
      return { data: { transactionId: row.transaction_id }, error: null };
    },
  });
  const act = (body: Record<string, unknown>) => runWarehouseAction(db.client as unknown as SupabaseClient, body, STAFF);
  const product = async () => ((await act({ action: "listProducts" })) as { items: P[] }).items[0];
  return { db, act, product };
}
const photo = async () => (await sharp({ create: { width: 40, height: 40, channels: 3, background: "#fff" } }).jpeg().toBuffer()).toString("base64");

describe("stock lots (several expiry dates per product)", () => {
  it("receives boxes with different expiry dates and shows the earliest as the product's", async () => {
    const { act, product } = setup();
    await act({ action: "receiveStock", productId: "g", quantity: 3, requestId: "r1",
      lots: [{ expiryDate: "2026-12-13", quantity: 1 }, { expiryDate: "2026-12-12", quantity: 1 }] });
    const p = await product();
    expect(p.quantity).toBe(3);
    expect(p.expiryDate).toBe("2026-12-12");
    expect(p.lots).toEqual([{ expiryDate: "2026-12-12", quantity: 1 }, { expiryDate: "2026-12-13", quantity: 1 }, { quantity: 1 }]);
  });

  it("takes a withdrawal from the box that expires first, and says which", async () => {
    const { act, product } = setup();
    await act({ action: "receiveStock", productId: "g", quantity: 2, requestId: "r1",
      lots: [{ expiryDate: "2026-12-13", quantity: 1 }, { expiryDate: "2026-12-12", quantity: 1 }] });
    const out = await act({ action: "withdrawStock", productId: "g", quantity: 1, requestId: "w1", evidenceJpeg: await photo() }) as { picks: unknown };
    expect(out.picks).toEqual([{ expiryDate: "2026-12-12", quantity: 1 }]);
    // A retry does not take a second box.
    await act({ action: "withdrawStock", productId: "g", quantity: 1, requestId: "w1", evidenceJpeg: await photo() });
    expect((await product()).lots).toEqual([{ expiryDate: "2026-12-13", quantity: 1 }]);
  });

  it("refuses lots adding up to more than received", async () => {
    const { act } = setup();
    await expect(act({ action: "receiveStock", productId: "g", quantity: 1, requestId: "r1", lots: [{ expiryDate: "2027-01-01", quantity: 2 }] }))
      .rejects.toThrow("INVALID_LOTS");
  });

  it("sets expiry dates for stock already on the shelf; the rest stays undated", async () => {
    const { act, product } = setup(5);
    expect((await product()).lots).toEqual([{ quantity: 5 }]);
    await act({ action: "setProductLots", productId: "g", lots: [{ expiryDate: "2027-02-01", quantity: 2 }, { expiryDate: "2027-01-01", quantity: 2 }] });
    const p = await product();
    expect(p.lots).toEqual([{ expiryDate: "2027-01-01", quantity: 2 }, { expiryDate: "2027-02-01", quantity: 2 }, { quantity: 1 }]);
    await expect(act({ action: "setProductLots", productId: "g", lots: [{ expiryDate: "2027-01-01", quantity: 6 }] })).rejects.toThrow("LOTS_EXCEED_STOCK");
  });
});
