import type { Barcode, InventoryTransaction, Product } from "@/types/inventory";

const rawProducts: Array<[string, string, string, string, string, number, number, string, boolean?]> = [
  ["P0001", "MED-001", "หน้ากากอนามัยทางการแพทย์", "อุปกรณ์ป้องกัน", "กล่อง", 20, 148, "#D9EEF0"],
  ["P0002", "MED-002", "ถุงมือตรวจโรค ไซซ์ M", "อุปกรณ์ป้องกัน", "กล่อง", 15, 42, "#E8E4F1"],
  ["P0003", "MED-003", "แอลกอฮอล์ 70% ขนาด 450 มล.", "น้ำยาฆ่าเชื้อ", "ขวด", 12, 8, "#DDEAF6"],
  ["P0004", "MED-004", "สำลีแผ่นปราศจากเชื้อ", "วัสดุทำแผล", "ห่อ", 25, 11, "#F4E9DC"],
  ["P0005", "MED-005", "กระบอกฉีดยา 5 มล.", "อุปกรณ์การแพทย์", "ชิ้น", 50, 320, "#E2F0E9"],
  ["P0006", "MED-006", "เข็มฉีดยา เบอร์ 21", "อุปกรณ์การแพทย์", "ชิ้น", 50, 185, "#E7EDF5"],
  ["P0007", "MED-007", "ผ้าก๊อซ 3 × 3 นิ้ว", "วัสดุทำแผล", "ห่อ", 20, 76, "#F2ECE4"],
  ["P0008", "MED-008", "พลาสเตอร์ปิดแผล", "วัสดุทำแผล", "กล่อง", 10, 0, "#F4E4E4"],
  ["P0009", "MED-009", "เทปกระดาษทางการแพทย์", "วัสดุทำแผล", "ม้วน", 15, 34, "#ECE8D9"],
  ["P0010", "MED-010", "สายให้น้ำเกลือ", "อุปกรณ์การแพทย์", "ชุด", 30, 88, "#E1EEF2"],
  ["P0011", "MED-011", "ถุงปัสสาวะ 2,000 มล.", "อุปกรณ์การแพทย์", "ถุง", 10, 22, "#E4EDF6"],
  ["P0012", "MED-012", "น้ำเกลือ NSS 1,000 มล.", "สารน้ำ", "ขวด", 40, 126, "#DDEDF4"],
  ["P0013", "MED-013", "หมวกคลุมผมตัวหนอน", "อุปกรณ์ป้องกัน", "ชิ้น", 30, 94, "#E7ECF6"],
  ["P0014", "MED-014", "ชุด PPE Level 3", "อุปกรณ์ป้องกัน", "ชุด", 10, 13, "#E2F0EC"],
  ["P0015", "MED-015", "ถุงขยะติดเชื้อ 30 × 40", "สุขาภิบาล", "ใบ", 50, 210, "#F3E5DE"],
  ["P0016", "MED-016", "ปรอทวัดไข้ดิจิทัล", "เครื่องมือ", "เครื่อง", 5, 12, "#DFE9F1"],
  ["P0017", "MED-017", "แผ่นตรวจน้ำตาลปลายนิ้ว", "ห้องปฏิบัติการ", "กล่อง", 10, 7, "#EEE4F0"],
  ["P0018", "MED-018", "ชุดตรวจเชื้อแบบรวดเร็ว", "ห้องปฏิบัติการ", "กล่อง", 8, 25, "#F1E9DE", true],
  ["P0019", "MED-019", "เจลหล่อลื่นทางการแพทย์", "เวชภัณฑ์", "หลอด", 12, 30, "#E0EEF0"],
  ["P0020", "MED-020", "กระดาษเช็ดมือ", "สุขาภิบาล", "ม้วน", 20, 64, "#EDE9E2"],
];

export const mockProducts: Product[] = rawProducts.map(
  ([productId, sku, productName, category, baseUnit, minStock, quantity, imageTone, trackLot = false]) => ({
    productId, sku, productName, category, baseUnit, minStock, quantity, imageTone, trackLot, active: true,
  }),
);

export const mockBarcodes: Barcode[] = mockProducts.flatMap((product, index) => [
  {
    barcode: index === 0 ? "0880123456789" : `88500000${String(index + 1).padStart(5, "0")}`,
    productId: product.productId,
    barcodeType: "MANUFACTURER" as const,
    quantityPerScan: 1,
    active: true,
  },
  {
    barcode: `HSP-${product.sku}`,
    productId: product.productId,
    barcodeType: "INTERNAL" as const,
    quantityPerScan: product.baseUnit === "ชิ้น" ? 10 : 1,
    active: true,
  },
]);

export const mockTransactions: InventoryTransaction[] = [
  { transactionId: "TX-241118-001", timestamp: "2026-11-18T07:18:00+07:00", type: "OUT", productId: "P0001", productName: "หน้ากากอนามัยทางการแพทย์", quantity: 2, balanceAfter: 148, userName: "ศรัณย์ พยาบาล", department: "อายุรกรรม", status: "COMMITTED" },
  { transactionId: "TX-241118-002", timestamp: "2026-11-18T08:42:00+07:00", type: "IN", productId: "P0012", productName: "น้ำเกลือ NSS 1,000 มล.", quantity: 40, balanceAfter: 126, userName: "วรรณา คลังเวชภัณฑ์", department: "คลังกลาง", reference: "PO-6811042", status: "COMMITTED" },
  { transactionId: "TX-241118-003", timestamp: "2026-11-18T09:05:00+07:00", type: "OUT", productId: "P0005", productName: "กระบอกฉีดยา 5 มล.", quantity: 20, balanceAfter: 320, userName: "กมล แพทย์", department: "ฉุกเฉิน", status: "COMMITTED" },
  { transactionId: "TX-241118-004", timestamp: "2026-11-18T10:22:00+07:00", type: "ADJUST", productId: "P0004", productName: "สำลีแผ่นปราศจากเชื้อ", quantity: 3, balanceAfter: 11, userName: "วรรณา คลังเวชภัณฑ์", department: "คลังกลาง", status: "COMMITTED" },
  { transactionId: "TX-241118-005", timestamp: "2026-11-18T11:36:00+07:00", type: "OUT", productId: "P0010", productName: "สายให้น้ำเกลือ", quantity: 4, balanceAfter: 88, userName: "ศรัณย์ พยาบาล", department: "อายุรกรรม", status: "COMMITTED" },
];
