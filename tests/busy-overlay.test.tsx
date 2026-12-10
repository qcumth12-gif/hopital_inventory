import { act, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { BusyOverlay } from "@/components/BusyOverlay";

describe("BusyOverlay", () => {
  it("appears after a short delay so quick actions do not flash", () => {
    vi.useFakeTimers();
    const { rerender } = render(<BusyOverlay busy />);
    expect(screen.queryByRole("status")).toBeNull();
    act(() => { vi.advanceTimersByTime(200); });
    expect(screen.getByRole("status")).toHaveTextContent("กำลังดำเนินการ");
    rerender(<BusyOverlay busy={false} />);
    expect(screen.queryByRole("status")).toBeNull();
    vi.useRealTimers();
  });
});
