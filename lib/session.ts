import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Our own signed session cookie. LINE verifies the ID token once at /api/session;
 * after that each request only checks this HMAC, with no call to LINE.
 * The cookie holds only the LINE user ID: role and active state are still read
 * from the database on every request, so an admin's change applies at once.
 */

export const SESSION_COOKIE = "wh_session";
export const SESSION_MAX_AGE = 8 * 60 * 60; // one shift, in seconds

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("SESSION_SECRET is missing or shorter than 32 characters");
  return value;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function sessionConfigured() {
  return (process.env.SESSION_SECRET?.length ?? 0) >= 32;
}

export function createSession(lineUserId: string, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ sub: lineUserId, exp: now + SESSION_MAX_AGE * 1000 })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readSession(value: string | undefined, now = Date.now()): string | null {
  if (!value || value.length > 512) return null;
  const [payload, signature, extra] = value.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof claims.sub !== "string" || typeof claims.exp !== "number" || claims.exp <= now) return null;
    return claims.sub;
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE,
};
