import { beforeAll, describe, expect, it } from "vitest";
import { createSession, readSession } from "@/lib/session";

beforeAll(() => { process.env.SESSION_SECRET = "x".repeat(40); });

describe("session cookie", () => {
  const id = "U" + "a".repeat(32);
  it("round-trips the LINE user ID", () => {
    expect(readSession(createSession(id))).toBe(id);
  });
  it("rejects a tampered cookie", () => {
    const [payload, sig] = createSession(id).split(".");
    const forged = Buffer.from(JSON.stringify({ sub: "U" + "b".repeat(32), exp: Date.now() + 1e6 })).toString("base64url");
    expect(readSession(`${forged}.${sig}`)).toBeNull();
    expect(readSession(`${payload}.${sig}x`)).toBeNull();
  });
  it("rejects an expired cookie", () => {
    expect(readSession(createSession(id, 0), Date.now())).toBeNull();
  });
});
