import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ScanSearch, searchProducts } from "@/components/ScanSearch";

const products = [
  { productId: "a", sku: "MTH-0001", productName: "Syringe 1 ml", baseUnit: "กล่อง", quantity: 3, barcode: "885111", barcodes: ["885111", "0123"] },
  { productId: "b", sku: "MTH-0002", productName: "เข็ม เบอร์ 18", baseUnit: "กล่อง", quantity: 2 },
];

describe("searchProducts", () => {
  it("matches name or SKU parts, and any of a product's barcodes exactly", () => {
    expect(searchProducts(products, "syr").map((p) => p.productId)).toEqual(["a"]);
    expect(searchProducts(products, "0002").map((p) => p.productId)).toEqual(["b"]);
    expect(searchProducts(products, "0123").map((p) => p.productId)).toEqual(["a"]);
    expect(searchProducts(products, "  ")).toEqual([]);
  });
});

describe("ScanSearch", () => {
  it("lists matches to tap, and submits typed text", () => {
    const onPick = vi.fn();
    const onSubmit = vi.fn();
    render(<ScanSearch products={products} value="เข็ม" busy={false} onChange={vi.fn()} onSubmit={onSubmit} onPick={onPick} />);
    fireEvent.click(within(screen.getByRole("list", { name: "สินค้าที่ตรงกัน" })).getByRole("button", { name: /เข็ม เบอร์ 18/ }));
    expect(onPick).toHaveBeenCalledWith(products[1]);
    fireEvent.click(screen.getByRole("button", { name: "ค้นหา" }));
    expect(onSubmit).toHaveBeenCalledWith("เข็ม");
  });
});
