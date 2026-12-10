import { describe, expect, it } from "vitest";
import { buildXlsx, crc32 } from "@/lib/xlsx";

const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

describe("xlsx writer", () => {
  it("computes CRC-32", () => expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926));
  it("writes a zip with one worksheet per sheet, escaped text and numbers", () => {
    const file = buildXlsx([
      { name: "ธันวาคม 2569", columns: [{ header: "สินค้า", width: 30 }, { header: "จำนวน", width: 10 }], rows: [["สบู่ <ก้อน> & co", 5]] },
      { name: "พฤศจิกายน 2569", columns: [{ header: "สินค้า" }], rows: [] },
    ]);
    expect(file[0]).toBe(0x50); expect(file[1]).toBe(0x4b); // "PK"
    const s = text(file);
    expect(s).toContain("xl/worksheets/sheet1.xml");
    expect(s).toContain("xl/worksheets/sheet2.xml");
    expect(s).toContain('name="ธันวาคม 2569"');
    expect(s).toContain("สบู่ &lt;ก้อน&gt; &amp; co");
    expect(s).toContain("<v>5</v>");
  });
  it("trims sheet names to Excel's 31 characters and strips forbidden ones", () => {
    const s = text(buildXlsx([{ name: "a/b:c*d?e[f]".padEnd(40, "x"), columns: [{ header: "h" }], rows: [] }]));
    expect(s).toMatch(/name="abcdefx{25}"/);
  });
});
