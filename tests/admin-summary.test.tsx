import { render, screen } from "@testing-library/react";
import { AdminSummary } from "@/components/admin/AdminSummary";
import { mockProducts } from "@/data/mock-data";
describe("AdminSummary",()=>{it("shows SKU and urgent stock counts",()=>{render(<AdminSummary products={mockProducts}/>);expect(screen.getByText("20")).toBeInTheDocument();expect(screen.getByText("SKU ทั้งหมด")).toBeInTheDocument();expect(screen.getByText("หมดสต็อก")).toBeInTheDocument();});});
