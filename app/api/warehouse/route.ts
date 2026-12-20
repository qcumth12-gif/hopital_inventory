import { NextRequest, NextResponse } from "next/server";
import { readSession, SESSION_COOKIE, sessionConfigured } from "@/lib/session";
import { runWarehouseAction, warehouseConfigured, warehouseDatabase, WarehouseError } from "@/lib/warehouse-service";

const actions = new Set([
  "getCurrentUser", "getDashboard", "listProducts", "listTransactions", "listMonthMovements", "createProduct", "updateProduct", "deleteProduct",
  "receiveStock", "withdrawStock", "listUsers", "createUser", "updateUser", "deleteUser",
  "lookupBarcode", "allocateBarcode", "attachBarcodePng", "registerBarcode",
  "setProductPhoto", "getProductPhoto", "removeBarcode", "convertPhotosToWebp", "listWithdrawals", "acknowledgeWithdrawals", "setProductLots",
]);

function reply(code: string, status: number) {
  return NextResponse.json({ success: false, code }, { status });
}

export async function POST(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return reply("FORBIDDEN", 403);
  if (!warehouseConfigured() || !sessionConfigured()) return reply("NOT_CONFIGURED", 503);
  // LINE is checked once at /api/session; here only our signed cookie is checked.
  const actorLineUserId = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!actorLineUserId) return reply("UNAUTHORIZED", 401);
  const raw = await request.text();
  if (raw.length > 1_500_000) return reply("FILE_TOO_LARGE", 413);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply("INVALID_INPUT", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body) || !actions.has(body.action)) {
    return reply("INVALID_INPUT", 400);
  }

  try {
    const result = await runWarehouseAction(warehouseDatabase(), body, actorLineUserId);
    return NextResponse.json({ success: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof WarehouseError) {
      const status = error.code === "FORBIDDEN" || error.code === "PENDING_APPROVAL" ? 403 : 400;
      return NextResponse.json({ success: false, code: error.code }, {
        status,
        headers: { "Cache-Control": "no-store" },
      });
    }
    console.error("Warehouse request failed:", error instanceof Error ? error.message : "unknown error");
    return reply("SERVICE_UNAVAILABLE", 502);
  }
}
