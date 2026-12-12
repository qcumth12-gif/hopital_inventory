import { act, fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { TopBar } from "@/components/layout/TopBar";

let pathname = "/admin/receive";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

describe("TopBar", () => {
  it("shows a breadcrumb for the open page", () => {
    render(<TopBar />);
    expect(screen.getByRole("navigation", { name: "ตำแหน่งหน้า" })).toHaveTextContent("ผู้ดูแลระบบ › รับเข้าคลัง");
  });

  it("shows the low-stock count on the bell", () => {
    pathname = "/";
    render(<TopBar />);
    act(() => { window.dispatchEvent(new CustomEvent("warehouse-alerts", { detail: { low: 3 } })); });
    const bell = screen.getByRole("link", { name: "แจ้งเตือน 3 รายการ" });
    expect(bell).toHaveTextContent("3");
    expect(bell).toHaveAttribute("href", "/stock?status=low");
  });

  it("hides the badge when nothing is low", () => {
    render(<TopBar />);
    act(() => { window.dispatchEvent(new CustomEvent("warehouse-alerts", { detail: { low: 0 } })); });
    expect(screen.getByRole("link", { name: "แจ้งเตือน" })).not.toHaveTextContent(/\d/);
  });

  it("opens the receive/withdraw calendar from the date", async () => {
    pathname = "/";
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, items: [] }) });
    vi.stubGlobal("fetch", fetchMock);
    render(<TopBar />);
    fireEvent.click(await screen.findByRole("button", { name: /วัน/ }));
    expect(screen.getByRole("dialog", { name: "ปฏิทินรับเข้า / เบิกของ" })).toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).action).toBe("listMonthMovements");
    fireEvent.click(screen.getByRole("button", { name: "ปิดปฏิทิน" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    vi.unstubAllGlobals();
  });
});
