import { fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { ProductSummary } from "@/components/ProductSummary";

const base = { productId: "a", sku: "MTH-0001", productName: "สเปรย์ปรับอากาศ", baseUnit: "กระป๋อง", quantity: 2 };

describe("ProductSummary", () => {
  it("shows the photo icon, name and balance but not the SKU", () => {
    const onShowPhoto = vi.fn();
    render(<details><ProductSummary product={{ ...base, photoUrl: "https://example.test/a.jpg" }} onShowPhoto={onShowPhoto} /></details>);
    expect(screen.getByRole("img", { name: "สเปรย์ปรับอากาศ" })).toHaveAttribute("src", "https://example.test/a.jpg");
    expect(screen.getByText("สเปรย์ปรับอากาศ")).toBeInTheDocument();
    expect(screen.getByText("2 กระป๋อง")).toBeInTheDocument();
    expect(screen.queryByText(/MTH-0001/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "ดูรูป สเปรย์ปรับอากาศ" }));
    expect(onShowPhoto).toHaveBeenCalledTimes(1);
  });
  it("shows a placeholder icon when there is no photo", () => {
    render(<details><ProductSummary product={base} onShowPhoto={vi.fn()} /></details>);
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
