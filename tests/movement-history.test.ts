import { describe, expect, it } from "vitest";
import { filterMovements, monthKey, monthLabel, monthsOf, monthTotals, type HistoryRow } from "@/lib/movement-history";

const row = (timestamp: string, type: "IN" | "OUT", quantity: number, productName = "สบู่"): HistoryRow =>
  ({ transactionId: timestamp + type, timestamp, type, productName, sku: "MTH-1", unit: "ชิ้น", quantity, balanceAfter: 0, reference: "", operator: "" });

describe("movement history", () => {
  it("files a movement under its Bangkok month", () => {
    expect(monthKey("2026-11-30T18:00:00.000Z")).toBe("2026-12"); // 01:00 on 1 Dec in Bangkok
    expect(monthKey("2026-11-30T16:00:00.000Z")).toBe("2026-11");
  });
  it("labels months in Thai with the Buddhist year", () => expect(monthLabel("2026-12")).toBe("ธันวาคม 2569"));
  it("lists months newest first", () => {
    const rows = [row("2026-10-05T03:00:00Z", "IN", 1), row("2026-12-01T03:00:00Z", "OUT", 1), row("2026-12-02T03:00:00Z", "IN", 1)];
    expect(monthsOf(rows)).toEqual(["2026-12", "2026-10"]);
  });
  it("totals a month", () => {
    const rows = [row("2026-12-01T03:00:00Z", "IN", 5), row("2026-12-02T03:00:00Z", "OUT", 2), row("2026-12-03T03:00:00Z", "IN", 1)];
    expect(monthTotals(rows)).toEqual({ in: 6, out: 2, count: 3 });
  });
  it("filters by month, type and search text", () => {
    const rows = [row("2026-12-01T03:00:00Z", "IN", 5, "สบู่"), row("2026-12-02T03:00:00Z", "OUT", 2, "ถุงมือ"), row("2026-11-02T03:00:00Z", "OUT", 2, "ถุงมือ")];
    expect(filterMovements(rows, { month: "2026-12", type: "OUT", query: "" }).map((r) => r.productName)).toEqual(["ถุงมือ"]);
    expect(filterMovements(rows, { month: "2026-12", type: "", query: "สบู" })).toHaveLength(1);
    expect(filterMovements(rows, { month: "", type: "", query: "" })).toHaveLength(3);
  });
});
