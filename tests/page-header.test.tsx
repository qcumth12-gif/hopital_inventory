import { render, screen } from "@testing-library/react";
import { Boxes } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";

describe("PageHeader", () => {
  it("shows the icon beside the title when given", () => {
    const { container } = render(<PageHeader icon={Boxes} title="ยอดคงเหลือในคลัง" description="คลังเวชภัณฑ์ MAIN" />);
    expect(screen.getByRole("heading", { name: "ยอดคงเหลือในคลัง" })).toBeInTheDocument();
    expect(container.querySelector(".page-header-icon svg")).not.toBeNull();
  });
  it("works without an icon", () => {
    const { container } = render(<PageHeader title="ประวัติ" description="x" />);
    expect(container.querySelector(".page-header-icon")).toBeNull();
  });
});
