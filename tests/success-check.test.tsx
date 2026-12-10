import { act, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { SuccessCheck, successMessage } from "@/components/SuccessCheck";

describe("successMessage", () => {
  it("names each completed action", () => {
    expect(successMessage("withdrawStock")).toBe("เบิกของสำเร็จ");
    expect(successMessage("receiveStock")).toBe("รับของเข้าคลังสำเร็จ");
    expect(successMessage("createProduct")).toBe("เพิ่มสินค้าสำเร็จ");
    expect(successMessage("deleteProduct")).toBe("ลบสินค้าสำเร็จ");
    expect(successMessage("updateProduct")).toBe("บันทึกการแก้ไขสำเร็จ");
    expect(successMessage("somethingElse")).toBeUndefined();
  });
});

describe("SuccessCheck", () => {
  it("announces the message and closes itself", () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    render(<SuccessCheck message="เบิกของสำเร็จ" detail="ถุงมือยาง × 5" onDone={onDone} />);
    expect(screen.getByRole("status")).toHaveTextContent("เบิกของสำเร็จ");
    expect(screen.getByRole("status")).toHaveTextContent("ถุงมือยาง × 5");
    act(() => { vi.advanceTimersByTime(1600); });
    expect(onDone).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
