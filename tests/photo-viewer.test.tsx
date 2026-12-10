import { fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { PhotoViewer } from "@/components/PhotoViewer";

describe("PhotoViewer", () => {
  it("shows the photo full size in a dialog and closes on Escape, backdrop or button", () => {
    const onClose = vi.fn();
    render(<PhotoViewer url="https://example.test/p.jpg" name="สเปรย์ปรับอากาศ" onClose={onClose} />);
    const dialog = screen.getByRole("dialog", { name: "สเปรย์ปรับอากาศ" });
    expect(screen.getByRole("img", { name: "สเปรย์ปรับอากาศ" })).toHaveAttribute("src", "https://example.test/p.jpg");
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(dialog);
    fireEvent.click(screen.getByRole("button", { name: "ปิด" }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });
  it("offers a download when given a file name", () => {
    render(<PhotoViewer url="data:image/png;base64,AA" name="ป้าย" download="MTH-1.png" onClose={vi.fn()} />);
    expect(screen.getByRole("link", { name: /ดาวน์โหลด PNG/ })).toHaveAttribute("download", "MTH-1.png");
  });
});
