"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Boxes, Camera, ClipboardCheck, History, LayoutDashboard, PackageCheck, PackageMinus, PackagePlus, ScanLine, Users, type LucideIcon } from "lucide-react";
import { BarcodeCamera } from "./BarcodeCamera";
import { PhotoCamera } from "./PhotoCamera";
import { PhotoCropper } from "./PhotoCropper";
import { PageHeader } from "./PageHeader";
import { saveProfile } from "./layout/LineProfile";
import { Dashboard, DashboardSkeleton, type DailyMovement, type RecentMovement } from "./Dashboard";
import { stockState, type StockState, type StockFilter } from "@/lib/stock-status";
import { loginUrl } from "@/lib/login-guard";
import { barcodePlan, labelTitle } from "@/lib/barcode-label";
import { isEan13 } from "@/lib/ean13";
import { cleanScannedCode, MAX_BARCODE_LENGTH } from "@/lib/scanned-code";
import { saveFile } from "@/lib/save-file";
import { isOldPhoto } from "@/lib/photo-format";
import { StockTable } from "./StockTable";
import { PhotoViewer } from "./PhotoViewer";
import { SuccessCheck, successMessage } from "./SuccessCheck";
import { BusyOverlay } from "./BusyOverlay";
import { MovementCart, WithdrawCart, type MovementKind } from "./WithdrawCart";
import { ProductSummary } from "./ProductSummary";
import { ProductEditDialog } from "./ProductEditDialog";
import { ChoiceField } from "./ChoiceField";
import { ProductThumb } from "./ProductThumb";
import { ScanSearch, searchProducts } from "./ScanSearch";
import { WithdrawalReview, type Withdrawal } from "./WithdrawalReview";
import { EvidenceCapture } from "./EvidenceCapture";
import { ExpiryBadge } from "./ExpiryBadge";
import { PickHint } from "./PickHint";
import { needsExpiryAlert } from "@/lib/expiry";
import { lotsFromRows, type Lot } from "@/lib/lots";
import { bangkokDay } from "@/lib/thai-date";
import { choiceOptions, DEFAULT_CATEGORIES, DEFAULT_UNITS } from "@/lib/choice-options";
import { BarcodeSection, MissingBarcodes } from "./BarcodeSection";
import { TransactionHistory } from "./TransactionHistory";
import { UnknownBarcode } from "./UnknownBarcode";
import { barcodeFromQuery } from "@/lib/add-product-link";
import { initialStock } from "@/lib/initial-stock";
import { monthKey, monthLabel, monthTotals, thaiDateTime, type HistoryRow } from "@/lib/movement-history";
import { buildXlsx } from "@/lib/xlsx";
import { withRequestIds, type CartItem } from "@/lib/withdraw-cart";

type Product = {
  productId: string; sku: string; productName: string; category: string;
  baseUnit: string; quantity: number; minStock: number; photoUrl?: string; barcode?: string; barcodes?: string[]; expiryDate?: string; lots?: Lot[];
};
type User = { lineUserId: string; displayName: string; role: "ADMIN" | "STAFF"; active: boolean };
type Movement = HistoryRow;
type Mode = "overview" | "stock" | "products" | "receive" | "withdraw" | "users" | "scan" | "transactions" | "withdrawals";
type ScanTarget =
  | { kind: "lookup" }
  | { kind: "selectProduct" }
  | { kind: "newProductBarcode" }
  | { kind: "registerProductBarcode"; productId: string }
  | { kind: "stockSearch"; resolve(code: string | undefined): void };
type PhotoTarget =
  | { kind: "draft" }
  | { kind: "product"; product: Product }
  /** Photo of the expiry date on the box, as evidence for a withdrawal (cart line or scan page). */
  | { kind: "evidence"; productId: string }
  | { kind: "scanEvidence" };

function playScanTone(audio: AudioContext | null) {
  playTone(audio, 1800, 0);
}

/** Two rising notes for a completed action. */
function playSuccessTone(audio: AudioContext | null) {
  playTone(audio, 880, 0);
  playTone(audio, 1320, 0.12);
}

function playTone(audio: AudioContext | null, frequency: number, delay: number) {
  if (!audio || audio.state !== "running") return;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  const start = audio.currentTime + delay;

  tone.frequency.setValueAtTime(frequency, start);
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(0.12, start + 0.008);
  volume.gain.exponentialRampToValueAtTime(0.001, start + 0.105);
  tone.connect(volume);
  volume.connect(audio.destination);
  tone.onended = () => {
    tone.disconnect();
    volume.disconnect();
  };
  tone.start(start);
  tone.stop(start + 0.11);
}
const titles = {
  overview: "ภาพรวมคลังเวชภัณฑ์", stock: "ยอดคงเหลือในคลัง", products: "เพิ่มสินค้า", receive: "รับสินค้าเข้าคลัง",
  withdraw: "เบิกของออกจากคลัง", users: "จัดการผู้ใช้", scan: "ค้นหาด้วยบาร์โค้ด",
  transactions: "ประวัติรับเข้า / เบิกออก", withdrawals: "ตรวจหลักฐานการเบิก",
};
// Same icons as the sidebar, so a page header matches its menu item.
const icons: Record<Mode, LucideIcon> = {
  overview: LayoutDashboard, stock: Boxes, products: PackagePlus, receive: PackageCheck,
  withdraw: PackageMinus, users: Users, scan: ScanLine, transactions: History, withdrawals: ClipboardCheck,
};
const messages: Record<string, string> = {
  UNAUTHORIZED: "กรุณาเข้าสู่ระบบด้วย LINE",
  FORBIDDEN: "บัญชี LINE นี้ไม่มีสิทธิ์เข้าถึง",
  PENDING_APPROVAL: "บัญชี LINE นี้ส่งคำขอเข้าใช้งานแล้ว กรุณารอผู้ดูแลระบบอนุมัติ",
  NOT_CONFIGURED: "ยังไม่ได้ตั้งค่าการเชื่อมต่อระบบคลัง",
  DUPLICATE_SKU: "SKU นี้มีอยู่ในระบบแล้ว",
  PRODUCT_HAS_STOCK: "สินค้ายังมียอดคงเหลือ",
  INSUFFICIENT_STOCK: "จำนวนที่เบิกมากกว่ายอดคงเหลือในคลัง",
  PHOTO_NOT_FOUND: "สินค้านี้ยังไม่มีรูป",
  LAST_ADMIN_REQUIRED: "ต้องมีผู้ดูแลที่ใช้งานได้อย่างน้อยหนึ่งคน",
  BARCODE_NOT_FOUND: "ไม่พบสินค้าจากบาร์โค้ดนี้",
  BARCODE_ALREADY_ASSIGNED: "บาร์โค้ดหรือสินค้านี้มีการผูกแล้ว",
  EVIDENCE_REQUIRED: "กรุณาถ่ายรูปวันหมดอายุข้างกล่องก่อนเบิก",
  EVIDENCE_NEEDS_SQL: "ยังเก็บรูปหลักฐานการเบิกไม่ได้: รัน SQL ไฟล์ 20261221000000_expiry_and_withdraw_evidence.sql ใน Supabase ก่อน",
  EXPIRY_NEEDS_SQL: "ยังบันทึกวันหมดอายุไม่ได้: รัน SQL ไฟล์ 20261221000000_expiry_and_withdraw_evidence.sql ใน Supabase ก่อน",
  INVALID_LOTS: "จำนวนตามวันหมดอายุไม่ถูกต้อง: รวมกันต้องไม่เกินจำนวนที่รับเข้า",
  LOTS_EXCEED_STOCK: "จำนวนตามวันหมดอายุรวมกันเกินจำนวนที่มีในสต็อก",
  LOTS_NEEDS_SQL: "ยังแยกวันหมดอายุตามกล่องไม่ได้: รัน SQL ไฟล์ 20261221000001_stock_lots.sql ใน Supabase ก่อน",
  INVALID_DATE: "วันที่ไม่ถูกต้อง",
  WEBP_NEEDS_SQL: "พื้นที่เก็บรูปยังไม่รับไฟล์ WebP: รัน SQL ไฟล์ 20261212000002_webp_photos.sql ใน Supabase ก่อน",
  ONE_BARCODE_ONLY: "ฐานข้อมูลยังรับได้สินค้าละ 1 บาร์โค้ด: รัน SQL ไฟล์ 20261212000001_multiple_barcodes.sql ใน Supabase ก่อน",
  USER_ALREADY_EXISTS: "บัญชีนี้มีอยู่ในระบบแล้ว",
};

