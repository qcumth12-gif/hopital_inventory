import { describe, expect, it } from "vitest";
import { bangkokDate, dayTotals, monthGrid, monthRange, shiftMonth } from "@/lib/calendar";

describe("calendar", () => {
  it("lays out December 2026 in weeks starting Sunday", () => {
    const weeks = monthGrid("2026-12");
    expect(weeks[0]).toEqual([null, null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]); // 1 Dec is a Tuesday
    expect(weeks.at(-1)).toEqual(["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", null, null]);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
  });
  it("handles February in a leap year", () => expect(monthGrid("2028-02").flat().filter(Boolean)).toHaveLength(29));
  it("moves between months", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });
  it("gives the UTC range of a Bangkok month", () => expect(monthRange("2026-12")).toEqual({
    from: "2026-11-30T17:00:00.000Z", to: "2026-12-31T17:00:00.000Z",
  }));
  it("files a moment under its Bangkok day", () => expect(bangkokDate("2026-12-11T18:30:00Z")).toBe("2026-12-12"));
  it("totals received and withdrawn per day", () => {
    const totals = dayTotals([
      { timestamp: "2026-12-12T02:00:00Z", type: "IN", quantity: 5 },
      { timestamp: "2026-12-12T03:00:00Z", type: "OUT", quantity: 2 },
      { timestamp: "2026-12-12T04:00:00Z", type: "IN", quantity: 1 },
    ]);
    expect(totals.get("2026-12-12")).toEqual({ in: 6, out: 2, inCount: 2, outCount: 1 });
  });
});
