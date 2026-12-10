import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { vi } from "vitest";
import { MovementCart } from "@/components/WithdrawCart";
import type { CartItem } from "@/lib/withdraw-cart";

const products = [
  { productId: "g", sku: "MTH-1", productName: "ถุงมือ", baseUnit: "กล่อง", quantity: 0 },
  { productId: "m", sku: "MTH-2", productName: "หน้ากาก", baseUnit: "ชิ้น", quantity: 3 },
];

function Harness({ onConfirm }: { onConfirm(reference: string, cart: CartItem[]): void }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedId, setSelectedId] = useState("");
  return <MovementCart kind="receive" products={products} cart={cart} onCartChange={setCart} selectedId={selectedId} onSelect={setSelectedId}
    onLookupBarcode={vi.fn()} onScan={vi.fn()} busy={false} onConfirm={(ref) => onConfirm(ref, cart)} />;
}

function add(name: string, qty: string) {
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: name } });
  fireEvent.click(screen.getByRole("option"));
  fireEvent.change(screen.getByLabelText(/จำนวนที่รับเข้า/), { target: { value: qty } });
  fireEvent.click(screen.getByRole("button", { name: /เพิ่มในรายการ/ }));
}

describe("MovementCart (receive)", () => {
  it("receives out-of-stock products and above the current balance, editable in the summary", () => {
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);
    add("ถุงมือ", "20");
    add("หน้ากาก", "50");
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.change(screen.getByLabelText(/เลขอ้างอิง/), { target: { value: "INV-9" } });
    fireEvent.click(screen.getByRole("button", { name: "ตกลง" }));
    const dialog = screen.getByRole("dialog", { name: /สรุปรายการรับเข้า/ });
    fireEvent.change(within(dialog).getByLabelText("จำนวน ถุงมือ"), { target: { value: "24" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "ลบ หน้ากาก" }));
    fireEvent.click(within(dialog).getByRole("button", { name: /บันทึกรับเข้า 1 รายการ/ }));
    expect(onConfirm).toHaveBeenCalledWith("INV-9", [expect.objectContaining({ productId: "g", quantity: 24 })]);
  });
});
