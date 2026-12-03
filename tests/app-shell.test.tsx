import { render, screen } from "@testing-library/react";
import { AppShell } from "@/components/layout/AppShell";

describe("AppShell", () => {
  it("shows the hospital identity and core staff navigation", () => {
    render(<AppShell><div>เนื้อหา</div></AppShell>);
    expect(screen.getAllByText("โรงพยาบาลมหาวชิราลงกรณธัญบุรี")).toHaveLength(2);
    expect(screen.getAllByText("การดูแลผู้ป่วยมะเร็งแบบประคับประคอง (Palliative Care)")).toHaveLength(2);
    expect(screen.getAllByText("ค้นหาบาร์โค้ด").length).toBeGreaterThan(0);
    expect(screen.getByText("เนื้อหา")).toBeInTheDocument();
  });
});
