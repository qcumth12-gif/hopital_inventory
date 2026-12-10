import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", async () => ({
  ...(await vi.importActual<object>("next/server")),
  connection: async () => {},
}));
import { GET } from "@/app/api/health/route";

const names = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SESSION_SECRET", "LINE_CHANNEL_ID", "NEXT_PUBLIC_LIFF_ID"];
afterEach(() => { for (const n of names) delete process.env[n]; });

describe("GET /api/health", () => {
  it("names what is missing without leaking values", async () => {
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SESSION_SECRET = "short";
    const response = await GET();
    const text = await response.text();
    expect(response.status).toBe(503);
    expect(JSON.parse(text).checks.SUPABASE_SERVICE_ROLE_KEY).toBe(false);
    expect(JSON.parse(text).checks.SESSION_SECRET).toMatch(/too short/);
    expect(text).not.toContain("example.supabase.co");
    expect(text).not.toContain("short\"");
  });
  it("is ready when everything is set", async () => {
    for (const n of names) process.env[n] = "x".repeat(40);
    const response = await GET();
    expect(response.status).toBe(200);
    expect((await response.json()).ready).toBe(true);
  });
});