async function callWarehouse<T>(action: string, fields: Record<string, unknown> = {}): Promise<T> {
  // The session cookie from /login goes with the request; no LIFF on this page.
  const response = await fetch("/api/warehouse", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, action }),
  });
  if (response.status === 401) {
    window.location.href = loginUrl(window.location.pathname, window.location.search);
    return new Promise<T>(() => {});
  }
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.code);
  return result;
}

async function makeLabel(barcode: string, product: Product, title = product.productName) {
  const { default: bwip } = await import("bwip-js/browser");
  const bars = document.createElement("canvas");
  // 13-digit codes print as EAN-13 with the digits under the bars; anything else as Code 128.
  const ean = isEan13(barcode);
  bwip.toCanvas(bars, ean
    ? { bcid: "ean13", text: barcode, scale: 3, height: 18, padding: 12, includetext: true, textsize: 12 }
    : { bcid: "code128", text: barcode, scale: 3, height: 18, padding: 12 });
  const label = document.createElement("canvas");
  label.width = Math.max(480, bars.width);
  label.height = bars.height + 92;
  const ctx = label.getContext("2d");
  if (!ctx) throw new Error("IMAGE_ERROR");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, label.width, label.height);
  ctx.fillStyle = "#000";
  ctx.textAlign = "center";
  ctx.font = "24px sans-serif";
  ctx.fillText(title, label.width / 2, 30, label.width - 32);
  ctx.drawImage(bars, (label.width - bars.width) / 2, 38);
  ctx.font = "16px sans-serif";
  ctx.fillText(ean ? product.sku : `${product.sku} · ${barcode}`, label.width / 2, label.height - 19, label.width - 32);
  return label.toDataURL("image/png");
}

/** Lays label images out two per row on one white sheet. */
async function makeSheet(urls: string[]) {
  const images = await Promise.all(urls.map((url) => new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("IMAGE_ERROR"));
    image.src = url;
  })));
  const gap = 24;
  const cellW = Math.max(...images.map((i) => i.width));
  const cellH = Math.max(...images.map((i) => i.height));
  const columns = Math.min(2, images.length);
  const rows = Math.ceil(images.length / columns);
  const sheet = document.createElement("canvas");
  sheet.width = columns * cellW + (columns + 1) * gap;
  sheet.height = rows * cellH + (rows + 1) * gap;
  const ctx = sheet.getContext("2d");
  if (!ctx) throw new Error("IMAGE_ERROR");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  ctx.strokeStyle = "#d0d5dd";
  ctx.setLineDash([6, 6]);
  images.forEach((image, index) => {
    const x = gap + (index % columns) * (cellW + gap);
    const y = gap + Math.floor(index / columns) * (cellH + gap);
    ctx.drawImage(image, x + (cellW - image.width) / 2, y + (cellH - image.height) / 2);
    ctx.strokeRect(x - gap / 2, y - gap / 2, cellW + gap, cellH + gap);
  });
  return sheet.toDataURL("image/png");
}

async function resizePhoto(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12_000_000) {
    throw new Error("IMAGE_ERROR");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1080 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("IMAGE_ERROR");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    // Stay under the server's size cap: drop quality before giving up resolution.
    for (const quality of [0.85, 0.75, 0.6]) {
      const data = canvas.toDataURL("image/jpeg", quality).split(",")[1];
      if (data.length <= 680000) return data;
    }
    return canvas.toDataURL("image/jpeg", 0.45).split(",")[1];
  } finally {
    bitmap.close();
  }
}

