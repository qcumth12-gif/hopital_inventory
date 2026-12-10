import { render, screen, within } from "@testing-library/react";
import { Dashboard, type DashboardProps } from "@/components/Dashboard";

const daily = Array.from({ length: 30 }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, "0")}`, in: i, out: 1 }));
const base: DashboardProps = {
  products: [
    { productId: "a", sku: "MTH-0001", productName: "แอลกอฮอล์", baseUnit: "ขวด", quantity: 1200, minStock: 100 },
    { productId: "b", sku: "MTH-0002", productName: "หน้ากาก", baseUnit: "ชิ้น", quantity: 50, minStock: 100 },
    { productId: "c", sku: "MTH-0003", productName: "ถุงมือ", baseUnit: "ชิ้น", quantity: 120, minStock: 100 },
  ],
  daily, monthIn: 963, monthOut: 842,
  recent: [{ transactionId: "t1", timestamp: "2026-12-10T07:25:00Z", type: "IN", productName: "หน้ากาก", quantity: 1000 }],
  isAdmin: false,
};

function kpi(label: string) {
  return screen.getByText(label).closest("[data-kpi]") as HTMLElement;
}

describe("Dashboard", () => {
  it("shows the four KPIs", () => {
    render(<Dashboard {...base} />);
    expect(kpi("สินค้าทั้งหมด")).toHaveTextContent("3");
    expect(kpi("เบิกเดือนนี้")).toHaveTextContent("842");
    expect(kpi("รับเข้าเดือนนี้")).toHaveTextContent("963");
    expect(kpi("สต็อกต่ำ")).toHaveTextContent("1");
  });

  it("lists alerts with low items first", () => {
    render(<Dashboard {...base} />);
    const items = within(screen.getByRole("region", { name: "แจ้งเตือนสำคัญ" })).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("หน้ากาก");
    expect(items[0]).toHaveTextContent("ต่ำกว่าขั้นต่ำ");
    expect(items[1]).toHaveTextContent("ถุงมือ");
  });

  it("renders with no data", () => {
    render(<Dashboard products={[]} daily={[]} monthIn={0} monthOut={0} recent={[]} isAdmin={false} />);
    expect(kpi("สินค้าทั้งหมด")).toHaveTextContent("0");
    expect(screen.getAllByText("ยังไม่มีรายการ").length).toBeGreaterThan(0);
  });

  it("hides admin shortcuts from staff", () => {
    render(<Dashboard {...base} />);
    const shortcuts = screen.getByRole("region", { name: "ทางลัด" });
    expect(within(shortcuts).queryByText("รับเข้าคลัง")).toBeNull();
    expect(within(shortcuts).getByText("เบิกของ")).toBeInTheDocument();
  });

  it("shows admin shortcuts to admins", () => {
    render(<Dashboard {...base} isAdmin />);
    expect(within(screen.getByRole("region", { name: "ทางลัด" })).getByText("รับเข้าคลัง")).toBeInTheDocument();
  });
});
