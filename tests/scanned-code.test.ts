import { describe, expect, it } from "vitest";
import { cleanScannedCode, createReadConfirmer } from "@/lib/scanned-code";

describe("cleanScannedCode", () => {
  it("keeps codes of any length exactly as printed", () => {
    expect(cleanScannedCode("12345678")).toBe("12345678");
    expect(cleanScannedCode("8851234567890")).toBe("8851234567890");
    expect(cleanScannedCode("0108851234567890172812311012AB")).toBe("0108851234567890172812311012AB");
    expect(cleanScannedCode("abc-123/XY")).toBe("abc-123/XY");
  });

  it("drops only what the scanner adds", () => {
    expect(cleanScannedCode("  8851234567890\r\n")).toBe("8851234567890");
    expect(cleanScannedCode("]C1010885123456789017281231\u001d10AB12")).toBe("01088512345678901728123110AB12");
    expect(cleanScannedCode("]E08851234567890")).toBe("8851234567890");
  });
});

describe("createReadConfirmer", () => {
  it("accepts a code only after two identical reads in a row", () => {
    const confirm = createReadConfirmer();
    expect(confirm("885123")).toBeUndefined();
    expect(confirm("8851234567890")).toBeUndefined();
    expect(confirm("8851234567890")).toBe("8851234567890");
  });

  it("ignores empty reads", () => {
    const confirm = createReadConfirmer();
    expect(confirm("  ")).toBeUndefined();
    expect(confirm("1")).toBeUndefined();
  });
});
