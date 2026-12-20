import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WithdrawalReview, type Withdrawal } from "@/components/WithdrawalReview";

const row = (id: string, extra: Partial<Withdrawal> = {}): Withdrawal => ({
  transactionId: id, timestamp: "2026-12-21T03:00:00.000Z", productName: `สินค้า ${id}`, sku: "MTH-1", unit: "กล่อง", quantity: 2,
  reference: "", operator: "พยาบาลเอ", photoUrl: `https://x/${id}.webp`, ...extra,
});

describe("WithdrawalReview", () => {
  it("lists waiting withdrawals with who took what, and acknowledges one", () => {
    const onAcknowledge = vi.fn();
    render(<WithdrawalReview rows={[row("a"), row("b", { acknowledgedAt: "2026-12-21T04:00:00Z", acknowledgedBy: "แอดมิน" })]} busy={false} onAcknowledge={onAcknowledge} />);
    const list = screen.getByRole("list", { name: "การเบิกที่รอรับทราบ" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(within(list).getByText("พยาบาลเอ")).toBeInTheDocument();
    fireEvent.click(within(list).getByRole("button", { name: "รับทราบ ✅" }));
    expect(onAcknowledge).toHaveBeenCalledWith(["a"]);
  });

  it("opens the photo large and acknowledges from there", () => {
    const onAcknowledge = vi.fn();
    render(<WithdrawalReview rows={[row("a")]} busy={false} onAcknowledge={onAcknowledge} />);
    fireEvent.click(screen.getByRole("button", { name: "ดูรูปวันหมดอายุ สินค้า a" }));
    const dialog = screen.getByRole("dialog", { name: "รูปวันหมดอายุ สินค้า a" });
    expect(within(dialog).getByRole("img")).toHaveAttribute("src", "https://x/a.webp");
    fireEvent.click(within(dialog).getByRole("button", { name: "รับทราบ ✅" }));
    expect(onAcknowledge).toHaveBeenCalledWith(["a"]);
  });

  it("shows acknowledged ones on their own tab", () => {
    render(<WithdrawalReview rows={[row("b", { acknowledgedAt: "2026-12-21T04:00:00Z", acknowledgedBy: "แอดมิน" })]} busy={false} onAcknowledge={vi.fn()} />);
    expect(screen.getByText("ไม่มีรายการรอรับทราบ ✅")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /รับทราบแล้ว/ }));
    expect(screen.getByText(/รับทราบโดย แอดมิน/)).toBeInTheDocument();
  });
});
