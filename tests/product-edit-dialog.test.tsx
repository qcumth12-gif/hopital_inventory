import { fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { ProductEditDialog } from "@/components/ProductEditDialog";

const product = { productId: "a", sku: "MTH-0001", productName: "สบู่", category: "เวชภัณฑ์", baseUnit: "ชิ้น", quantity: 4, minStock: 0 };

describe("ProductEditDialog", () => {
  it("saves the edited fields", () => {
    const onSave = vi.fn();
    render(<ProductEditDialog product={product} busy={false} onSave={onSave} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("ชื่อสิ่งของ"), { target: { value: "สบู่เหลว" } });
    fireEvent.change(screen.getByLabelText("ยอดขั้นต่ำ"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "บันทึก" }));
    expect(onSave).toHaveBeenCalledWith({ productId: "a", sku: "MTH-0001", productName: "สบู่เหลว", category: "เวชภัณฑ์", baseUnit: "ชิ้น", minStock: 2 });
  });
  it("closes on cancel", () => {
    const onClose = vi.fn();
    render(<ProductEditDialog product={product} busy={false} onSave={vi.fn()} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "ยกเลิก" }));
    expect(onClose).toHaveBeenCalled();
  });
});
