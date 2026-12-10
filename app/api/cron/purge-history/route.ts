import { timingSafeEqual } from "node:crypto";
import { connection, NextResponse } from "next/server";
import { retentionCutoff } from "@/lib/retention";
import { warehouseConfigured, warehouseDatabase } from "@/lib/warehouse-service";

const noStore = { "Cache-Control": "no-store" };

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  return secret.length >= 16 && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

// Called daily by Vercel Cron (see vercel.json). Deletes receive/withdraw records older than one year;
// product balances are stored on the product, so stock levels do not change.
export async function GET(request: Request) {
  await connection();
  if (!authorized(request)) return NextResponse.json({ success: false, code: "UNAUTHORIZED" }, { status: 401, headers: noStore });
  if (!warehouseConfigured()) return NextResponse.json({ success: false, code: "NOT_CONFIGURED" }, { status: 503, headers: noStore });
  const cutoff = retentionCutoff(new Date()).toISOString();
  const { data, error } = await warehouseDatabase().from("inventory_transactions")
    .delete().lt("created_at", cutoff).select("transaction_id");
  if (error) {
    console.error("purge-history failed", error.message);
    return NextResponse.json({ success: false, code: "SERVICE_UNAVAILABLE" }, { status: 502, headers: noStore });
  }
  return NextResponse.json({ success: true, deleted: data?.length ?? 0, before: cutoff }, { headers: noStore });
}
