import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { vi } from "vitest";
import { CalendarWidget, type CalendarRow } from "@/components/CalendarWidget";

const rows: CalendarRow[] = [
  { transactionId: "1", timestamp: "2026-12-12T02:00:00Z", type: "IN", productName: "สบู่", quantity: 5, unit: "ชิ้น" },
  { transactionId: "2", timestamp: "2026-12-12T03:00:00Z", type: "OUT", productName: "ถุงมือ", quantity: 2, unit: "กล่อง" },
  { transactionId: "3", timestamp: "2026-12-03T03:00:00Z", type: "OUT", productName: "หน้ากาก", quantity: 1, unit: "ชิ้น" },
];

describe("CalendarWidget", () => {
  it("marks days green for receiving and blue for withdrawing, with the month's totals", async () => {
    const load = vi.fn().mockResolvedValue(rows);
    render(<CalendarWidget today="2026-12-12" load={load} onClose={vi.fn()} />);
    expect(load).toHaveBeenCalledWith("2026-12");
    expect(screen.getByRole("heading", { name: "ธันวาคม 2569" })).toBeInTheDocument();
    const day12 = await screen.findByRole("button", { name: /12 ธันวาคม 2569: รับเข้า 5, เบิก 2/ });
    expect(day12.querySelector(".cal-mark.in")).not.toBeNull();
    expect(day12.querySelector(".cal-mark.out")).not.toBeNull();
    const day3 = screen.getByRole("button", { name: /^3 ธันวาคม 2569: เบิก 1/ });
    expect(day3.querySelector(".cal-mark.in")).toBeNull();
    expect(screen.getByTestId("cal-total-in")).toHaveTextContent("5");
    expect(screen.getByTestId("cal-total-out")).toHaveTextContent("3");
  });
  it("lists a day's movements when tapped (today is open first)", async () => {
    render(<CalendarWidget today="2026-12-12" load={vi.fn().mockResolvedValue(rows)} onClose={vi.fn()} />);
    const list = await screen.findByRole("list", { name: /12 ธันวาคม 2569/ });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /^3 ธันวาคม 2569/ }));
    expect(within(screen.getByRole("list", { name: /3 ธันวาคม 2569/ })).getByText("หน้ากาก")).toBeInTheDocument();
  });
  it("moves to the previous month", async () => {
    const load = vi.fn().mockResolvedValue([]);
    render(<CalendarWidget today="2026-12-12" load={load} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "เดือนก่อน" }));
    await waitFor(() => expect(load).toHaveBeenLastCalledWith("2026-11"));
    expect(screen.getByRole("heading", { name: "พฤศจิกายน 2569" })).toBeInTheDocument();
  });
});
