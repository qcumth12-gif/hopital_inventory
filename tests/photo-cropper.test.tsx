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

  it("opens with the whole photo as taken, not zoomed in", () => {
    const { container } = render(<PhotoCropper src="data:image/jpeg;base64,AA" onDone={vi.fn()} onCancel={vi.fn()} />);
    const img = container.querySelector(".cropper-frame img") as HTMLImageElement;
    Object.defineProperty(img, "naturalWidth", { value: 600 });
    Object.defineProperty(img, "naturalHeight", { value: 800 });
    fireEvent.load(img);
    const slider = screen.getByRole("slider", { name: "ซูม" });
    expect(slider).toHaveValue("0.75");
    expect(slider).toHaveAttribute("min", "0.75");
    // portrait photo: full height of the frame, narrower than it
    expect(parseFloat(img.style.height)).toBeCloseTo(parseFloat(img.style.width) * 4 / 3);
  });

  it("turns the photo a quarter turn so it can stand upright or lie flat", () => {
    const ctx = { translate: vi.fn(), rotate: vi.fn(), drawImage: vi.fn() };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/jpeg;base64,ROTATED");
    const { container } = render(<PhotoCropper src="data:image/jpeg;base64,AA" onDone={vi.fn()} onCancel={vi.fn()} />);
    const img = container.querySelector(".cropper-frame img") as HTMLImageElement;
    expect(screen.getByRole("button", { name: /หมุนขวา/ })).toBeDisabled();
    Object.defineProperty(img, "naturalWidth", { value: 800, configurable: true });
    Object.defineProperty(img, "naturalHeight", { value: 600, configurable: true });
    fireEvent.load(img);
    fireEvent.click(screen.getByRole("button", { name: /หมุนขวา/ }));
    expect(ctx.rotate).toHaveBeenCalledWith(Math.PI / 2);
    expect(img.getAttribute("src")).toBe("data:image/jpeg;base64,ROTATED");
    vi.restoreAllMocks();
  });
});
