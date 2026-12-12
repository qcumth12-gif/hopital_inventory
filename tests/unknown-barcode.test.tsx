import { render, screen } from "@testing-library/react";
import { UnknownBarcode } from "@/components/UnknownBarcode";
import { addProductHref, barcodeFromQuery } from "@/lib/add-product-link";

describe("unknown barcode on the scan page", () => {
  it("offers to add the product, carrying the barcode", () => {
    render(<UnknownBarcode barcode="455051662126" />);
    expect(screen.getByRole("alert")).toHaveTextContent("455051662126");
    expect(screen.getByRole("link", { name: "เพิ่มสินค้านี้" })).toHaveAttribute("href", "/admin/products?barcode=455051662126");
  });
  it("reads the barcode back on the add-product page", () => {
    expect(barcodeFromQuery(addProductHref(" 455051662126 ").split("?")[1])).toBe("455051662126");
    expect(barcodeFromQuery("?barcode=A%20B")).toBe("A B");
    expect(barcodeFromQuery(`?barcode=${"9".repeat(40)}`)).toBe("9".repeat(40));
    expect(barcodeFromQuery("")).toBe("");
    expect(barcodeFromQuery(`?barcode=${"1".repeat(201)}`)).toBe("");
  });
});
