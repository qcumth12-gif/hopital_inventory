import { act, render, screen } from "@testing-library/react";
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
});
