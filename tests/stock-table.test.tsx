import { fireEvent, render, screen, within } from "@testing-library/react";
import { vi } from "vitest";
import { StockTable, type StockProduct } from "@/components/StockTable";

const product = (sku: string, name: string, category: string, quantity: number, minStock: number): StockProduct => ({
  productId: sku, sku, productName: name, category, baseUnit: "ชิ้น", quantity, minStock,
});
const items = [
  product("MTH-0001", "หน้ากากอนามัย", "ป้องกัน", 50, 100),
  product("MTH-0002", "ถุงมือ ไซส์ M", "ป้องกัน", 120, 100),
  product("MTH-0003", "แอลกอฮอล์ 70%", "น้ำยา", 1200, 100),
];
const noop = () => {};
const rows = () => screen.queryAllByTestId("stock-row");

describe("StockTable", () => {
  it("shows skeleton rows while loading", () => {
    render(<StockTable products={undefined} onShowPhoto={noop} onLookupBarcode={vi.fn()} />);
    expect(screen.getAllByTestId("stock-skeleton")).toHaveLength(6);
  });

  it("numbers the rows and counts the products shown", () => {
    render(<StockTable products={items} onShowPhoto={noop} onLookupBarcode={vi.fn()} />);
    expect(rows().map((row) => row.querySelector(".stock-index")?.textContent)).toEqual(["1", "2", "3"]);
    expect(screen.getByText(/สินค้าทั้งหมด/)).toHaveTextContent("สินค้าทั้งหมด 3 รายการ");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "ถุงมือ" } });
    expect(rows()[0].querySelector(".stock-index")).toHaveTextContent("1");
    expect(screen.getByText(/สินค้าทั้งหมด/)).toHaveTextContent("สินค้าทั้งหมด 1 รายการ (จาก 3 รายการ)");
  });

  it("shows an empty state", () => {
    render(<StockTable products={[]} onShowPhoto={noop} onLookupBarcode={vi.fn()} />);
    expect(screen.getByText("ยังไม่มีสินค้าในคลัง")).toBeInTheDocument();
  });

  it("searches SKU ignoring case and spaces, and Thai names", () => {
    render(<StockTable products={items} onShowPhoto={noop} onLookupBarcode={vi.fn()} />);
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "  mth-0001 " } });
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toHaveTextContent("MTH-0001");
    fireEvent.change(search, { target: { value: "ถุงมือ" } });
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toHaveTextContent("MTH-0002");
  });

  it("filters by status and lists sorted categories", () => {
    render(<StockTable products={items} onShowPhoto={noop} onLookupBarcode={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("สถานะ"), { target: { value: "low" } });
    expect(rows()).toHaveLength(1);
    const options = within(screen.getByLabelText("หมวดหมู่")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["ทุกหมวดหมู่", "น้ำยา", "ป้องกัน"]);
  });

  it("starts from the status in the link", () => {
    render(<StockTable products={items} initialStatus="low" onShowPhoto={noop} onLookupBarcode={vi.fn()} />);
    expect(rows()).toHaveLength(1);
  });

  it("looks up a scanned barcode when nothing matches", async () => {
    const lookup = vi.fn().mockResolvedValue(items[2]);
    render(<StockTable products={items} onShowPhoto={noop} onLookupBarcode={lookup} />);
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: " 8850001112223 " } });
    fireEvent.submit(search.closest("form")!);
    expect(lookup).toHaveBeenCalledWith("8850001112223");
    await screen.findByText("แอลกอฮอล์ 70%");
    expect(rows()).toHaveLength(1);
  });

  it("labels each row's status", () => {
    render(<StockTable products={items} onShowPhoto={noop} onLookupBarcode={vi.fn()} />);
    expect(rows().map((r) => within(r).getByTestId("stock-badge").textContent)).toEqual(["ต่ำกว่าขั้นต่ำ", "ใกล้หมด", "ปกติ"]);
  });

  it("shows an add-product link when allowed", () => {
    const { unmount } = render(<StockTable products={[]} onShowPhoto={noop} onLookupBarcode={vi.fn()} />);
    expect(screen.queryByRole("link", { name: /เพิ่มสินค้า/ })).toBeNull();
    unmount();
    render(<StockTable products={[]} onShowPhoto={noop} onLookupBarcode={vi.fn()} canAddProduct />);
    expect(screen.getByRole("link", { name: /เพิ่มสินค้า/ })).toHaveAttribute("href", "/admin/products");
  });

  it("shows the product photo as a small thumbnail that opens the viewer", () => {
    const onShowPhoto = vi.fn();
    const withPhoto = { ...items[0], photoUrl: "https://example.test/p.jpg" };
    render(<StockTable products={[withPhoto, items[1]]} onShowPhoto={onShowPhoto} onLookupBarcode={vi.fn()} />);
    const thumb = screen.getByRole("img", { name: "หน้ากากอนามัย" });
    expect(thumb).toHaveAttribute("src", "https://example.test/p.jpg");
    expect(thumb).toHaveAttribute("loading", "lazy");
    fireEvent.click(screen.getByRole("button", { name: "ดูรูป หน้ากากอนามัย" }));
    expect(onShowPhoto).toHaveBeenCalledWith(withPhoto);
    expect(screen.getByRole("button", { name: "ไม่มีรูป ถุงมือ ไซส์ M" })).toBeDisabled();
  });

  it("offers edit and delete per row when allowed", () => {
    const onEdit = vi.fn(), onDelete = vi.fn();
    const empty = { ...items[0], quantity: 0 };
    render(<StockTable products={[empty, items[1]]} onShowPhoto={noop} onLookupBarcode={vi.fn()} onEdit={onEdit} onDelete={onDelete} />);
    fireEvent.click(screen.getByRole("button", { name: "แก้ไข หน้ากากอนามัย" }));
    expect(onEdit).toHaveBeenCalledWith(empty);
    fireEvent.click(screen.getByRole("button", { name: "ลบ หน้ากากอนามัย" }));
    expect(onDelete).toHaveBeenCalledWith(empty);
    expect(screen.getByRole("button", { name: "ลบ ถุงมือ ไซส์ M" })).toBeDisabled();
  });
  it("hides the actions column without handlers", () => {
    render(<StockTable products={items} onShowPhoto={noop} onLookupBarcode={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /^แก้ไข/ })).toBeNull();
  });
});
