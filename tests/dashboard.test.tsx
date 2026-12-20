import { fireEvent, render, screen, within } from "@testing-library/react";
import { Dashboard, DashboardSkeleton, type DashboardProps } from "@/components/Dashboard";
import { percentChange } from "@/components/dashboard/KpiCard";

const daily = Array.from({ length: 90 }, (_, i) => ({ date: `2026-10-${String(i + 1).padStart(2, "0")}`, in: i, out: 1 }));
const base: DashboardProps = {
  products: [
    { productId: "a", sku: "MTH-0001", productName: "แอลกอฮอล์", baseUnit: "ขวด", quantity: 1200, minStock: 100 },
    { productId: "b", sku: "MTH-0002", productName: "หน้ากาก", baseUnit: "ชิ้น", quantity: 50, minStock: 100 },
    { productId: "c", sku: "MTH-0003", productName: "ถุงมือ", baseUnit: "ชิ้น", quantity: 120, minStock: 100 },
  ],
  daily, monthIn: 1100, monthOut: 900, prevMonthIn: 1000, prevMonthOut: 1000,
  recent: [
    { transactionId: "t1", timestamp: "2026-12-10T07:25:00Z", type: "IN", productName: "หน้ากาก", quantity: 1000, unit: "ชิ้น", operator: "จิราภรณ์" },
    { transactionId: "t2", timestamp: "2026-12-10T06:50:00Z", type: "OUT", productName: "ถุงมือ", quantity: 200, unit: "ชิ้น", operator: "" },
  ],
  isAdmin: false,
};

const kpi = (label: string) => screen.getByText(label).closest("[data-kpi]") as HTMLElement;

describe("percentChange", () => {
  it("is relative to the previous period", () => {
    expect(percentChange(110, 100)).toBeCloseTo(10);
    expect(percentChange(90, 100)).toBeCloseTo(-10);
  });
  it("is unknown when there was nothing before", () => {
    expect(percentChange(5, 0)).toBeNull();
  });
});

describe("Dashboard", () => {
  it("welcomes the user with a hero banner", () => {
    render(<Dashboard {...base} />);
    expect(screen.getByRole("heading", { name: "ยินดีต้อนรับสู่ระบบคลังสินค้า" })).toBeInTheDocument();
  });

  it("shows the four KPIs", () => {
    render(<Dashboard {...base} />);
    expect(kpi("สินค้าทั้งหมด")).toHaveTextContent("3");
    expect(kpi("เบิกเดือนนี้")).toHaveTextContent("900");
    expect(kpi("รับเข้าเดือนนี้")).toHaveTextContent("1,100");
    expect(kpi("สต็อกต่ำ")).toHaveTextContent("1");
  });

  it("shows month-over-month change with its direction", () => {
    render(<Dashboard {...base} />);
    expect(kpi("รับเข้าเดือนนี้")).toHaveTextContent("▲ +10.0%");
    expect(kpi("เบิกเดือนนี้")).toHaveTextContent("▼ -10.0%");
  });

  it("shows no percentage when last month had nothing", () => {
    render(<Dashboard {...base} prevMonthIn={0} prevMonthOut={0} />);
    expect(kpi("รับเข้าเดือนนี้")).not.toHaveTextContent("%");
  });

  it("changes the chart range between 7, 30 and 90 days", () => {
    render(<Dashboard {...base} />);
    const rows = () => within(screen.getByRole("table", { name: /รับเข้าและเบิกจ่ายรายวัน/ })).getAllByRole("row").length - 1;
    expect(rows()).toBe(30);
    fireEvent.change(screen.getByLabelText("ช่วงเวลา"), { target: { value: "7" } });
    expect(rows()).toBe(7);
    fireEvent.change(screen.getByLabelText("ช่วงเวลา"), { target: { value: "90" } });
    expect(rows()).toBe(90);
  });

  it("draws one pair of bars per day, sized against the axis top", () => {
    render(<Dashboard {...base} />);
    const days = screen.getAllByTestId("bar-day");
    expect(days).toHaveLength(30);
    const [inBar, outBar] = Array.from(days[29].querySelectorAll<HTMLElement>(".bar"));
    expect(inBar).toHaveClass("series-in");
    expect(outBar).toHaveClass("series-out");
    expect(inBar.style.height).toBe("89%"); // 89 on a 0–100 axis
    expect(outBar.style.height).toBe("1%");
  });

  it("shows the day's numbers when a bar column is chosen with the keyboard", () => {
    render(<Dashboard {...base} />);
    const plot = screen.getByRole("img", { name: /แผนภูมิแท่ง/ });
    fireEvent.keyDown(plot, { key: "ArrowLeft" });
    expect(screen.getAllByTestId("bar-day")[29]).toHaveClass("active");
    expect(within(plot).getByRole("status")).toHaveTextContent("รับเข้า 89");
  });

  it("lists three alerts, worst first, filling with normal items", () => {
    render(<Dashboard {...base} />);
    const items = within(screen.getByRole("region", { name: "แจ้งเตือนสำคัญ" })).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("หน้ากาก");
    expect(items[0]).toHaveTextContent("ต่ำกว่าขั้นต่ำ");
    expect(items[1]).toHaveTextContent("ถุงมือ");
    expect(items[2]).toHaveTextContent("แอลกอฮอล์");
    expect(items[2]).toHaveTextContent("ปกติ");
  });

  it("shows who did each recent movement, with quantity and unit", () => {
    render(<Dashboard {...base} />);
    const rows = within(screen.getByRole("region", { name: "รายการล่าสุด" })).getAllByRole("row");
    expect(rows[1]).toHaveTextContent("รับเข้าคลัง : หน้ากาก");
    expect(rows[1]).toHaveTextContent("+1,000 ชิ้น");
    expect(rows[1]).toHaveTextContent("จิราภรณ์");
    expect(rows[2]).toHaveTextContent("เบิกของ : ถุงมือ");
    expect(rows[2]).toHaveTextContent("-200 ชิ้น");
    expect(within(rows[2]).getAllByRole("cell").at(-1)).toHaveTextContent("-");
  });

  it("renders with no data", () => {
    render(<Dashboard products={[]} daily={[]} monthIn={0} monthOut={0} prevMonthIn={0} prevMonthOut={0} recent={[]} isAdmin={false} />);
    expect(kpi("สินค้าทั้งหมด")).toHaveTextContent("0");
    expect(screen.getAllByText("ยังไม่มีรายการ").length).toBeGreaterThan(0);
  });

  it("hides admin shortcuts from staff and shows them to admins", () => {
    const { rerender } = render(<Dashboard {...base} />);
    const shortcuts = () => screen.getByRole("region", { name: "ทางลัด" });
    expect(within(shortcuts()).queryByText("รับเข้าคลัง")).toBeNull();
    expect(within(shortcuts()).getByText("เบิกของ")).toBeInTheDocument();
    rerender(<Dashboard {...base} isAdmin />);
    expect(within(shortcuts()).getByText("รับเข้าคลัง")).toBeInTheDocument();
    expect(within(shortcuts()).getAllByRole("link")).toHaveLength(6);
  });
});

describe("DashboardSkeleton", () => {
  it("shows placeholders while loading", () => {
    render(<DashboardSkeleton />);
    expect(screen.getByTestId("dashboard-skeleton")).toBeInTheDocument();
  });
});
