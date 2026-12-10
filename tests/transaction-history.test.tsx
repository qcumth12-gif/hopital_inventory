import { fireEvent, render, screen, within } from "@testing-library/react";
import { vi } from "vitest";
import { TransactionHistory } from "@/components/TransactionHistory";
import type { HistoryRow } from "@/lib/movement-history";

const row = (timestamp: string, type: string, quantity: number, productName: string): HistoryRow =>
  ({ transactionId: timestamp + productName, timestamp, type, productName, sku: "MTH-1", unit: "ชิ้น", quantity, balanceAfter: 3, reference: "INV-1", operator: "Aou" });
const rows = [
  row("2026-12-02T03:00:00Z", "OUT", 2, "ถุงมือ"),
  row("2026-12-01T03:00:00Z", "IN", 5, "สบู่"),
  row("2026-11-15T03:00:00Z", "IN", 9, "หน้ากาก"),
];

describe("TransactionHistory", () => {
  it("shows the newest month with its totals and rows", () => {
    render(<TransactionHistory rows={rows} onExport={vi.fn()} />);
    expect(screen.getByLabelText("เดือน")).toHaveValue("2026-12");
    expect(screen.getByTestId("total-in")).toHaveTextContent("5");
    expect(screen.getByTestId("total-out")).toHaveTextContent("2");
    expect(screen.getAllByTestId("history-row")).toHaveLength(2);
    expect(screen.queryByText("หน้ากาก")).toBeNull();
  });
  it("switches month and filters by type", () => {
    render(<TransactionHistory rows={rows} onExport={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("เดือน"), { target: { value: "2026-11" } });
    expect(screen.getByText("หน้ากาก")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("เดือน"), { target: { value: "2026-12" } });
    fireEvent.change(screen.getByLabelText("ประเภท"), { target: { value: "OUT" } });
    const list = screen.getAllByTestId("history-row");
    expect(list).toHaveLength(1);
    expect(within(list[0]).getByText("ถุงมือ")).toBeInTheDocument();
  });
  it("exports the shown month or every month", () => {
    const onExport = vi.fn();
    render(<TransactionHistory rows={rows} onExport={onExport} />);
    fireEvent.click(screen.getByRole("button", { name: /Excel เดือนนี้/ }));
    expect(onExport).toHaveBeenLastCalledWith(["2026-12"]);
    fireEvent.click(screen.getByRole("button", { name: /Excel ทุกเดือน/ }));
    expect(onExport).toHaveBeenLastCalledWith(["2026-12", "2026-11"]);
  });
  it("says when there is nothing yet", () => {
    render(<TransactionHistory rows={[]} onExport={vi.fn()} />);
    expect(screen.getByText("ยังไม่มีประวัติรับเข้า / เบิกออก")).toBeInTheDocument();
  });
});
