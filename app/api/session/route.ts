import { NextRequest, NextResponse } from "next/server";
import { verifyLineIdToken } from "@/lib/line-auth";
import { createSession, SESSION_COOKIE, sessionConfigured, sessionCookieOptions } from "@/lib/session";
import { runWarehouseAction, warehouseConfigured, warehouseDatabase, WarehouseError } from "@/lib/warehouse-service";

const noStore = { "Cache-Control": "no-store" };

function reply(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: noStore });
}

// Log in: verify the LINE ID token once, then hand out our own session cookie.
export async function POST(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return reply({ success: false, code: "FORBIDDEN" }, 403);
  if (!warehouseConfigured() || !sessionConfigured() || !process.env.LINE_CHANNEL_ID) {
    return reply({ success: false, code: "NOT_CONFIGURED" }, 503);
  }
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token || token.length > 4096) return reply({ success: false, code: "UNAUTHORIZED" }, 401);
  let displayName: unknown;
  try {
    displayName = (await request.json())?.displayName;
  } catch {
    displayName = undefined;
  }

  try {
    const lineUserId = await verifyLineIdToken(token);
    if (!lineUserId) return reply({ success: false, code: "UNAUTHORIZED" }, 401);
    try {
      const { user } = await runWarehouseAction(warehouseDatabase(), { action: "getCurrentUser", displayName }, lineUserId);
      const response = reply({ success: true, user });
      response.cookies.set(SESSION_COOKIE, createSession(lineUserId), sessionCookieOptions);
      return response;
    } catch (error) {
      // Not approved yet: show the user their LINE ID so they can send it to an admin.
      if (error instanceof WarehouseError) return reply({ success: false, code: error.code, lineUserId }, 403);
      throw error;
    }
  } catch (error) {
    console.error("Login failed:", error instanceof Error ? error.message : "unknown error");
    return reply({ success: false, code: "SERVICE_UNAVAILABLE" }, 502);
  }
}

// Log out.
export async function DELETE() {
  const response = reply({ success: true });
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
  return response;
}
