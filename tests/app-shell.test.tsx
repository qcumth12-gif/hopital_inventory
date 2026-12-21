import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, vi } from "vitest";
import { AppShell } from "@/components/layout/AppShell";

let pathname = "/stock";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

beforeEach(() => {
  localStorage.clear();
  pathname = "/stock";
});

const poweredLine = (_: string, el: Element | null) =>
  !!el?.classList.contains("powered-by") && el.textContent?.replace(/\s+/g, " ").trim() === "Powered by MTH QCU";

describe("AppShell", () => {
  it("shows the hospital identity and core staff navigation", () => {
    render(<AppShell><div>เนื้อหา</div></AppShell>);
    expect(screen.getAllByText("โรงพยาบาลมหาวชิราลงกรณธัญบุรี")).toHaveLength(2);
    expect(screen.getAllByText("หออภิบาลคุณภาพชีวิต")).toHaveLength(2);
    expect(screen.getAllByText("Quality of life care unit")).toHaveLength(2);
    expect(screen.getAllByText("ค้นหาบาร์โค้ด").length).toBeGreaterThan(0);
    expect(screen.getByText("เนื้อหา")).toBeInTheDocument();
  });

  it("credits MTH QCU under the sidebar and in the mobile menu", async () => {
    render(<AppShell><div /></AppShell>);
    expect(screen.getByText(poweredLine)).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole("navigation", { name: "เมนูมือถือ" })).getByRole("button", { name: "เมนู" }));
    const sheet = await screen.findByRole("dialog", { name: "เมนูทั้งหมด" });
    expect(within(sheet).getByText(poweredLine)).toBeInTheDocument();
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
    expect(screen.getByRole("link", { name: "เพิ่มสินค้า" })).toBeInTheDocument();
  });

  it("shows the admin group for an admin", async () => {
    localStorage.setItem("wh_profile", JSON.stringify({ displayName: "ก", role: "ADMIN" }));
    render(<AppShell><div /></AppShell>);
    expect(await screen.findByRole("link", { name: "จัดการผู้ใช้" })).toBeInTheDocument();
    // "ศูนย์ควบคุม" was the same page as ภาพรวม, so it is gone.
    expect(screen.queryByRole("link", { name: "ศูนย์ควบคุม" })).toBeNull();
  });

  it("gives everyone a mobile bar with receive and a menu button", () => {
    render(<AppShell><div /></AppShell>);
    const bar = screen.getByRole("navigation", { name: "เมนูมือถือ" });
    expect(within(bar).getAllByRole("link").map((a) => a.textContent)).toEqual(["ภาพรวม", "สแกน", "สต็อก", "เบิก", "รับ"]);
    expect(within(bar).getByRole("link", { name: "รับ" })).toHaveAttribute("href", "/receive");
  });

  it("lists receive in the staff sidebar", () => {
    render(<AppShell><div /></AppShell>);
    expect(screen.getByRole("link", { name: "รับเข้าคลัง" })).toHaveAttribute("href", "/receive");
  });

  it("opens every page, add product and admin ones included, from the mobile menu button", async () => {
    localStorage.setItem("wh_profile", JSON.stringify({ displayName: "ก", role: "ADMIN" }));
    pathname = "/admin/products";
    render(<AppShell><div /></AppShell>);
    const bar = screen.getByRole("navigation", { name: "เมนูมือถือ" });
    const button = within(bar).getByRole("button", { name: "เมนู" });
    expect(button).toHaveClass("is-active"); // the open page is not in the bar
    fireEvent.click(button);
    const sheet = await screen.findByRole("dialog", { name: "เมนูทั้งหมด" });
    expect(within(sheet).getByRole("link", { name: "เพิ่มสินค้า" })).toHaveAttribute("aria-current", "page");
    expect(within(sheet).getByRole("link", { name: "จัดการผู้ใช้" })).toHaveAttribute("href", "/admin/users");
    for (const onBar of ["ภาพรวม", "ค้นหาบาร์โค้ด", "สต็อก", "เบิกของ", "รับเข้าคลัง"]) {
      expect(within(sheet).queryByRole("link", { name: onBar })).toBeNull();
    }
    fireEvent.click(within(sheet).getByRole("link", { name: "จัดการผู้ใช้" }));
    expect(screen.queryByRole("dialog", { name: "เมนูทั้งหมด" })).toBeNull();
  });
});
