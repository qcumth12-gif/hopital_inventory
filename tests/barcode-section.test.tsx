import { fireEvent, render, screen, within } from "@testing-library/react";
import { vi } from "vitest";
import { BarcodeSection, MissingBarcodes } from "@/components/BarcodeSection";

const product = { productId: "a", productName: "สบู่", baseUnit: "ชิ้น" };
const handlers = () => ({ onGenerate: vi.fn(), onRegister: vi.fn(), onScan: vi.fn(), onDownload: vi.fn(), onRenew: vi.fn() });

describe("BarcodeSection", () => {
  it("offers to generate or bind when the product has no barcode", () => {
    const h = handlers();
    render(<BarcodeSection product={product} busy={false} scanned="" onScannedChange={vi.fn()} {...h} />);
    expect(screen.getByText("ยังไม่มีบาร์โค้ด")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("ชื่อบนป้าย"), { target: { value: "สบู่ก้อน" } });
    fireEvent.click(screen.getByRole("button", { name: /สร้างบาร์โค้ดใหม่/ }));
    expect(h.onGenerate).toHaveBeenCalledWith("สบู่ก้อน");
    expect(screen.getByRole("button", { name: /ผูกรหัส/ })).toBeInTheDocument();
  });
  it("binds a typed barcode", () => {
    const h = handlers();
    render(<BarcodeSection product={product} busy={false} scanned="885123" onScannedChange={vi.fn()} {...h} />);
    fireEvent.click(screen.getByRole("button", { name: /ผูกรหัส/ }));
    expect(h.onRegister).toHaveBeenCalledWith("885123");
  });
  it("shows the barcode and a download when it has one", () => {
    const h = handlers();
    render(<BarcodeSection product={{ ...product, barcode: "MTH-ABC" }} busy={false} scanned="" onScannedChange={vi.fn()} {...h} />);
    expect(screen.getByText("MTH-ABC")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /สร้างบาร์โค้ดใหม่/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /ผูกรหัส/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /บันทึกป้าย PNG ลงเครื่อง/ }));
    expect(h.onDownload).toHaveBeenCalledWith("");
  });
});

describe("MissingBarcodes", () => {
  it("counts products without a barcode and generates them all", () => {
    const onGenerateAll = vi.fn();
    render(<MissingBarcodes products={[product, { ...product, productId: "b", barcode: "X" }, { ...product, productId: "c" }]}
      busy={false} onGenerateAll={onGenerateAll} />);
    expect(screen.getByRole("status")).toHaveTextContent("สินค้ายังไม่มีบาร์โค้ด 2 รายการ");
    fireEvent.click(screen.getByRole("button", { name: /สร้างบาร์โค้ดให้ทั้งหมด/ }));
    expect(onGenerateAll.mock.calls[0][0].map((p: { productId: string }) => p.productId)).toEqual(["a", "c"]);
  });
  it("renders nothing when every product has a barcode", () => {
    const { container } = render(<MissingBarcodes products={[{ ...product, barcode: "X" }]} busy={false} onGenerateAll={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("BarcodeSection with an old long code", () => {
  it("offers to switch to a 13-digit code", () => {
    const h = handlers();
    render(<BarcodeSection product={{ ...product, barcode: "MTH-FE972507992E423E82D8F0F1E5BCFA00" }} busy={false} scanned="" onScannedChange={vi.fn()} {...h} />);
    fireEvent.click(screen.getByRole("button", { name: /เปลี่ยนเป็นเลข 13 หลัก/ }));
    expect(h.onRenew).toHaveBeenCalledWith("");
  });
  it("does not offer it for a manufacturer code", () => {
    render(<BarcodeSection product={{ ...product, barcode: "8851234567890" }} busy={false} scanned="" onScannedChange={vi.fn()} {...handlers()} />);
    expect(screen.queryByRole("button", { name: /เปลี่ยนเป็นเลข 13 หลัก/ })).toBeNull();
  });
});

describe("BarcodeSection with several barcodes", () => {
  it("lists every barcode, adds another and removes one", () => {
    const h = { ...handlers(), onRemove: vi.fn() };
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<BarcodeSection product={{ ...product, barcode: "111", barcodes: ["111", "222"] }} busy={false} scanned="333" onScannedChange={vi.fn()} {...h} />);
    const list = screen.getByRole("list", { name: "บาร์โค้ดของสินค้านี้" });
    expect(within(list).getAllByRole("listitem").map((li) => li.querySelector("code")?.textContent)).toEqual(["111", "222"]);
    fireEvent.click(screen.getByRole("button", { name: /เพิ่ม$/ }));
    expect(h.onRegister).toHaveBeenCalledWith("333", true);
    fireEvent.click(screen.getByRole("button", { name: "ลบบาร์โค้ด 222" }));
    expect(h.onRemove).toHaveBeenCalledWith("222");
    vi.restoreAllMocks();
  });
});