export function Warehouse({ mode, initialStatus }: { mode: Mode; initialStatus?: StockFilter }) {
  const [productsLoaded, setProductsLoaded] = useState(false);
  const scanAudio = useRef<AudioContext | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const categoryOptions = choiceOptions(products.map((p) => p.category), DEFAULT_CATEGORIES);
  const unitOptions = choiceOptions(products.map((p) => p.baseUnit), DEFAULT_UNITS);
  const [users, setUsers] = useState<User[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [overview, setOverview] = useState<{ daily: DailyMovement[]; monthIn: number; monthOut: number; prevMonthIn: number; prevMonthOut: number; recent: RecentMovement[] }>();
  const [actor, setActor] = useState<User>();
  const [selected, setSelected] = useState<Product>();
  const [editing, setEditing] = useState<User>();
  const [editingProduct, setEditingProduct] = useState<Product>();
  const [selectedProductId, setSelectedProductId] = useState("");
  const [newBarcode, setNewBarcode] = useState("");
  // Only for products with no barcode on the box; off unless ticked, so a real barcode is never replaced.
  const [generateNew, setGenerateNew] = useState(false);
  const [scanInput, setScanInput] = useState("");
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  // Photo of the expiry date on the box, for the scan page's withdrawal.
  const [scanEvidence, setScanEvidence] = useState("");
  const [scanQty, setScanQty] = useState("1");
  // Bumped to start the scan page's camera afresh for the next item.
  const [cameraRound, setCameraRound] = useState(0);
  const [unknownBarcode, setUnknownBarcode] = useState("");
  const [registerBarcodes, setRegisterBarcodes] = useState<Record<string, string>>({});
  const [scanTarget, setScanTarget] = useState<ScanTarget>();
  const [draftPhoto, setDraftPhoto] = useState("");
  const [photoTarget, setPhotoTarget] = useState<PhotoTarget>();
  // A taken or chosen photo waiting to be cropped square, and where it goes afterwards.
  const [cropping, setCropping] = useState<{ src: string; target: PhotoTarget }>();
  const [preview, setPreview] = useState<{ url: string; name: string; download?: string }>();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [receiveCart, setReceiveCart] = useState<CartItem[]>([]);
  const [success, setSuccess] = useState<{ message: string; detail?: string; key: number }>();
  const closeSuccess = useCallback(() => setSuccess(undefined), []);
  const celebrate = (action: string, detail?: string) => {
    const message = successMessage(action);
    if (!message) return;
    setSuccess((prev) => ({ message, detail, key: (prev?.key ?? 0) + 1 }));
    playSuccessTone(scanAudio.current);
  };
  const closePreview = useCallback(() => setPreview(undefined), []);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ key: string; id: string; receiveId: string }>();
  useEffect(() => () => {
    const audio = scanAudio.current;
    scanAudio.current = null;
    if (audio) void audio.close().catch(() => {});
  }, []);

  function prepareScanAudio() {
    try {
      scanAudio.current ??= new AudioContext();
      // Unlock audio while the scanner's Enter or the button click is still active.
      if (scanAudio.current.state !== "running") void scanAudio.current.resume().catch(() => {});
    } catch {
      // Browsers without Web Audio can still look up the item.
    }
  }
  const reload = useCallback(async () => {
    // One request per page: every reply also carries the signed-in user (actor).
    const action = mode === "users" ? "listUsers" : mode === "transactions" ? "listTransactions" : mode === "withdrawals" ? "listWithdrawals"
      : mode === "overview" ? "getDashboard"
      : mode === "stock" || mode === "withdraw" || mode === "products" || mode === "receive" || mode === "scan" ? "listProducts"
      : "getCurrentUser";
    let result: { actor: User; items?: unknown[]; daily?: DailyMovement[]; monthIn?: number; monthOut?: number; prevMonthIn?: number; prevMonthOut?: number; recent?: RecentMovement[] };
    try {
      result = await callWarehouse(action);
    } catch (cause) {
      // Staff opening an admin page: load just the user so the page can say why.
      if (action === "getCurrentUser" || !(cause instanceof Error) || cause.message !== "FORBIDDEN") throw cause;
      result = await callWarehouse("getCurrentUser");
    }
    const user = result.actor;
    setActor(user);
    saveProfile({ displayName: user.displayName, role: user.role });
    if (result.items && (action === "listProducts" || action === "getDashboard")) {
      setProductsLoaded(true);
      const low = (result.items as Product[]).filter((p) => stockState(p) === "low").length;
      // Expired or expiring within 3 months, counting only products that still have stock.
      const today = bangkokDay(new Date());
      const expiring = (result.items as Product[]).filter((p) => needsExpiryAlert(p, today)).length;
      window.dispatchEvent(new CustomEvent("warehouse-alerts", { detail: { low, expiring } }));
    }
    if (action === "listUsers") setUsers(result.items as User[]);
    else if (action === "listTransactions") setMovements(result.items as Movement[]);
    else if (action === "listWithdrawals") setWithdrawals(result.items as Withdrawal[]);
    else if (action === "listProducts") setProducts(result.items as Product[]);
    else if (action === "getDashboard") { setProducts(result.items as Product[]); setOverview({ daily: result.daily ?? [], monthIn: result.monthIn ?? 0, monthOut: result.monthOut ?? 0, prevMonthIn: result.prevMonthIn ?? 0, prevMonthOut: result.prevMonthOut ?? 0, recent: result.recent ?? [] }); }
  }, [mode]);

  const report = (cause: unknown) => {
    const code = cause instanceof Error ? cause.message : "";
    setError(messages[code] ?? (code === "IMAGE_ERROR" ? "เปิดไฟล์รูปไม่ได้ กรุณาตรวจชนิดและขนาดไฟล์" : "ดำเนินการไม่สำเร็จ กรุณาลองอีกครั้ง"));
  };

  useEffect(() => {
    function load() {
      setError("");
      void reload().catch(report);
    }
    queueMicrotask(load);
  }, [reload]);

  useEffect(() => {
    // Arriving from the scan page's "เพิ่มสินค้านี้": fill in the scanned barcode.
    if (mode !== "products") return;
    const scanned = barcodeFromQuery(window.location.search);
    if (!scanned) return;
    queueMicrotask(() => {
      setNewBarcode(scanned);
      setNotice(`ใส่บาร์โค้ด ${scanned} ให้แล้ว กรอกชื่อและข้อมูลสินค้า แล้วกดบันทึก`);
      window.history.replaceState(null, "", window.location.pathname);
      document.querySelector<HTMLInputElement>('input[name="productName"]')?.focus();
    });
  }, [mode]);

  /** Refreshes the lists without holding the loading overlay open. */
  function refresh() {
    void reload().catch(report);
  }

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try { await operation(); } catch (cause) { report(cause); } finally { setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>, action: string) {
    event.preventDefault();
    prepareScanAudio();
    const form = event.currentTarget;
    const fields: Record<string, unknown> = Object.fromEntries(new FormData(form));
    for (const key of ["minStock", "quantity"]) if (key in fields) fields[key] = Number(fields[key]);
    if (action === "withdrawStock") fields.evidenceJpeg = scanEvidence;
    const plan = barcodePlan(newBarcode, fields.generateBarcode === "on");
    const labelName = String(fields.labelName ?? "");
    const receiveNow = initialStock(fields.initialQuantity);
    const initialExpiry = String(fields.initialExpiry ?? "");
    delete fields.initialExpiry;
    delete fields.generateBarcode;
    delete fields.labelName;
    delete fields.initialQuantity;
    // A retry after a failure reuses the ids, so nothing is created or received twice.
    const key = JSON.stringify([action, fields, receiveNow, initialExpiry]);
    const ids = pending?.key === key ? pending : { key, id: crypto.randomUUID(), receiveId: crypto.randomUUID() };
    void run(async () => {
      if (action === "createProduct" || action === "receiveStock" || action === "withdrawStock") {
        setPending(ids);
        fields.requestId = ids.id;
      }
      const result = await callWarehouse<{ item?: Product; transaction?: { balanceAfter?: number } }>(action, fields);
      if (action === "createProduct" && draftPhoto && result.item?.productId) {
        await callWarehouse("setProductPhoto", { productId: result.item.productId, jpeg: draftPhoto });
        setDraftPhoto("");
      }
      const created = action === "createProduct" ? result.item : undefined;
      if (created && plan.kind === "register") {
        await callWarehouse("registerBarcode", { productId: created.productId, barcode: plan.barcode });
      } else if (created && plan.kind === "generate") {
        await saveLabel(created, labelName);
      }
      if (created && receiveNow) {
        await callWarehouse("receiveStock", {
          productId: created.productId, quantity: receiveNow, reference: "รับเข้าตอนเพิ่มสินค้า",
          requestId: ids.receiveId, lots: initialExpiry ? [{ expiryDate: initialExpiry, quantity: receiveNow }] : [],
        });
      }
      if (created) { setNewBarcode(""); setGenerateNew(false); }
      setPending(undefined);
      form.reset();
      setEditing(undefined);
      setEditingProduct(undefined);
      setSelectedProductId("");
      // Scan page: once the item is withdrawn, go back to an empty scan form for the next one.
      if (action === "withdrawStock" && mode === "scan") {
        setSelected(undefined);
        setScanInput("");
        setScanEvidence("");
        setScanQty("1");
      }
      setNotice("บันทึกเรียบร้อย");
      const moved = products.find((p) => p.productId === fields.productId);
      celebrate(action, created && receiveNow ? `${created.productName} รับเข้า ${receiveNow} ${created.baseUnit}`
        : result.item?.productName ?? (moved ? `${moved.productName} × ${fields.quantity} ${moved.baseUnit}` : undefined));
      refresh();
    });
  }

  function handlePhotoCaptured(jpeg: string) {
    const target = photoTarget;
    setPhotoTarget(undefined);
    if (target && !keepEvidence(target, jpeg)) setCropping({ src: `data:image/jpeg;base64,${jpeg}`, target });
  }

  /** Evidence photos are kept as taken (no crop). Returns false for product photos. */
  function keepEvidence(target: PhotoTarget, jpeg: string) {
    if (target.kind === "evidence") {
      setCart((lines) => lines.map((line) => line.productId === target.productId ? { ...line, evidence: jpeg } : line));
      return true;
    }
    if (target.kind === "scanEvidence") { setScanEvidence(jpeg); return true; }
    return false;
  }

  /** An evidence photo chosen from the device instead of taken now. */
  async function evidenceFromFile(file: File, target: PhotoTarget) {
    keepEvidence(target, await resizePhoto(file));
  }

  /** A chosen file goes through the same square crop as a camera photo. */
  async function cropFile(file: File, target: PhotoTarget) {
    setCropping({ src: `data:image/jpeg;base64,${await resizePhoto(file)}`, target });
  }

  function applyPhoto(target: PhotoTarget, jpeg: string) {
    setCropping(undefined);
    if (target.kind === "draft") {
      setDraftPhoto(jpeg);
      setNotice("ถ่ายรูปสินค้าแล้ว (จะบันทึกเมื่อกดสร้างสินค้า)");
    } else if (target.kind === "product") {
      void run(async () => {
        const { photoUrl } = await callWarehouse<{ photoUrl?: string }>("setProductPhoto", { productId: target.product.productId, jpeg });
        // Show the photo just saved (the product's old link points at the replaced file), then reload the list.
        const updated = { ...target.product, photoUrl };
        setSelected((current) => current?.productId === updated.productId ? { ...current, photoUrl } : current);
        setNotice("บันทึกรูปแล้ว");
        if (!editingProduct) await showPhoto(updated); // the edit popup shows the new photo itself
        refresh();
      });
    }
  }

  async function lookupBarcodeByCode(barcode: string) {
    await run(async () => {
      setPreview(undefined);
      setSelected(undefined);
      setUnknownBarcode("");
      try {
        setSelected((await callWarehouse<{ item: Product }>("lookupBarcode", { barcode })).item);
      } catch (cause) {
        if (cause instanceof Error && cause.message === "BARCODE_NOT_FOUND") setUnknownBarcode(barcode);
        else throw cause;
      }
    });
  }

  function handleCameraDetected(code: string) {
    const target = scanTarget;
    setScanTarget(undefined);
    if (!target) return;
    playScanTone(scanAudio.current);
    if (target.kind === "stockSearch") {
      target.resolve(code);
    } else if (target.kind === "lookup") {
      setScanInput(code);
      void lookupBarcodeByCode(code);
    } else if (target.kind === "selectProduct") {
      void run(async () => {
        setUnknownBarcode("");
        try {
          const { item } = await callWarehouse<{ item: Product }>("lookupBarcode", { barcode: code });
          setSelectedProductId(item.productId);
        } catch (cause) {
          if (mode === "receive" && cause instanceof Error && cause.message === "BARCODE_NOT_FOUND") setUnknownBarcode(code);
          else throw cause;
        }
      });
    } else if (target.kind === "newProductBarcode") {
      setNewBarcode(code);
      setNotice(`สแกนบาร์โค้ดแล้ว: ${code}`);
    } else if (target.kind === "registerProductBarcode") {
      setRegisterBarcodes((prev) => ({ ...prev, [target.productId]: code }));
      setNotice(`สแกนบาร์โค้ดแล้ว: ${code} — กด "ผูกรหัส" เพื่อบันทึก`);
    }
  }

  /** Gives the product a barcode if it has none, draws its label and stores the PNG. */
  async function createLabel(product: Product, customName: string, renew = false) {
    const { barcode } = await callWarehouse<{ barcode: string }>("allocateBarcode", { productId: product.productId, renew });
    const title = labelTitle(customName, product.productName);
    const url = await makeLabel(barcode, product, title);
    await callWarehouse("attachBarcodePng", { productId: product.productId, barcode, pngBase64: url.split(",")[1] });
    return { barcode, title, url };
  }

  async function saveLabel(product: Product, customName: string, renew = false) {
    const { barcode, url } = await createLabel(product, customName, renew);
    // Straight to the device: a preview would open behind the stock page's edit popup.
    const saved = await saveFile(url, `${barcode}.png`);
    setNotice(saved === "cancelled" ? `ยกเลิกการบันทึกป้าย ${barcode}` : `บันทึกป้ายบาร์โค้ด ${barcode} ลงเครื่องแล้ว`);
  }

  /** Barcodes for every product that lacks one, with all labels on one printable sheet. */
  function generateAll(items: Product[]) {
    if (!window.confirm(`สร้างบาร์โค้ดให้สินค้า ${items.length} รายการ?`)) return;
    void run(async () => {
      const labels: string[] = [];
      try {
        for (const item of items) labels.push((await createLabel(item, "")).url);
      } finally {
        if (labels.length) {
          await saveFile(await makeSheet(labels), "barcode-labels.png");
          refresh();
        }
      }
      setNotice(`สร้างบาร์โค้ดแล้ว ${labels.length} รายการ บันทึกแผ่นป้ายลงเครื่องแล้ว`);
    });
  }

  /** Converts every stored JPEG product photo to WebP, a batch per request until none are left. */
  function convertOldPhotos() {
    void run(async () => {
      let converted = 0;
      let failed = 0;
      let saved = 0;
      for (let round = 0; round < 50; round++) {
        const batch = await callWarehouse<{ converted: number; failed: number; savedBytes: number; remaining: number }>("convertPhotosToWebp", {});
        converted += batch.converted;
        failed += batch.failed;
        saved += batch.savedBytes;
        if (!batch.remaining || batch.converted === 0) break;
      }
      setNotice(`แปลงรูปเป็น WebP แล้ว ${converted} รูป ประหยัดพื้นที่ ${(saved / 1024).toFixed(0)} KB${failed ? ` (แปลงไม่ได้ ${failed} รูป)` : ""}`);
      await reload();
    });
  }

  /** Saves each line in turn; lines already done leave the list, so a retry only sends the rest. */
  function confirmMovement(kind: MovementKind, reference: string) {
    const [lines, setLines] = kind === "withdraw" ? [cart, setCart] : [receiveCart, setReceiveCart];
    const action = kind === "withdraw" ? "withdrawStock" : "receiveStock";
    const verb = kind === "withdraw" ? "เบิก" : "รับเข้า";
    prepareScanAudio();
    void run(async () => {
      let queue = withRequestIds(lines, () => crypto.randomUUID());
      setLines(queue);
      const done: CartItem[] = [];
      try {
        for (const item of queue) {
          await callWarehouse(action, {
            productId: item.productId, quantity: item.quantity, reference, requestId: item.requestId,
            ...(kind === "withdraw" ? { evidenceJpeg: item.evidence } : { lots: lotsFromRows(item.lots ?? []) }),
          });
          done.push(item);
          queue = queue.filter((line) => line !== item);
          setLines(queue);
        }
      } catch (cause) {
        if (done.length) setNotice(`${verb}สำเร็จแล้ว ${done.length} รายการ รายการที่เหลือยังอยู่ในรายการ กรุณาตรวจแล้วกดตกลงอีกครั้ง`);
        throw cause;
      } finally {
        if (done.length) refresh();
      }
      setNotice(`${verb}เรียบร้อย ${done.length} รายการ`);
      celebrate(action, done.length === 1
        ? `${done[0].productName} × ${done[0].quantity} ${done[0].baseUnit}`
        : `${done.length} รายการ`);
    });
  }

  /** Downloads an .xlsx with one sheet per month (newest first). */
  function exportHistory(months: string[]) {
    const sheets = months.map((month) => {
      const rows = movements.filter((r) => monthKey(r.timestamp) === month);
      const totals = monthTotals(rows);
      return {
        name: monthLabel(month),
        columns: [
          { header: "วันที่ / เวลา", width: 18 }, { header: "ประเภท", width: 10 }, { header: "SKU", width: 12 },
          { header: "สินค้า", width: 32 }, { header: "จำนวน", width: 10 }, { header: "หน่วย", width: 10 },
          { header: "คงเหลือหลังทำรายการ", width: 20 }, { header: "อ้างอิง / ผู้เบิก", width: 26 }, { header: "ผู้ทำรายการ", width: 20 },
        ],
        rows: [
          ...rows.map((r) => [thaiDateTime(r.timestamp), r.type === "OUT" ? "เบิกออก" : "รับเข้า", r.sku, r.productName,
            r.quantity, r.unit, r.balanceAfter, r.reference, r.operator]),
          [],
          ["รวมรับเข้า", "", "", "", totals.in],
          ["รวมเบิกออก", "", "", "", totals.out],
          ["จำนวนรายการ", "", "", "", totals.count],
        ],
      };
    });
    const bytes = buildXlsx(sheets);
    const url = URL.createObjectURL(new Blob([bytes.slice().buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = months.length === 1 ? `ประวัติคลัง ${monthLabel(months[0])}.xlsx` : "ประวัติคลัง ทุกเดือน.xlsx";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** Photo controls of a product: view, retake, choose a file (`editable` hides the last two). */
  function photoControls(product: Product, editable: boolean) {
    return (
      <section className="product-card-section">
        <h4>รูปสินค้า</h4>
        <div className="toolbar">
          <button className="button ghost" type="button" disabled={busy} onClick={() => void run(() => showPhoto(product))}>ดูรูป</button>
          {editable && <>
            <button className="button ghost" type="button" disabled={busy} onClick={() => setPhotoTarget({ kind: "product", product })}>
              <Camera size={18} /> ถ่ายรูปใหม่
            </button>
            <label className="button ghost">เลือกรูปจากเครื่อง<input className="sr-only" aria-label={`รูป ${product.productName}`} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void run(() => cropFile(file, { kind: "product", product }));
            }} /></label>
          </>}
        </div>
      </section>
    );
  }

  /** The edit popup's photo: the current picture, retake or choose a file (saved at once). */
  function editPhoto(product: Product) {
    return (
      <section className="product-card-section edit-photo">
        <ProductThumb photoUrl={product.photoUrl} name={product.productName} size={96} />
        <div>
          <h4>รูปสินค้า</h4>
          <div className="toolbar">
            <button className="button ghost" type="button" disabled={busy} onClick={() => setPhotoTarget({ kind: "product", product })}>
              <Camera size={18} /> ถ่ายรูปใหม่
            </button>
            <label className="button ghost">เลือกรูปจากเครื่อง<input className="sr-only" aria-label={`รูป ${product.productName}`} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void run(() => cropFile(file, { kind: "product", product }));
            }} /></label>
          </div>
        </div>
      </section>
    );
  }

  /** Barcode of a product: bind the one on the box, generate one, download its label. */
  function barcodeControls(product: Product) {
    return (
      <BarcodeSection
        product={product}
        busy={busy}
        scanned={registerBarcodes[product.productId] ?? ""}
        onScannedChange={(value) => setRegisterBarcodes((prev) => ({ ...prev, [product.productId]: value }))}
        onScan={() => { prepareScanAudio(); setScanTarget({ kind: "registerProductBarcode", productId: product.productId }); }}
        onRegister={(barcode, add) => void run(async () => {
          await callWarehouse("registerBarcode", { productId: product.productId, barcode, add: add === true });
          setRegisterBarcodes((prev) => ({ ...prev, [product.productId]: "" }));
          setNotice(add ? `เพิ่มบาร์โค้ด ${barcode} แล้ว` : "ผูกบาร์โค้ดแล้ว");
          await reload();
        })}
        onRemove={(barcode) => void run(async () => {
          await callWarehouse("removeBarcode", { productId: product.productId, barcode });
          setNotice(`ลบบาร์โค้ด ${barcode} แล้ว`);
          await reload();
        })}
        onGenerate={(name) => void run(async () => { await saveLabel(product, name); refresh(); })}
        onDownload={(name) => void run(() => saveLabel(product, name))}
        onRenew={(name) => {
          if (window.confirm(`เปลี่ยนบาร์โค้ดของ ${product.productName} เป็นเลข 13 หลัก? ป้ายเก่าที่ปริ้นไว้จะสแกนไม่ได้`)) {
            void run(async () => { await saveLabel(product, name, true); refresh(); });
          }
        }}
      />
    );
  }

  async function showPhoto(product: Product) {
    if (product.photoUrl) return setPreview({ url: product.photoUrl, name: product.productName });
    const photo = await callWarehouse<{ mime: string; data: string }>("getProductPhoto", { productId: product.productId });
    setPreview({ url: `data:${photo.mime};base64,${photo.data}`, name: product.productName });
  }

  const adminMode = mode === "users" || mode === "transactions" || mode === "withdrawals";
  const allowed = !!actor && (!adminMode || actor.role === "ADMIN");
  return <>
    {mode !== "overview" && <PageHeader icon={icons[mode]} title={titles[mode]} description="คลังเวชภัณฑ์ MAIN" />}
    {error && <p className="inline-error" role="alert">{error}</p>}
    {!actor && (error === messages.FORBIDDEN || error === messages.PENDING_APPROVAL) && <div className="panel">
      <Link className="button primary" href="/login">ไปหน้าเข้าสู่ระบบ</Link>
    </div>}
    {!actor && !error && mode === "overview" && <DashboardSkeleton />}
    {!actor && !error && mode !== "overview" && <p className="loading-line" role="status"><span className="login-spinner" aria-hidden="true" /> กำลังโหลด…</p>}
    {notice && <p role="status">{notice}</p>}
    {actor && adminMode && !allowed && <p role="alert">หน้านี้สำหรับผู้ดูแลระบบ</p>}
    {allowed && mode === "overview" && !overview && !error && <DashboardSkeleton />}
    {allowed && mode === "overview" && overview && <Dashboard products={products} {...overview} isAdmin={actor.role === "ADMIN"} />}
    {allowed && mode !== "overview" && <div className="panel">
      {mode === "stock" && <StockTable key={initialStatus ?? "all"}
        products={productsLoaded ? products : undefined}
        initialStatus={initialStatus}
        canAddProduct
        onEdit={(product) => setEditingProduct(product as Product)}
        onDelete={(product) => {
          prepareScanAudio();
          if (window.confirm(`ลบสินค้า ${product.productName}?`)) void run(async () => {
            await callWarehouse("deleteProduct", { productId: product.productId });
            celebrate("deleteProduct", product.productName);
            refresh();
          });
        }}
        onShowPhoto={(product) => void run(() => showPhoto(product as Product))}
        onLookupBarcode={async (barcode) => (await callWarehouse<{ item: Product }>("lookupBarcode", { barcode })).item}
        onScanWithCamera={() => new Promise((resolve) => { prepareScanAudio(); setScanTarget({ kind: "stockSearch", resolve }); })}
      />}
      {mode === "products" && <form key={editingProduct?.productId ?? "new"} onSubmit={event => submit(event, editingProduct ? "updateProduct" : "createProduct")}>
        {editingProduct && <>
          <input type="hidden" name="productId" value={editingProduct.productId} />
          <input type="hidden" name="sku" value={editingProduct.sku} />
        </>}
        <div className="form-grid">
          <label>ชื่อสิ่งของ<input name="productName" required maxLength={200} defaultValue={editingProduct?.productName} /></label>
          <ChoiceField label="หมวดหมู่" name="category" maxLength={100} options={categoryOptions} defaultValue={editingProduct?.category} />
          <ChoiceField label="หน่วยนับ" name="baseUnit" maxLength={50} options={unitOptions} defaultValue={editingProduct?.baseUnit} />
          <label>ยอดขั้นต่ำ<input name="minStock" type="number" min="0" step="1" defaultValue={editingProduct?.minStock ?? 0} required /></label>
          {!editingProduct && <label>วันหมดอายุของที่รับเข้า (ถ้ามี)<input name="initialExpiry" type="date" /></label>}
          {!editingProduct && <label>จำนวนที่รับเข้า<input name="initialQuantity" type="number" min="0" step="1" inputMode="numeric" placeholder="เช่น 10 (เว้นว่างถ้ายังไม่มีของ)" /></label>}
        </div>
        {!editingProduct && <>
          <div className="form-grid">
            <label>บาร์โค้ด (ถ้ามี)<input value={newBarcode} onChange={e => setNewBarcode(e.target.value)} maxLength={MAX_BARCODE_LENGTH} placeholder="สแกนหรือพิมพ์เลขบาร์โค้ดบนกล่อง" /></label>
            {!newBarcode.trim() && generateNew && <label>ชื่อบนป้ายบาร์โค้ด<input name="labelName" maxLength={120} placeholder="เว้นว่างเพื่อใช้ชื่อสิ่งของ" /></label>}
          </div>
          {newBarcode.trim() && <p className="barcode-from-box"><ScanLine size={16} aria-hidden="true" /> ใช้บาร์โค้ดจากกล่องสินค้า: <code>{cleanScannedCode(newBarcode)}</code></p>}
          <div className="toolbar">
            <button type="button" className="button ghost" disabled={busy} onClick={() => { prepareScanAudio(); setScanTarget({ kind: "newProductBarcode" }); }}>
              <ScanLine size={18} /> สแกนบาร์โค้ดด้วยกล้อง
            </button>
            {!newBarcode.trim() && <label className="check-option">
              <input type="checkbox" name="generateBarcode" checked={generateNew} onChange={(e) => setGenerateNew(e.target.checked)} /> สินค้านี้ไม่มีบาร์โค้ดบนกล่อง: สร้างให้พร้อมป้าย PNG สำหรับพิมพ์
            </label>}
          </div>
          <div className="toolbar">
            <button type="button" className="button ghost" disabled={busy} onClick={() => setPhotoTarget({ kind: "draft" })}>
              <Camera size={18} /> ถ่ายรูปสินค้า
            </button>
            <label className="button ghost">เลือกรูปจากเครื่อง<input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void run(() => cropFile(file, { kind: "draft" }));
            }} /></label>
            {draftPhoto && <button type="button" className="button ghost" onClick={() => setDraftPhoto("")}>ลบรูป</button>}
          </div>
          {draftPhoto && <figure className="draft-photo"><Image unoptimized src={`data:image/jpeg;base64,${draftPhoto}`} alt="ตัวอย่างรูปสินค้า" width={140} height={140} /><figcaption>รูปสินค้า</figcaption></figure>}
        </>}
        <div className="toolbar form-submit">
          <button className="button primary" disabled={busy}>{editingProduct ? "บันทึกการแก้ไข" : "เพิ่มสินค้า"}</button>
          {editingProduct && <button type="button" className="button ghost" onClick={() => setEditingProduct(undefined)}>ยกเลิก</button>}
        </div>
      </form>}
      {mode === "receive" && <>
        {unknownBarcode && <UnknownBarcode barcode={unknownBarcode} />}
        {productsLoaded && !products.length ? (
          <div className="empty-note">
            ยังไม่มีสินค้าในระบบ <Link href="/admin/products">เพิ่มสินค้าใหม่</Link> (ใส่จำนวนที่รับเข้าได้ในหน้านั้น)
          </div>
        ) : (
          <MovementCart
            kind="receive"
            products={products}
            cart={receiveCart}
            onCartChange={setReceiveCart}
            selectedId={selectedProductId}
            onSelect={setSelectedProductId}
            onLookupBarcode={async (barcode) => (await callWarehouse<{ item: Product }>("lookupBarcode", { barcode })).item}
            onScan={() => { prepareScanAudio(); setScanTarget({ kind: "selectProduct" }); }}
            busy={busy}
            onConfirm={(reference) => confirmMovement("receive", reference)}
          />
        )}
        <p className="receive-new-hint">สินค้าใหม่ที่ยังไม่มีในระบบ? <Link href="/admin/products">ไปหน้าเพิ่มสินค้า</Link></p>
      </>}
      {mode === "withdraw" && <WithdrawCart
        products={products}
        cart={cart}
        onCartChange={setCart}
        selectedId={selectedProductId}
        onSelect={setSelectedProductId}
        onLookupBarcode={async (barcode) => (await callWarehouse<{ item: Product }>("lookupBarcode", { barcode })).item}
        onScan={() => { prepareScanAudio(); setScanTarget({ kind: "selectProduct" }); }}
        busy={busy}
        onEvidence={(productId) => setPhotoTarget({ kind: "evidence", productId })}
        onEvidenceFile={(productId, file) => void run(() => evidenceFromFile(file, { kind: "evidence", productId }))}
        onConfirm={(reference) => confirmMovement("withdraw", reference)}
      />}
      {mode === "withdrawals" && <WithdrawalReview rows={withdrawals} busy={busy} onAcknowledge={(ids) => void run(async () => {
        const { acknowledged } = await callWarehouse<{ acknowledged: number }>("acknowledgeWithdrawals", { transactionIds: ids });
        setNotice(`รับทราบแล้ว ${acknowledged} รายการ ✅`);
        await reload();
      })} />}
      {mode === "users" && <>
        <form key={editing?.lineUserId ?? "new"} onSubmit={event => submit(event, editing ? "updateUser" : "createUser")}>
          <div className="form-grid">
            <label>LINE User ID<input name="lineUserId" required pattern="U[0-9a-fA-F]{32}" readOnly={!!editing} defaultValue={editing?.lineUserId} /></label>
            <label>ชื่อ<input name="displayName" required maxLength={120} defaultValue={editing?.displayName} /></label>
            <label>บทบาท<select name="role" defaultValue={editing?.role ?? "STAFF"}><option>STAFF</option><option>ADMIN</option></select></label>
          </div>
          <button className="button primary" disabled={busy}>{editing ? "บันทึกผู้ใช้" : "เพิ่มผู้ใช้"}</button>
          {editing && <button type="button" className="button ghost" onClick={() => setEditing(undefined)}>ยกเลิก</button>}
        </form>
        {users.some(user => !user.active) && <>
          <h3>คำขอรออนุมัติใช้งาน</h3>
          {users.filter(user => !user.active).map(user => <div className="checkout-item" key={user.lineUserId}>
            <span>{user.role}</span>
            <div><strong>{user.displayName}</strong><small>{user.lineUserId} · รออนุมัติ</small></div>
            <div>
              <button className="button primary" disabled={busy} onClick={() => void run(async () => {
                await callWarehouse("updateUser", { lineUserId: user.lineUserId, displayName: user.displayName, role: user.role });
                setNotice(`อนุมัติผู้ใช้ ${user.displayName} แล้ว`);
                refresh();
              })}>อนุมัติใช้งาน</button>
              <button className="button ghost" onClick={() => setEditing(user)} disabled={busy}>แก้ไข</button>
            </div>
          </div>)}
        </>}
        {users.filter(user => user.active).map(user => <div className="checkout-item" key={user.lineUserId}>
          <span>{user.role}</span><div><strong>{user.displayName}</strong><small>{user.lineUserId} · ใช้งาน</small></div>
          <div><button className="button ghost" onClick={() => setEditing(user)} disabled={busy}>แก้ไข</button>
            <button className="button ghost" disabled={busy} onClick={() => {
              if (window.confirm(`ปิดใช้งานบัญชี ${user.displayName}?`)) void run(async () => {
                await callWarehouse("deleteUser", { lineUserId: user.lineUserId }); refresh();
              });
            }}>ปิดใช้งาน</button></div>
        </div>)}
      </>}
      {mode === "transactions" && <TransactionHistory rows={movements} onExport={exportHistory} />}

      {mode === "scan" && <ScanSearch products={products} value={scanInput} busy={busy} onChange={setScanInput}
        onSubmit={(text) => {
          prepareScanAudio();
          const [only] = searchProducts(products, text, 2).length === 1 ? searchProducts(products, text, 1) : [];
          if (only) { setUnknownBarcode(""); setSelected(only); setScanInput(""); }
          else void lookupBarcodeByCode(cleanScannedCode(text));
        }}
        onPick={(product) => { setUnknownBarcode(""); setSelected(product); setScanInput(""); }} />}
      {mode === "scan" && !selected && !unknownBarcode && !scanInput.trim() && <BarcodeCamera key={cameraRound} inline title="สแกนบาร์โค้ด"
        onDetected={(code) => { playScanTone(scanAudio.current); setScanInput(code); void lookupBarcodeByCode(code).then(() => setScanInput("")); }} />}
      {mode === "scan" && (selected || unknownBarcode) && <div className="toolbar scan-again">
        <button type="button" className="button primary" onClick={() => { setSelected(undefined); setUnknownBarcode(""); setScanInput(""); setScanEvidence(""); setScanQty("1"); setCameraRound((n) => n + 1); }}>
          <Camera size={18} /> สแกนชิ้นถัดไป
        </button>
      </div>}
      {mode === "scan" && unknownBarcode && <UnknownBarcode barcode={unknownBarcode} />}
      {mode === "products" && <MissingBarcodes products={products} busy={busy} onGenerateAll={generateAll} />}
      {mode === "products" && actor?.role === "ADMIN" && products.some((p) => isOldPhoto(p.photoUrl)) && <div className="barcode-banner">
        <span role="status"><Camera size={18} aria-hidden="true" /> รูปสินค้าแบบเดิม (JPEG) {products.filter((p) => isOldPhoto(p.photoUrl)).length} รูป แปลงเป็น WebP เพื่อให้โหลดไวและประหยัดพื้นที่</span>
        <button type="button" className="button primary" disabled={busy} onClick={convertOldPhotos}>แปลงเป็น WebP ทั้งหมด</button>
      </div>}
      {(mode === "products" || mode === "scan") &&
        (mode === "scan" ? selected ? [selected] : [] : products).map(product => <details key={product.productId} className={`warehouse-product${mode === "scan" ? " scan-result" : ""}`} open={mode === "scan"}>
          <ProductSummary product={product} onShowPhoto={() => void run(() => showPhoto(product))} />
          <div className="product-card-body">
          <section className="product-card-section">
            <h4>ข้อมูลสินค้า</h4>
            <dl className="product-card-facts">
              <div><dt>หมวดหมู่</dt><dd>{product.category}</dd></div>
              <div><dt>คงเหลือ</dt><dd>{product.quantity} {product.baseUnit}</dd></div>
              <div><dt>ขั้นต่ำ</dt><dd>{product.minStock} {product.baseUnit}</dd></div>
              <div><dt>รหัส</dt><dd>{product.sku}</dd></div>
              {product.expiryDate && <div><dt>วันหมดอายุ</dt><dd><ExpiryBadge expiryDate={product.expiryDate} /></dd></div>}
            </dl>
            {mode === "products" && <div className="toolbar">
              <button className="button ghost" type="button" disabled={busy} onClick={() => setEditingProduct(product)}>แก้ไขชื่อ / ข้อมูลสินค้า</button>
            </div>}
          </section>
          {mode === "scan" && product.quantity > 0 && <section className="product-card-section">
            <h4>เบิกของ</h4>
            <form className="form-grid" onSubmit={event => submit(event, "withdrawStock")}>
              <input type="hidden" name="productId" value={product.productId} />
              <label>จำนวนที่เบิก<input type="number" name="quantity" min="1" max={product.quantity} step="1" value={scanQty} onChange={(e) => setScanQty(e.target.value)} required /></label>
              <PickHint lots={product.lots} quantity={Number(scanQty) || 1} unit={product.baseUnit} />
              <label>ผู้เบิก / แผนก / ผู้ป่วย<input name="reference" maxLength={160} placeholder="ไม่บังคับ" /></label>
              <EvidenceCapture photo={scanEvidence} busy={busy} productName={product.productName}
                onTake={() => setPhotoTarget({ kind: "scanEvidence" })}
                onFile={(file) => void run(() => evidenceFromFile(file, { kind: "scanEvidence" }))} />
              <button className="button primary" disabled={busy || !scanEvidence}>เบิกของชิ้นนี้</button>
            </form>
          </section>}
          {photoControls(product, mode === "products")}
          {mode === "products" && <>
            {barcodeControls(product)}
            <footer className="product-card-danger">
              <span>{product.quantity !== 0 ? `ปิดใช้งานได้เมื่อคงเหลือเป็น 0 (ตอนนี้ ${product.quantity} ${product.baseUnit})` : "สินค้านี้ไม่มีคงเหลือ ปิดใช้งานได้"}</span>
              <button className="button danger" type="button" disabled={busy || product.quantity !== 0} onClick={() => {
                prepareScanAudio();
                if (window.confirm(`ปิดใช้งานสินค้า ${product.productName}?`)) void run(async () => {
                  await callWarehouse("deleteProduct", { productId: product.productId });
                  celebrate("deleteProduct", product.productName);
                  refresh();
                });
              }}>ปิดใช้งานสินค้า</button>
            </footer>
          </>}
          </div>
        </details>)}
      {mode === "products" && !products.length && <p className="empty-note">ยังไม่มีสินค้าในคลัง</p>}
      {preview && <PhotoViewer {...preview} onClose={closePreview} />}
    </div>}
    {scanTarget && <BarcodeCamera onDetected={handleCameraDetected} onClose={() => {
      if (scanTarget.kind === "stockSearch") scanTarget.resolve(undefined);
      setScanTarget(undefined);
    }} />}
    {mode === "stock" && editingProduct && <ProductEditDialog product={editingProduct} busy={busy} categoryOptions={categoryOptions} unitOptions={unitOptions}
      photo={editPhoto(products.find((p) => p.productId === editingProduct.productId) ?? editingProduct)}
      barcode={barcodeControls(products.find((p) => p.productId === editingProduct.productId) ?? editingProduct)}
      onSaveLots={(rows) => void run(async () => {
        await callWarehouse("setProductLots", { productId: editingProduct.productId, lots: lotsFromRows(rows) });
        setNotice(`บันทึกวันหมดอายุของ ${editingProduct.productName} แล้ว`);
        await reload();
      })}
      onClose={() => setEditingProduct(undefined)}
      onSave={(changes) => { prepareScanAudio(); void run(async () => {
        await callWarehouse("updateProduct", changes);
        setEditingProduct(undefined);
        celebrate("updateProduct", changes.productName);
        refresh();
      }); }} />}
    <BusyOverlay busy={busy} />
    {success && <SuccessCheck key={success.key} message={success.message} detail={success.detail} onDone={closeSuccess} />}
    {photoTarget && <PhotoCamera title={photoTarget.kind === "evidence" || photoTarget.kind === "scanEvidence" ? "ถ่ายรูปวันหมดอายุข้างกล่อง" : undefined}
      onCapture={handlePhotoCaptured} onClose={() => setPhotoTarget(undefined)} />}
    {cropping && <PhotoCropper key={cropping.src} src={cropping.src}
      onDone={(jpeg) => applyPhoto(cropping.target, jpeg)}
      onCancel={() => { const { target } = cropping; setCropping(undefined); setPhotoTarget(target); }} />}
  </>;
}
