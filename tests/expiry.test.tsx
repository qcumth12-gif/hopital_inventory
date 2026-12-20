import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { daysUntil, expiryLabel, expiryState } from "@/lib/expiry";
import { ExpiryBadge } from "@/components/ExpiryBadge";

describe("expiry", () => {
  const today = "2026-12-21";
  it("counts days and grades them", () => {
    expect(daysUntil("2027-01-20", today)).toBe(30);
    expect(expiryState("2026-12-21", today)).toBe("expired");
    expect(expiryState("2027-01-20", today)).toBe("soon");
    expect(expiryState("2027-01-21", today)).toBe("ok");
    expect(expiryState(undefined, today)).toBeUndefined();
    expect(expiryLabel("2026-12-31", today)).toBe("อีก 10 วันหมดอายุ");
  });
  it("shows a red badge once expired", () => {
    const { container } = render(<ExpiryBadge expiryDate="2026-12-01" today={today} />);
    expect(screen.getByText(/หมดอายุแล้ว/)).toBeInTheDocument();
    expect(container.querySelector(".expiry-badge.expired")).not.toBeNull();
  });
});
