import { fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { LoginView } from "@/components/LoginView";

const id = "U" + "a".repeat(32);

const poweredLine = (_: string, el: Element | null) =>
  !!el?.classList.contains("powered-by") && el.textContent?.replace(/\s+/g, " ").trim() === "Powered by MTH QCU";

describe("LoginView", () => {
  it("shows the hospital branding, heading with highlight, features and slogan", () => {
    render(<LoginView status="signed-out" lineUserId="" onSignIn={vi.fn()} />);
    expect(screen.getByText("มุ่งสู่คุณภาพชีวิตที่ดีกว่า ด้วยการดูแลอย่างใส่ใจ")).toBeInTheDocument();
    const heading = screen.getByRole("heading", { level: 2 });
    expect(heading).toHaveTextContent("ระบบคลังเวชภัณฑ์");
    expect(heading.querySelector(".login-highlight")).toHaveTextContent("เวชภัณฑ์");
    expect(screen.getByRole("list", { name: "ความสามารถของระบบ" }).querySelectorAll("li")).toHaveLength(3);
    expect(screen.getByText(/ดูแลด้วยหัวใจ เพื่อสุขภาพที่ดีกว่า/)).toBeInTheDocument();
    expect(screen.getByText("สำหรับเจ้าหน้าที่ที่ได้รับอนุญาตเท่านั้น")).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toHaveTextContent("โรงพยาบาลมหาวชิราลงกรณธัญบุรี");
  });

  it("credits MTH QCU under the footer", () => {
    render(<LoginView status="signed-out" lineUserId="" onSignIn={vi.fn()} />);
    expect(screen.getByText(poweredLine)).toBeInTheDocument();
  });

  it("welcomes the user and explains what the system does", () => {
    render(<LoginView status="error" lineUserId="" onSignIn={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "เข้าสู่ระบบ" })).toBeInTheDocument();
    expect(screen.getAllByText("โรงพยาบาลมหาวชิราลงกรณธัญบุรี").length).toBeGreaterThan(0);
    expect(screen.getByText("สแกนบาร์โค้ดค้นหาสินค้า")).toBeInTheDocument();
  });

  it("signs in with LINE when the button is pressed", () => {
    const onSignIn = vi.fn();
    render(<LoginView status="error" lineUserId="" onSignIn={onSignIn} />);
    fireEvent.click(screen.getByRole("button", { name: /เข้าสู่ระบบด้วย LINE/ }));
    expect(onSignIn).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert")).toHaveTextContent("เข้าสู่ระบบไม่สำเร็จ");
  });

  it("shows progress and no button while connecting", () => {
    render(<LoginView status="loading" lineUserId="" onSignIn={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("กำลังเชื่อมต่อ LINE");
    expect(screen.queryByRole("button", { name: /LINE/ })).toBeNull();
  });

  it("shows the LINE ID of an account waiting for approval, with copy", () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const onSignIn = vi.fn();
    render(<LoginView status="pending" lineUserId={id} onSignIn={onSignIn} />);
    expect(screen.getByRole("alert")).toHaveTextContent("รอผู้ดูแลระบบอนุมัติ");
    expect(screen.getByText(id)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "คัดลอก" }));
    expect(writeText).toHaveBeenCalledWith(id);
    fireEvent.click(screen.getByRole("button", { name: "ตรวจสอบสถานะอีกครั้ง" }));
    expect(onSignIn).toHaveBeenCalled();
  });

  it("offers no sign-in button when the app is not configured", () => {
    render(<LoginView status="not-configured" lineUserId="" onSignIn={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /LINE/ })).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent("ยังไม่ได้ตั้งค่า");
  });

  it("waits for the user to press the button when signed out", () => {
    const onSignIn = vi.fn();
    render(<LoginView status="signed-out" lineUserId="" onSignIn={onSignIn} />);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("กดปุ่มด้านล่าง");
    fireEvent.click(screen.getByRole("button", { name: /เข้าสู่ระบบด้วย LINE/ }));
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });

  it("confirms a logout and stays on the page", () => {
    const onSignIn = vi.fn();
    render(<LoginView status="logged-out" lineUserId="" onSignIn={onSignIn} />);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("ออกจากระบบเรียบร้อยแล้ว");
    expect(onSignIn).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /เข้าสู่ระบบด้วย LINE/ }));
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });
});
