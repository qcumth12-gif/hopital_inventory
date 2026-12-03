import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ScannerPanel } from "@/components/staff/ScannerPanel";

describe("ScannerPanel", () => {
  it("finds a product by manual barcode and changes quantity", async () => {
    const user = userEvent.setup();
    render(<ScannerPanel />);
    await user.type(screen.getByLabelText("กรอกรหัสบาร์โค้ด"), "0880123456789");
    await user.click(screen.getByRole("button", { name: "ค้นหาสินค้า" }));
    expect(screen.getByText("หน้ากากอนามัยทางการแพทย์")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "เพิ่มจำนวน" }));
    expect(screen.getByLabelText("จำนวนเบิก")).toHaveValue(2);
  });
});
