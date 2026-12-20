import { fireEvent, render, screen, within } from "@testing-library/react";
import { vi } from "vitest";
import { ProductEditDialog } from "@/components/ProductEditDialog";

const product = { productId: "a", sku: "MTH-0001", productName: "สบู่", category: "เวชภัณฑ์", baseUnit: "ชิ้น", quantity: 4, minStock: 0 };

describe("ProductEditDialog", () => {
  it("saves the edited fields, SKU included", () => {
    const onSave = vi.fn();
    render(<ProductEditDialog product={product} busy={false} onSave={onSave} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/ชื่อสิ่งของ/), { target: { value: "สบู่เหลว 500 ml" } });
    fireEvent.change(screen.getByLabelText(/รหัสสินค้า/), { target: { value: "MTH-0100" } });
    fireEvent.change(screen.getByLabelText("ยอดขั้นต่ำ"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "บันทึกข้อมูล" }));
    expect(onSave).toHaveBeenCalledWith({ productId: "a", sku: "MTH-0100", productName: "สบู่เหลว 500 ml", category: "เวชภัณฑ์", baseUnit: "ชิ้น", minStock: 2 });
  });

  it("shows the photo and barcode sections it is given", () => {
    render(<ProductEditDialog product={product} busy={false} onSave={vi.fn()} onClose={vi.fn()}
      photo={<section>ส่วนรูป</section>} barcode={<section><form><button>ผูกรหัส</button></form></section>} />);
    const dialog = screen.getByRole("dialog", { name: "แก้ไข สบู่" });
    expect(within(dialog).getByText("ส่วนรูป")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "ผูกรหัส" })).toBeInTheDocument();
  });

  it("closes", () => {
    const onClose = vi.fn();
    render(<ProductEditDialog product={product} busy={false} onSave={vi.fn()} onClose={onClose} />);
    for (const button of screen.getAllByRole("button", { name: "ปิด" })) fireEvent.click(button);
    expect(onClose).toHaveBeenCalledTimes(2); // the corner X and the bottom button
  });

  it("sets expiry dates for the boxes on hand, split by date", () => {
    const onSaveLots = vi.fn();
    render(<ProductEditDialog product={{ ...product, quantity: 2, lots: [{ quantity: 2 }] }} busy={false} onSave={vi.fn()} onSaveLots={onSaveLots} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /เพิ่มวันหมดอายุอีกชุด/ }));
    fireEvent.change(screen.getByLabelText("จำนวนชุดที่ 1"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("วันหมดอายุชุดที่ 1"), { target: { value: "2026-12-12" } });
    fireEvent.click(screen.getByRole("button", { name: /เพิ่มวันหมดอายุอีกชุด/ }));
    fireEvent.change(screen.getByLabelText("วันหมดอายุชุดที่ 2"), { target: { value: "2026-12-13" } });
    fireEvent.click(screen.getByRole("button", { name: "บันทึกวันหมดอายุ" }));
    expect(onSaveLots).toHaveBeenCalledWith([{ expiryDate: "2026-12-12", quantity: "1" }, { expiryDate: "2026-12-13", quantity: "1" }]);
  });
});
