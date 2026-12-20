import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { vi } from "vitest";
import { WithdrawCart } from "@/components/WithdrawCart";
import type { CartItem } from "@/lib/withdraw-cart";

const products = [
  { productId: "g", sku: "MTH-1", productName: "ถุงมือ", baseUnit: "กล่อง", quantity: 10 },
  { productId: "m", sku: "MTH-2", productName: "หน้ากาก", baseUnit: "ชิ้น", quantity: 3 },
];

function Harness({ onConfirm }: { onConfirm(reference: string): void }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedId, setSelectedId] = useState("");
  return <WithdrawCart products={products} cart={cart} onCartChange={setCart} selectedId={selectedId} onSelect={setSelectedId}
    onLookupBarcode={vi.fn()} onScan={vi.fn()} busy={false} onConfirm={onConfirm} />;
}

function add(name: string, qty: string) {
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: name } });
  fireEvent.click(screen.getByRole("option"));
  fireEvent.change(screen.getByLabelText(/จำนวนที่เบิก/), { target: { value: qty } });
  fireEvent.click(screen.getByRole("button", { name: /เพิ่มในรายการ/ }));
}

describe("WithdrawCart", () => {
  it("collects several products, summarises them, then confirms", () => {
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);
    add("ถุงมือ", "2");
    add("หน้ากาก", "1");
    expect(screen.getAllByTestId("cart-line")).toHaveLength(2);
    fireEvent.change(screen.getByLabelText(/ผู้เบิก/), { target: { value: "ER" } });
    fireEvent.click(screen.getByRole("button", { name: "ตกลง" }));
    const dialog = screen.getByRole("dialog", { name: /สรุปรายการเบิก/ });
    expect(within(dialog).getByText("ถุงมือ")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("จำนวน ถุงมือ")).toHaveValue(2);
    expect(within(dialog).getByLabelText("จำนวน หน้ากาก")).toHaveValue(1);
    expect(within(dialog).getByText("ER")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: /ยืนยันเบิก/ }));
    expect(onConfirm).toHaveBeenCalledWith("ER");
  });
  it("blocks the summary when a line exceeds stock", () => {
    render(<Harness onConfirm={vi.fn()} />);
    add("หน้ากาก", "5");
    expect(screen.getByRole("alert")).toHaveTextContent("หน้ากาก: เบิกได้สูงสุด 3 ชิ้น");
    expect(screen.getByRole("button", { name: "ตกลง" })).toBeDisabled();
  });
  it("removes a line", () => {
    render(<Harness onConfirm={vi.fn()} />);
    add("ถุงมือ", "1");
    fireEvent.click(screen.getByRole("button", { name: "ลบ ถุงมือ" }));
    expect(screen.queryAllByTestId("cart-line")).toHaveLength(0);
  });

  it("after choosing a product the quantity box is ready, and Enter adds it", () => {
    render(<Harness onConfirm={vi.fn()} />);
    fireEvent.click(screen.getByRole("option", { name: /หน้ากาก/ }));
    const qty = screen.getByLabelText(/จำนวนที่เบิก/);
    expect(qty).toHaveFocus();
    fireEvent.change(qty, { target: { value: "2" } });
    fireEvent.keyDown(qty, { key: "Enter" });
    expect(screen.getAllByTestId("cart-line")).toHaveLength(1);
    expect(screen.getByRole("spinbutton", { name: "จำนวน หน้ากาก" })).toHaveValue(2);
  });

  it("needs a photo of each box's expiry date before the summary", () => {
    function EvidenceHarness() {
      const [cart, setCart] = useState<CartItem[]>([]);
      const [selectedId, setSelectedId] = useState("");
      return <WithdrawCart products={products} cart={cart} onCartChange={setCart} selectedId={selectedId} onSelect={setSelectedId}
        onLookupBarcode={vi.fn()} onScan={vi.fn()} busy={false} onConfirm={vi.fn()}
        onEvidence={(id) => setCart((lines) => lines.map((l) => l.productId === id ? { ...l, evidence: "/9j/AA" } : l))} />;
    }
    render(<EvidenceHarness />);
    add("ถุงมือ", "1");
    expect(screen.getByRole("button", { name: "ตกลง" })).toBeDisabled();
    expect(screen.getByRole("status", { name: "" })).toHaveTextContent(/ยังขาด 1 รายการ/);
    fireEvent.click(screen.getByRole("button", { name: "ถ่ายรูปวันหมดอายุ ถุงมือ" }));
    expect(screen.getByText(/มีรูปหลักฐานแล้ว/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ตกลง" })).toBeEnabled();
  });
});

