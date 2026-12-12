import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { vi } from "vitest";
import { ProductPicker, type PickerProduct } from "@/components/ProductPicker";

const items: PickerProduct[] = [
  { productId: "a", sku: "MTH-0001", productName: "สเปรย์ปรับอากาศ", baseUnit: "กระป๋อง", quantity: 0, category: "ของใช้" },
  { productId: "b", sku: "MTH-0002", productName: "ถุงมือยาง M", baseUnit: "กล่อง", quantity: 12, category: "เวชภัณฑ์" },
  { productId: "c", sku: "MTH-0003", productName: "หน้ากากอนามัย", baseUnit: "กล่อง", quantity: 3, category: "เวชภัณฑ์" },
];
const setup = (over: Partial<Parameters<typeof ProductPicker>[0]> = {}) => {
  const props = { products: items, selectedId: "", onSelect: vi.fn(), onLookupBarcode: vi.fn(), onScan: vi.fn(), ...over };
  render(<ProductPicker {...props} />);
  return props;
};

describe("ProductPicker", () => {
  it("filters by name or SKU as you type and selects on click", () => {
    const p = setup();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "ถุงมือ" } });
    const options = screen.getAllByRole("option");
    expect(options).toHaveLength(1);
    fireEvent.click(options[0]);
    expect(p.onSelect).toHaveBeenCalledWith("b");
  });
  it("looks up a typed barcode on Enter when nothing matches by name", async () => {
    const p = setup({ onLookupBarcode: vi.fn().mockResolvedValue(items[0]) });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "8850000123" } });
    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Enter" });
    await waitFor(() => expect(p.onSelect).toHaveBeenCalledWith("a"));
    expect(p.onLookupBarcode).toHaveBeenCalledWith("8850000123");
  });
  it("says so when a barcode is unknown", async () => {
    setup({ onLookupBarcode: vi.fn().mockResolvedValue(undefined) });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "999" } });
    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Enter" });
    expect(await screen.findByText("ไม่พบสินค้าจากรหัสนี้")).toBeInTheDocument();
  });
  it("shows the chosen product with its balance and opens the camera", () => {
    const p = setup({ selectedId: "b" });
    const chosen = screen.getByRole("status", { name: "สินค้าที่เลือก" });
    expect(chosen).toHaveTextContent("ถุงมือยาง M");
    expect(chosen).toHaveTextContent("คงเหลือ 12 กล่อง");
    fireEvent.click(screen.getByRole("button", { name: /สแกน/ }));
    expect(p.onScan).toHaveBeenCalled();
  });

  it("shows every product as a card to tap, without typing", () => {
    const p = setup();
    const cards = within(screen.getByRole("listbox", { name: "รายการสินค้า" })).getAllByRole("option");
    expect(cards).toHaveLength(3);
    fireEvent.click(screen.getByRole("option", { name: /หน้ากากอนามัย/ }));
    expect(p.onSelect).toHaveBeenCalledWith("c");
  });
  it("narrows the cards by category", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "เวชภัณฑ์ (2)" }));
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      expect.stringContaining("ถุงมือยาง M"), expect.stringContaining("หน้ากากอนามัย"),
    ]);
    fireEvent.click(screen.getByRole("button", { name: "ทั้งหมด (3)" }));
    expect(screen.getAllByRole("option")).toHaveLength(3);
  });
  it("marks the chosen card", () => {
    setup({ selectedId: "b" });
    expect(screen.getByRole("option", { name: /ถุงมือยาง M/ })).toHaveAttribute("aria-selected", "true");
  });
});
