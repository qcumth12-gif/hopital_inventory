import { describe, expect, it } from "vitest";
import { initialStock } from "@/lib/initial-stock";

describe("initialStock", () => {
  it("accepts a whole number of 1 or more", () => {
    expect(initialStock("12")).toBe(12);
    expect(initialStock(" 3 ")).toBe(3);
  });
  it("treats blank, zero, negative or fractional as no receiving", () => {
    for (const v of ["", "0", "-2", "1.5", "abc", undefined]) expect(initialStock(v)).toBe(0);
  });
});
