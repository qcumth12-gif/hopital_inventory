import { NextRequest, NextResponse } from "next/server";
import { verifyLineIdToken } from "@/lib/line-auth";

const actions = new Set([
  "getCurrentUser", "listProducts", "listTransactions", "createProduct", "updateProduct", "deleteProduct",
  "receiveStock", "withdrawStock", "listUsers", "createUser", "updateUser", "deleteUser",
  "lookupBarcode", "allocateBarcode", "attachBarcodePng", "registerBarcode",
  "setProductPhoto", "getProductPhoto", "identify",
]);

function reply(code: string, status: number) {
  return NextResponse.json({ success: false, code }, { status });
}

export async function POST(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return reply("FORBIDDEN", 403);
  const endpoint = process.env.APPS_SCRIPT_ENDPOINT;
  const secret = process.env.APPS_SCRIPT_SIGNING_SECRET;
  if (!endpoint || !secret || !process.env.LINE_CHANNEL_ID) return reply("NOT_CONFIGURED", 503);
  const raw = await request.text();
  if (raw.length > 1_500_000) return reply("FILE_TOO_LARGE", 413);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply("INVALID_INPUT", 400);
  }
  if (!body || !actions.has(body.action)) return reply("INVALID_INPUT", 400);

  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token || token.length > 4096) return reply("UNAUTHORIZED", 401);

  try {
    const actorLineUserId = await verifyLineIdToken(token);
    if (!actorLineUserId) return reply("UNAUTHORIZED", 401);
    if (body.action === "identify") {
      return NextResponse.json({ success: true, lineUserId: actorLineUserId }, {
        headers: { "Cache-Control": "no-store" },
      });
    }
    const response = await fetch(endpoint, {
      method: "POST",
      body: JSON.stringify({ ...body, actorLineUserId, secret }),
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok) return reply("SERVICE_UNAVAILABLE", 502);
    const result = await response.json();
    return NextResponse.json(result, {
      status: result.success ? 200 : result.code === "FORBIDDEN" || result.code === "PENDING_APPROVAL" ? 403 : 400,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return reply("SERVICE_UNAVAILABLE", 502);
  }
}
