import { render, screen, within } from "@testing-library/react";
import { beforeEach, vi } from "vitest";
import { AppShell } from "@/components/layout/AppShell";

let pathname = "/stock";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

beforeEach(() => {
  localStorage.clear();
  pathname = "/stock";
});

describe("AppShell", () => {
  it("shows the hospital identity and core staff navigation", () => {
    render(<AppShell><div>เนื้อหา</div></AppShell>);
    expect(screen.getAllByText("โรงพยาบาลมหาวชิราลงกรณธัญบุรี")).toHaveLength(2);
    expect(screen.getAllByText("การดูแลผู้ป่วยมะเร็งแบบประคับประคอง (Palliative Care)")).toHaveLength(2);
    expect(screen.getAllByText("ค้นหาบาร์โค้ด").length).toBeGreaterThan(0);
    expect(screen.getByText("เนื้อหา")).toBeInTheDocument();
  });

  it("marks the open page as current", () => {
    render(<AppShell><div /></AppShell>);
    const side = screen.getByRole("navigation", { name: "เมนูหลัก" });
    expect(within(side).getByRole("link", { name: "สต็อก" })).toHaveAttribute("aria-current", "page");
    expect(within(side).getByRole("link", { name: "ภาพรวม" })).not.toHaveAttribute("aria-current");
  });

  it("hides the admin group until the user is known to be an admin", () => {
    render(<AppShell><div /></AppShell>);
    expect(screen.queryByText("ผู้ดูแลระบบ")).toBeNull();
    expect(screen.queryByRole("link", { name: "จัดการผู้ใช้" })).toBeNull();
    expect(screen.getByRole("link", { name: "จัดการสินค้า" })).toBeInTheDocument();
  });

  it("shows the admin group for an admin", async () => {
    localStorage.setItem("wh_profile", JSON.stringify({ displayName: "ก", role: "ADMIN" }));
    render(<AppShell><div /></AppShell>);
    expect(await screen.findByRole("link", { name: "จัดการผู้ใช้" })).toBeInTheDocument();
  });

  it("gives staff a 4-button mobile bar ending in stock", () => {
    render(<AppShell><div /></AppShell>);
    const bar = screen.getByRole("navigation", { name: "เมนูมือถือ" });
    expect(within(bar).getAllByRole("link").map((a) => a.textContent)).toEqual(["ภาพรวม", "สแกน", "เบิก", "สต็อก"]);
  });

  it("gives admins receive as the 4th mobile button", async () => {
    localStorage.setItem("wh_profile", JSON.stringify({ displayName: "ก", role: "ADMIN" }));
    render(<AppShell><div /></AppShell>);
    const bar = screen.getByRole("navigation", { name: "เมนูมือถือ" });
    const receive = await within(bar).findByRole("link", { name: "รับ" });
    expect(receive).toHaveAttribute("href", "/admin/receive");
  });
});
