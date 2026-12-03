export type StockStatus = "normal" | "low" | "out";
export type TransactionType = "IN" | "OUT" | "ADJUST";
export type TransactionStatus = "COMMITTED" | "PENDING" | "NEEDS_REVIEW";

export interface Product {
  productId: string;
  sku: string;
  productName: string;
  category: string;
  baseUnit: string;
  minStock: number;
  trackLot: boolean;
  active: boolean;
  quantity: number;
  imageTone: string;
}

export interface Barcode {
  barcode: string;
  productId: string;
  barcodeType: "MANUFACTURER" | "INTERNAL";
  quantityPerScan: number;
  active: boolean;
}

export interface InventoryTransaction {
  transactionId: string;
  timestamp: string;
  type: TransactionType;
  productId: string;
  productName: string;
  quantity: number;
  balanceAfter: number;
  userName: string;
  department: string;
  reference?: string;
  status: TransactionStatus;
}

export interface CheckoutItem {
  productId: string;
  quantity: number;
}

export interface CheckoutResult {
  success: true;
  transactionId: string;
  items: Array<{ productId: string; quantity: number; balanceAfter: number }>;
}

export interface InventoryError {
  success: false;
  code:
    | "BARCODE_NOT_FOUND"
    | "INVALID_QUANTITY"
    | "INSUFFICIENT_STOCK"
    | "REQUEST_CONFLICT"
    | "LOT_WORKFLOW_REQUIRED";
  message: string;
}
