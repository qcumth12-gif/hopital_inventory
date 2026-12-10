import { describe, expect, it } from "vitest";
import { stockState, STOCK_LABEL } from "@/lib/stock-status";
import { bangkokDay, formatThaiDate } from "@/lib/thai-date";
import { summarizeMovements } from "@/lib/movement-summary";

describe("stockState", () => {
  it("applies the round 1 thresholds", () => {
    expect(stockState({ quantity: 0, minStock: 0 })).toBe("low");
    expect(stockState({ quantity: 5, minStock: 0 })).toBe("ok");
    expect(stockState({ quantity: 9, minStock: 10 })).toBe("low");
    expect(stockState({ quantity: 14, minStock: 10 })).toBe("near");
    expect(stockState({ quantity: 15, minStock: 10 })).toBe("ok");
    expect(STOCK_LABEL).toEqual({ ok: "ปกติ", near: "ใกล้หมด", low: "ต่ำกว่าขั้นต่ำ" });
  });
});

describe("Thai dates", () => {
  it("formats in the Buddhist calendar", () => {
    expect(formatThaiDate(new Date("2026-12-10T05:00:00Z"))).toBe("วันพฤหัสบดีที่ 10 ธันวาคม 2569");
  });
  it("uses the Bangkok day", () => {
    expect(bangkokDay(new Date("2026-11-30T17:30:00Z"))).toBe("2026-12-01");
  });
});

describe("summarizeMovements", () => {
  const now = new Date("2026-12-10T05:00:00Z");
  it("buckets by Bangkok day and month", () => {
    const result = summarizeMovements([{ created_at: "2026-11-30T16:30:00Z", type: "IN", quantity: 5 }], now, 30);
    expect(result.monthIn).toBe(0);
    expect(result.daily).toHaveLength(30);
    expect(result.daily.at(-1)?.date).toBe("2026-12-10");
    expect(result.daily.find((d) => d.date === "2026-11-30")?.in).toBe(5);
  });
  it("counts OUT and ignores ADJUST", () => {
    const result = summarizeMovements([
      { created_at: "2026-12-10T03:00:00Z", type: "OUT", quantity: 4 },
      { created_at: "2026-12-10T03:00:00Z", type: "ADJUST", quantity: 9 },
    ], now, 30);
    expect(result.monthOut).toBe(4);
    expect(result.monthIn).toBe(0);
    expect(result.daily.at(-1)).toEqual({ date: "2026-12-10", in: 0, out: 4 });
  });
});

describe("summarizeMovements previous month", () => {
  const now = new Date("2026-12-10T05:00:00Z"); // 10 Dec Bangkok
  it("compares month-to-date with the same days of the month before", () => {
    const result = summarizeMovements([
      { created_at: "2026-11-05T03:00:00Z", type: "OUT", quantity: 8 },  // inside 1–10 Nov
      { created_at: "2026-11-20T03:00:00Z", type: "OUT", quantity: 99 }, // after day 10: not compared
      { created_at: "2026-11-09T03:00:00Z", type: "IN", quantity: 3 },
      { created_at: "2026-12-02T03:00:00Z", type: "OUT", quantity: 4 },
    ], now, 90);
    expect(result.prevMonthOut).toBe(8);
    expect(result.prevMonthIn).toBe(3);
    expect(result.monthOut).toBe(4);
    expect(result.daily).toHaveLength(90);
  });
  it("is zero with no history", () => {
    expect(summarizeMovements([], now, 30)).toMatchObject({ prevMonthIn: 0, prevMonthOut: 0 });
  });
});
