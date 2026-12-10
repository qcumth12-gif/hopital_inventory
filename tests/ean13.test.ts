import { describe, expect, it } from "vitest";
import { ean13CheckDigit, isEan13, isLegacyGeneratedBarcode, newInternalEan13 } from "@/lib/ean13";

describe("EAN-13", () => {
  it("computes the check digit", () => {
    expect(ean13CheckDigit("400638133393")).toBe(1); // 4006381333931
    expect(ean13CheckDigit("885000000000")).toBe(3);
  });
  it("validates", () => {
    expect(isEan13("4006381333931")).toBe(true);
    expect(isEan13("4006381333932")).toBe(false);
    expect(isEan13("400638133393")).toBe(false);
    expect(isEan13("MTH-ABC")).toBe(false);
  });
  it("makes 13-digit in-store codes starting with 2", () => {
    const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
    let i = 0;
    const code = newInternalEan13(() => digits[i++ % digits.length]);
    expect(code).toMatch(/^20\d{11}$/);
    expect(code).toHaveLength(13);
    expect(isEan13(code)).toBe(true);
  });
  it("recognises the old long generated codes", () => {
    expect(isLegacyGeneratedBarcode("MTH-FE972507992E423E82D8F0F1E5BCFA00")).toBe(true);
    expect(isLegacyGeneratedBarcode("2012345678905")).toBe(false);
    expect(isLegacyGeneratedBarcode("8851234567890")).toBe(false);
  });
});
