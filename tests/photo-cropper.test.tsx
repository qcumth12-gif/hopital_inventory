import { fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { PhotoCropper } from "@/components/PhotoCropper";

describe("PhotoCropper", () => {
  it("shows the photo in a square frame with zoom, retake and confirm", () => {
    const onCancel = vi.fn();
    render(<PhotoCropper src="data:image/jpeg;base64,AA" onDone={vi.fn()} onCancel={onCancel} />);
    expect(screen.getByRole("dialog", { name: "ครอปรูปสินค้า" })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "ซูม" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /ใช้รูปนี้/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /ถ่ายใหม่/ }));
    expect(onCancel).toHaveBeenCalled();
  });
});
