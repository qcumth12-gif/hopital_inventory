import { describe, expect, it, vi, beforeEach } from "vitest";
import { retentionCutoff } from "@/lib/retention";

describe("retentionCutoff", () => {
  it("is one year before now", () =>
    expect(retentionCutoff(new Date("2026-12-11T05:00:00Z")).toISOString()).toBe("2025-12-11T05:00:00.000Z"));
  it("handles 29 February", () =>
    expect(retentionCutoff(new Date("2028-02-29T00:00:00Z")).toISOString()).toBe("2027-03-01T00:00:00.000Z"));
});

const deleted: { lt?: [string, string] } = {};
vi.mock("@/lib/warehouse-service", () => ({
  warehouseConfigured: () => true,
  warehouseDatabase: () => ({
    from: () => ({
      delete: () => ({
        lt: (col: string, value: string) => {
          deleted.lt = [col, value];
          return { select: async () => ({ data: [{ transaction_id: "a" }, { transaction_id: "b" }], error: null }) };
        },
      }),
    }),
  }),
}));
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), connection: async () => {} }));

describe("purge route", () => {
  beforeEach(() => { process.env.CRON_SECRET = "s".repeat(32); deleted.lt = undefined; });
  it("refuses requests without the cron secret", async () => {
    const { GET } = await import("@/app/api/cron/purge-history/route");
    const res = await GET(new Request("http://x/api/cron/purge-history"));
    expect(res.status).toBe(401);
    expect(deleted.lt).toBeUndefined();
  });
  it("deletes movements older than a year", async () => {
    const { GET } = await import("@/app/api/cron/purge-history/route");
    const res = await GET(new Request("http://x/api/cron/purge-history", { headers: { authorization: `Bearer ${"s".repeat(32)}` } }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true, deleted: 2 });
    expect(deleted.lt?.[0]).toBe("created_at");
  });
});
