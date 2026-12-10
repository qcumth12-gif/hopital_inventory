import { describe, expect, it } from "vitest";
import { barcodePlan, labelTitle } from "@/lib/barcode-label";

describe("barcodePlan", () => {
  it("registers a scanned or typed barcode", () =>
    expect(barcodePlan(" 8850123 ", true)).toEqual({ kind: "register", barcode: "8850123" }));
  it("generates one when there is none and generation is on", () =>
    expect(barcodePlan("  ", true)).toEqual({ kind: "generate" }));
  it("does nothing when there is none and generation is off", () =>
    expect(barcodePlan("", false)).toEqual({ kind: "none" }));
});

describe("labelTitle", () => {
  it("uses the custom name when given", () => expect(labelTitle("  ถุงมือ M ", "ถุงมือยาง")).toBe("ถุงมือ M"));
  it("falls back to the product name", () => expect(labelTitle(" ", "ถุงมือยาง")).toBe("ถุงมือยาง"));
});
