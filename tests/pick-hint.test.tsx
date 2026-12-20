import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PickHint } from "@/components/PickHint";
import { fefoPicks } from "@/lib/lots";

describe("first-expiry-first-out", () => {
  const lots = [{ expiryDate: "2026-12-13", quantity: 1 }, { expiryDate: "2026-12-12", quantity: 1 }, { quantity: 3 }];
  it("takes the earliest expiry first, undated last", () => {
    expect(fefoPicks(lots, 1)).toEqual([{ expiryDate: "2026-12-12", quantity: 1 }]);
    expect(fefoPicks(lots, 3)).toEqual([{ expiryDate: "2026-12-12", quantity: 1 }, { expiryDate: "2026-12-13", quantity: 1 }, { quantity: 1 }]);
  });
  it("tells the person withdrawing which box to take", () => {
    render(<PickHint lots={lots} quantity={1} unit="กล่อง" today="2026-11-01" />);
    expect(screen.getByRole("note")).toHaveTextContent("หยิบกล่องที่หมดอายุก่อน: 1 กล่อง หมด 12 ธ.ค. 2569");
  });
  it("warns when the box to take has already expired", () => {
    render(<PickHint lots={[{ expiryDate: "2026-12-12", quantity: 1 }]} quantity={1} unit="กล่อง" today="2026-12-21" />);
    expect(screen.getByRole("note")).toHaveTextContent(/มีของหมดอายุแล้ว/);
  });
  it("says nothing when all stock has one date far away", () => {
    const { container } = render(<PickHint lots={[{ expiryDate: "2028-01-01", quantity: 4 }]} quantity={1} unit="กล่อง" today="2026-12-21" />);
    expect(container).toBeEmptyDOMElement();
  });
});
