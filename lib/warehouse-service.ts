import { randomInt, randomUUID } from "node:crypto";
import { isLegacyGeneratedBarcode, newInternalEan13 } from "./ean13";
import { cleanScannedCode, MAX_BARCODE_LENGTH } from "./scanned-code";
import { canPerform } from "./permissions";
import { createActorCache } from "./actor-cache";
import { monthRange } from "./calendar";
import { summarizeMovements } from "./movement-summary";
import { bangkokDay } from "./thai-date";
import { toWebp } from "./webp";
import { createClient, type PostgrestError, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-side warehouse operations on Supabase. This replaces the Apps Script
 * web app: same actions, same request fields and same response shapes, so the
 * client in components/Warehouse.tsx is unchanged. The caller must pass a LINE
 * user ID taken from a verified ID token.
 */

export class WarehouseError extends Error {
  constructor(public readonly code: string) {
    super(code);
  }
}

function fail(code: string): never {
  throw new WarehouseError(code);
}

const PHOTO_BUCKET = "product-photos";
const BARCODE_BUCKET = "barcode-labels";
const MAX_INT = 2_147_483_647;
// Codes the database functions raise on purpose; anything else is an internal error.
const DATABASE_CODES = new Set([
  "INVALID_QUANTITY", "REQUEST_CONFLICT", "PRODUCT_NOT_FOUND", "INSUFFICIENT_STOCK", "DUPLICATE_SKU",
  "USER_ALREADY_EXISTS", "USER_NOT_FOUND", "INVALID_ROLE", "LAST_ADMIN_REQUIRED",
]);

type Body = Record<string, unknown>;
type Result = Record<string, unknown>;

interface ProductRow {
  product_id: string;
  sku: string;
  product_name: string;
  category: string;
  base_unit: string;
  min_stock: number;
  active: boolean;
  balance: number;
}

interface UserRow {
  line_user_id: string;
  display_name: string;
  role: "ADMIN" | "STAFF";
  active: boolean;
}

interface BarcodeRow {
  barcode: string;
  product_id: string;
  file_path: string | null;
}

let cachedClient: SupabaseClient | undefined;

export function warehouseConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function warehouseDatabase(): SupabaseClient {
  cachedClient ??= createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedClient;
}

function check<T>(result: { data: T; error: PostgrestError | null }): T {
  if (result.error) {
    if (result.error.code === "P0001" && DATABASE_CODES.has(result.error.message)) fail(result.error.message);
    throw new Error(`Database request failed (${result.error.code})`);
  }
  return result.data;
}

function isUniqueViolation(error: PostgrestError | null) {
  return error?.code === "23505";
}

export function warehouseText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") fail("INVALID_INPUT");
  const text = value.trim();
  // The leading-character rule dates from the spreadsheet (formula injection);
  // it stays so exported data remains safe to open in a spreadsheet.
  if (!text || text.length > maxLength || /^[=+@\-]/.test(text)) fail("INVALID_INPUT");
  return text;
}

export function warehouseInteger(value: unknown, minimum: number): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum || value > MAX_INT) {
    fail("INVALID_QUANTITY");
  }
  return value;
}

export function warehouseLineId(value: unknown): string {
  if (typeof value !== "string" || !/^U[0-9a-f]{32}$/i.test(value)) fail("INVALID_LINE_USER_ID");
  return "U" + value.slice(1).toLowerCase();
}

export function safeDisplayName(value: unknown): string {
  if (typeof value !== "string") return "ผู้ใช้ LINE";
  const text = value.trim().replace(/^[=+@\-]+/, "").slice(0, 120).trim();
  return text || "ผู้ใช้ LINE";
}

function publicUser(row: UserRow) {
  return { lineUserId: row.line_user_id, displayName: row.display_name, role: row.role, active: row.active };
}

function publicProduct(row: ProductRow) {
  return {
    productId: row.product_id,
    sku: row.sku,
    productName: row.product_name,
    category: row.category,
    baseUnit: row.base_unit,
    minStock: row.min_stock,
    active: row.active,
    quantity: row.balance,
  };
}

const PRODUCT_COLUMNS = "product_id, sku, product_name, category, base_unit, min_stock, active, balance";

/** PostgREST caps a response (1000 rows by default), so long lists are read in pages. */
async function selectAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>,
): Promise<T[]> {
  const size = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const data = check(await page(from, from + size - 1)) ?? [];
    rows.push(...data);
    if (data.length < size) return rows;
  }
}

async function activeProduct(db: SupabaseClient, productId: unknown): Promise<ProductRow> {
  if (typeof productId !== "string" || !productId) fail("PRODUCT_NOT_FOUND");
  const row = check(await db.from("products").select(PRODUCT_COLUMNS)
    .eq("product_id", productId).eq("active", true).maybeSingle<ProductRow>());
  if (!row) fail("PRODUCT_NOT_FOUND");
  return row;
}

// Active users only, for 30 s: a role change or deactivation reaches other server instances within that time.
const actorCache = createActorCache<UserRow>(30_000);

export async function runWarehouseAction(
  db: SupabaseClient,
  body: Body,
  verifiedLineUserId: string,
): Promise<Result> {
  const actorId = warehouseLineId(verifiedLineUserId);
  const cached = body.action === "getCurrentUser" ? undefined : actorCache.get(actorId);
  const actor = cached ?? check(await db.from("warehouse_users").select("line_user_id, display_name, role, active")
    .eq("line_user_id", actorId).maybeSingle<UserRow>());
  if (actor?.active) actorCache.set(actorId, actor);
  if (!actor) {
    if (body.action === "getCurrentUser") {
      // First visit: register as an inactive STAFF account waiting for an admin.
      check(await db.from("warehouse_users").upsert({
        line_user_id: actorId,
        display_name: safeDisplayName(body.displayName),
        role: "STAFF",
        active: false,
      }, { onConflict: "line_user_id", ignoreDuplicates: true }));
      fail("PENDING_APPROVAL");
    }
    fail("FORBIDDEN");
  }
  if (!actor.active) fail("PENDING_APPROVAL");
  if (!canPerform(actor.role, String(body.action))) fail("FORBIDDEN");
  // Every reply carries the signed-in user, so a page needs one request, not two.
  return { ...(await performAction(db, body, actor)), actor: publicUser(actor) };
}

async function performAction(db: SupabaseClient, body: Body, actor: UserRow): Promise<Result> {
  switch (body.action) {
    case "getCurrentUser":
      return { user: publicUser(actor) };
    case "listUsers": {
      const rows = await selectAll<UserRow>((from, to) => db.from("warehouse_users")
        .select("line_user_id, display_name, role, active").order("created_at").order("line_user_id").range(from, to));
      return { items: rows.map(publicUser) };
    }
    case "createUser":
    case "updateUser":
    case "deleteUser": {
      const lineUserId = warehouseLineId(body.lineUserId);
      const deleting = body.action === "deleteUser";
      actorCache.clear();
      const user = check(await db.rpc("warehouse_change_user", {
        p_action: body.action,
        p_line_user_id: lineUserId,
        p_display_name: deleting ? null : warehouseText(body.displayName, 120),
        p_role: deleting ? null : body.role,
      }));
      return { user };
    }
    case "listProducts": {
      const rows = await selectAll<ProductRow>((from, to) => db.from("products").select(PRODUCT_COLUMNS)
        .eq("active", true).order("created_at").order("sku").range(from, to));
      const [photos, barcodes] = await Promise.all([photoUrls(db), barcodesByProduct(db)]);
      return { items: rows.map((row) => ({
        ...publicProduct(row), photoUrl: photos.get(row.product_id),
        barcode: barcodes.get(row.product_id)?.[0], barcodes: barcodes.get(row.product_id) ?? [],
      })) };
    }
    case "getDashboard": {
      // Products, 90 days of daily IN/OUT (the page picks 7/30/90), month totals with last month's
      // comparison, and the 8 newest movements with who did them, in one reply.
      const now = new Date();
      const days = 90;
      const firstDay = bangkokDay(new Date(now.getTime() - (days - 1) * 86_400_000));
      const [year, month] = bangkokDay(now).split("-").map(Number);
      const prevMonthStart = month === 1 ? `${year - 1}-12-01` : `${year}-${String(month - 1).padStart(2, "0")}-01`;
      const since = new Date(`${firstDay < prevMonthStart ? firstDay : prevMonthStart}T00:00:00+07:00`).toISOString();
      const [products, movements, recent] = await Promise.all([
        selectAll<ProductRow>((from, to) => db.from("products").select(PRODUCT_COLUMNS)
          .eq("active", true).order("created_at").order("sku").range(from, to)),
        selectAll<{ created_at: string; type: string; quantity: number }>((from, to) => db.from("inventory_transactions")
          .select("created_at, type, quantity").gte("created_at", since).order("seq").range(from, to)),
        db.from("inventory_transactions")
          .select("transaction_id, created_at, type, product_name, quantity, product:products(base_unit), actor:warehouse_users(display_name)")
          .order("seq", { ascending: false }).limit(8),
      ]);
      type RecentRow = {
        transaction_id: string; created_at: string; type: string; product_name: string; quantity: number;
        product: { base_unit: string } | null; actor: { display_name: string } | null;
      };
      return {
        items: products.map(publicProduct),
        ...summarizeMovements(movements, now, days),
        recent: ((check(recent) ?? []) as unknown as RecentRow[]).map((row) => ({
          transactionId: row.transaction_id, timestamp: new Date(row.created_at).toISOString(),
          type: row.type, productName: row.product_name, quantity: row.quantity,
          unit: row.product?.base_unit ?? "", operator: row.actor?.display_name ?? "",
        })),
      };
    }
    case "listTransactions":
      return { items: await movementRows(db) };
    case "listMonthMovements": {
      const month = typeof body.month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(body.month) ? body.month : "";
      if (!month) fail("INVALID_MONTH");
      return { items: await movementRows(db, monthRange(month)) };
    }
    case "createProduct": {
      const sku = typeof body.sku === "string" && body.sku.trim() ? warehouseText(body.sku, 80).toUpperCase() : "";
      const fields = {
        productName: warehouseText(body.productName, 200),
        category: warehouseText(body.category, 100),
        baseUnit: warehouseText(body.baseUnit, 50),
        minStock: warehouseInteger(body.minStock, 0),
      };
      if (sku) await freeHiddenSku(db, sku);
      const item = check(await db.rpc("warehouse_create_product", {
        p_request_id: warehouseText(body.requestId, 100),
        p_sku: sku,
        p_product_name: fields.productName,
        p_category: fields.category,
        p_base_unit: fields.baseUnit,
        p_min_stock: fields.minStock,
        p_fingerprint: JSON.stringify({ sku, ...fields }),
      }));
      return { item };
    }
    case "updateProduct": {
      const productId = warehouseText(body.productId, 100);
      const changes = {
        sku: warehouseText(body.sku, 80).toUpperCase(),
        product_name: warehouseText(body.productName, 200),
        category: warehouseText(body.category, 100),
        base_unit: warehouseText(body.baseUnit, 50),
        min_stock: warehouseInteger(body.minStock, 0),
      };
      await freeHiddenSku(db, changes.sku);
      const result = await db.from("products").update(changes)
        .eq("product_id", productId).eq("active", true).select(PRODUCT_COLUMNS).maybeSingle<ProductRow>();
      if (isUniqueViolation(result.error)) fail("DUPLICATE_SKU");
      const row = check(result);
      if (!row) fail("PRODUCT_NOT_FOUND");
      return { item: publicProduct(row) };
    }
    case "receiveStock":
    case "withdrawStock": {
      const type = body.action === "receiveStock" ? "IN" : "OUT";
      const productId = warehouseText(body.productId, 100);
      const quantity = warehouseInteger(body.quantity, 1);
      const reference = body.reference === undefined || body.reference === "" ? "" : warehouseText(body.reference, 160);
      // Same fingerprint layout as the Apps Script ledger, so migrated request IDs still match.
      const fingerprint = JSON.stringify(type === "IN" ? { productId, quantity, reference } : { type, productId, quantity, reference });
      const transaction = check(await db.rpc("warehouse_record_movement", {
        p_request_id: warehouseText(body.requestId, 100),
        p_product_id: productId,
        p_type: type,
        p_quantity: quantity,
        p_reference: reference,
        p_fingerprint: fingerprint,
        p_actor: actor.line_user_id,
      }));
      return { transaction };
    }
    case "deleteProduct":
      return deleteProduct(db, body.productId);
    case "lookupBarcode":
    case "allocateBarcode":
    case "registerBarcode":
    case "attachBarcodePng":
    case "removeBarcode":
      return barcodeAction(db, body);
    case "setProductPhoto":
    case "getProductPhoto":
      return photoAction(db, body);
    case "convertPhotosToWebp":
      return convertPhotosToWebp(db);
    default:
      fail("UNKNOWN_ACTION");
  }
}

/**
 * Deletes a product with no stock: its barcode, photo and their files go too, so the barcode and SKU
 * can be used again. History keeps the product's name. Before the 2026-12-12 SQL update the database
 * refuses to delete a product that has history; it is then hidden instead, with its SKU renamed.
 */
async function deleteProduct(db: SupabaseClient, productId: unknown): Promise<Result> {
  if (typeof productId !== "string" || !productId) fail("PRODUCT_NOT_FOUND");
  const product = check(await db.from("products").select("product_id, sku, balance")
    .eq("product_id", productId).maybeSingle<{ product_id: string; sku: string; balance: number }>());
  if (!product) fail("PRODUCT_NOT_FOUND");
  if (product.balance !== 0) fail("PRODUCT_HAS_STOCK");

  const labels = (check(await db.from("barcodes").select("file_path").eq("product_id", productId)) ?? [])
    .map((row: { file_path: string | null }) => row.file_path).filter((path): path is string => !!path);
  const photo = check(await db.from("product_photos").select("file_path").eq("product_id", productId)
    .maybeSingle<{ file_path: string }>());
  check(await db.from("barcodes").delete().eq("product_id", productId));
  check(await db.from("product_photos").delete().eq("product_id", productId));

  // The balance filter keeps a receipt that lands meanwhile from being lost.
  const removed = await db.from("products").delete().eq("product_id", productId).eq("balance", 0).select("product_id");
  if (removed.error?.code === "23503") {
    check(await db.from("products").update({ active: false, sku: `${product.sku}-DEL-${productId.slice(0, 8)}` })
      .eq("product_id", productId).eq("balance", 0).select("product_id"));
  } else {
    check(removed);
  }

  // Best effort: an orphaned file only costs storage.
  if (labels.length) await db.storage.from(BARCODE_BUCKET).remove(labels);
  if (photo?.file_path) await db.storage.from(PHOTO_BUCKET).remove([photo.file_path]);
  return {};
}

/** Receive/withdraw rows, newest first, optionally within [from, to). */
async function movementRows(db: SupabaseClient, range?: { from: string; to: string }) {
  const rows = await selectAll<Record<string, unknown>>((from, to) => {
    let q = db.from("inventory_transactions")
      .select("transaction_id, created_at, type, product_id, product_name, quantity, balance_after, reference, product:products(sku, base_unit), actor:warehouse_users(display_name)");
    if (range) q = q.gte("created_at", range.from).lt("created_at", range.to);
    return q.order("seq", { ascending: false }).range(from, to);
  });
  const one = <T,>(v: unknown) => (Array.isArray(v) ? v[0] : v) as T | undefined;
  return rows.map((row) => ({
    sku: one<{ sku: string }>(row.product)?.sku ?? "",
    unit: one<{ base_unit: string }>(row.product)?.base_unit ?? "",
    operator: one<{ display_name: string }>(row.actor)?.display_name ?? "",
    transactionId: row.transaction_id,
    timestamp: new Date(row.created_at as string).toISOString(),
    type: row.type,
    productId: row.product_id,
    productName: row.product_name,
    quantity: row.quantity,
    balanceAfter: row.balance_after,
    reference: row.reference,
  }));
}

/** Renames the SKU of a deleted (hidden) product so the code can be used again. */
async function freeHiddenSku(db: SupabaseClient, sku: string) {
  check(await db.from("products").update({ sku: `${sku}-DEL-${randomUUID().slice(0, 8)}` })
    .eq("sku", sku).eq("active", false).select("product_id"));
}

/** A barcode still held by a deleted (hidden) product is released so it can be used again. */
async function releaseIfHidden(db: SupabaseClient, barcode: string): Promise<boolean> {
  const holder = check(await db.from("barcodes").select("product_id").eq("barcode", barcode)
    .maybeSingle<{ product_id: string }>());
  if (!holder) return false;
  const owner = check(await db.from("products").select("active").eq("product_id", holder.product_id)
    .maybeSingle<{ active: boolean }>());
  if (owner?.active) return false;
  check(await db.from("barcodes").delete().eq("barcode", barcode).eq("product_id", holder.product_id));
  return true;
}

async function barcodeAction(db: SupabaseClient, body: Body): Promise<Result> {
  if (body.action === "lookupBarcode") {
    const code = typeof body.barcode === "string" ? cleanScannedCode(body.barcode) : "";
    if (!code) fail("BARCODE_NOT_FOUND");
    const match = check(await db.from("barcodes").select("product_id").eq("barcode", code).maybeSingle<{ product_id: string }>());
    if (!match) fail("BARCODE_NOT_FOUND");
    const product = check(await db.from("products").select(PRODUCT_COLUMNS)
      .eq("product_id", match.product_id).eq("active", true).maybeSingle<ProductRow>());
    if (!product) fail("BARCODE_NOT_FOUND");
    return { item: { ...publicProduct(product), photoUrl: await photoUrlOf(db, product.product_id), barcode: code } };
  }

  const product = await activeProduct(db, body.productId);
  const allRecords = async () => check(await db.from("barcodes").select("barcode, product_id, file_path")
    .eq("product_id", product.product_id)) as BarcodeRow[];
  // A product may hold several barcodes; the main one (the label's) is the one with a label, else the first.
  const findRecord = async () => mainBarcode(await allRecords());
  let record = await findRecord();

  if (body.action === "removeBarcode") {
    const barcode = typeof body.barcode === "string" ? cleanScannedCode(body.barcode) : "";
    const target = (await allRecords()).find((row) => row.barcode === barcode);
    if (!target) fail("BARCODE_NOT_FOUND");
    check(await db.from("barcodes").delete().eq("product_id", product.product_id).eq("barcode", barcode));
    if (target.file_path) await db.storage.from(BARCODE_BUCKET).remove([target.file_path]);
    return { productId: product.product_id, barcodes: (await allRecords()).map((row) => row.barcode) };
  }

  if (body.action === "registerBarcode") {
    const barcode = warehouseText(typeof body.barcode === "string" ? cleanScannedCode(body.barcode) : body.barcode, MAX_BARCODE_LENGTH);
    // add: one more barcode for the same product (another pack size or maker).
    if (record && body.add === true) {
      const held = (await allRecords()).find((row) => row.barcode === barcode);
      if (!held) {
        const insert = () => db.from("barcodes").insert({ barcode, product_id: product.product_id, file_path: null });
        let inserted = await insert();
        if (isUniqueViolation(inserted.error) && await releaseIfHidden(db, barcode)) inserted = await insert();
        if (isUniqueViolation(inserted.error)) {
          const holder = check(await db.from("barcodes").select("product_id").eq("barcode", barcode).maybeSingle<{ product_id: string }>());
          // No other holder: the database still allows only one barcode per product (2026-12-12 SQL not run).
          fail(holder ? "BARCODE_ALREADY_ASSIGNED" : "ONE_BARCODE_ONLY");
        }
        check(inserted);
      }
      return { productId: product.product_id, barcode, barcodes: (await allRecords()).map((row) => row.barcode) };
    }
    if (!(record && record.barcode === barcode)) {
      if (record) fail("BARCODE_ALREADY_ASSIGNED");
      const insert = () => db.from("barcodes").insert({ barcode, product_id: product.product_id, file_path: null })
        .select("barcode, product_id, file_path").single<BarcodeRow>();
      let inserted = await insert();
      if (isUniqueViolation(inserted.error) && await releaseIfHidden(db, barcode)) inserted = await insert();
      if (isUniqueViolation(inserted.error)) fail("BARCODE_ALREADY_ASSIGNED");
      record = check(inserted);
    }
  }
  // Replace an old long generated code with a 13-digit one. Manufacturer codes are never replaced.
  if (body.action === "allocateBarcode" && body.renew === true && record && isLegacyGeneratedBarcode(record.barcode)) {
    if (record.file_path) await db.storage.from(BARCODE_BUCKET).remove([record.file_path]);
    check(await db.from("barcodes").delete().eq("product_id", product.product_id).eq("barcode", record.barcode));
    record = null;
  }
  if (body.action === "allocateBarcode" && !record) {
    for (let attempt = 0; attempt < 5 && !record; attempt++) {
      const barcode = newInternalEan13(() => randomInt(10));
      const inserted = await db.from("barcodes").insert({ barcode, product_id: product.product_id, file_path: null });
      // A clash is either this product getting a code from a parallel request (keep it)
      // or another product already holding this number (try another).
      if (inserted.error && !isUniqueViolation(inserted.error)) check(inserted);
      record = await findRecord();
    }
  }
  if (!record) fail("BARCODE_NOT_FOUND");

  if (body.action === "attachBarcodePng" && !record.file_path) {
    if (body.barcode !== record.barcode || typeof body.pngBase64 !== "string" ||
        !/^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(body.pngBase64) || body.pngBase64.length > 350000) {
      fail("INVALID_PNG");
    }
    // Keyed by product: manufacturer barcodes may hold characters storage paths reject.
    const path = `${product.product_id}.png`;
    const upload = await db.storage.from(BARCODE_BUCKET).upload(path, Buffer.from(body.pngBase64, "base64"), {
      contentType: "image/png",
      upsert: false,
    });
    // An object already there is the same label from an earlier, interrupted attempt.
    if (upload.error && !/exists|duplicate/i.test(upload.error.message)) throw new Error("Storage upload failed");
    check(await db.from("barcodes").update({ file_path: path }).eq("product_id", product.product_id)
      .eq("barcode", record.barcode).is("file_path", null));
    record = { ...record, file_path: path };
  }
  return {
    productId: record.product_id,
    barcode: record.barcode,
    fileId: record.file_path ?? "",
    productName: product.product_name,
    sku: product.sku,
  };
}

/** Product id → its barcode. */
/** The main barcode among a product's: the one its label was made for, else the first. */
function mainBarcode<T extends { barcode: string; file_path: string | null }>(rows: T[]): T | null {
  const sorted = [...rows].sort((a, b) => a.barcode.localeCompare(b.barcode));
  return sorted.find((row) => row.file_path) ?? sorted[0] ?? null;
}

/** Product id → its barcodes, main one first. */
async function barcodesByProduct(db: SupabaseClient): Promise<Map<string, string[]>> {
  const rows = await selectAll<{ product_id: string; barcode: string; file_path: string | null }>((from, to) =>
    db.from("barcodes").select("product_id, barcode, file_path").order("product_id").range(from, to));
  const groups = new Map<string, typeof rows>();
  for (const row of rows) groups.set(row.product_id, [...(groups.get(row.product_id) ?? []), row]);
  return new Map([...groups].map(([id, list]) => {
    const main = mainBarcode(list)!;
    return [id, [main.barcode, ...list.filter((row) => row !== main).map((row) => row.barcode).sort()]];
  }));
}

/** A signed link to one product's photo, valid for an hour; undefined if it has none. */
async function photoUrlOf(db: SupabaseClient, productId: string): Promise<string | undefined> {
  const row = check(await db.from("product_photos").select("file_path").eq("product_id", productId)
    .maybeSingle<{ file_path: string }>());
  if (!row) return undefined;
  const signed = await db.storage.from(PHOTO_BUCKET).createSignedUrl(row.file_path, 3600);
  return signed.error ? undefined : signed.data?.signedUrl;
}

/** Product id → a signed link to its photo, valid for an hour, in one storage call. */
async function photoUrls(db: SupabaseClient): Promise<Map<string, string>> {
  const rows = await selectAll<{ product_id: string; file_path: string }>((from, to) =>
    db.from("product_photos").select("product_id, file_path").order("product_id").range(from, to));
  const urls = new Map<string, string>();
  if (!rows.length) return urls;
  const signed = await db.storage.from(PHOTO_BUCKET).createSignedUrls(rows.map((row) => row.file_path), 3600);
  // A missing link only means the table shows the no-photo icon.
  if (signed.error || !signed.data) return urls;
  const byPath = new Map(signed.data.filter((s) => s.signedUrl && !s.error).map((s) => [s.path, s.signedUrl]));
  for (const row of rows) {
    const url = byPath.get(row.file_path);
    if (url) urls.set(row.product_id, url);
  }
  return urls;
}

/** True when the photo bucket still takes JPEG only (the 2026-12-12 WebP SQL update not run). */
const webpRefused = (error: { message?: string } | null) => !!error && /mime|type/i.test(error.message ?? "");

/**
 * Stores a product photo as WebP and returns its path. Until the bucket accepts WebP the
 * JPEG is stored as before, so taking photos never stops working.
 */
async function storePhoto(db: SupabaseClient, productId: string, jpeg: Buffer): Promise<string> {
  const bucket = db.storage.from(PHOTO_BUCKET);
  let webp: Buffer | undefined;
  try { webp = await toWebp(jpeg); } catch { webp = undefined; } // unreadable here: keep the JPEG
  if (webp) {
    const path = `${productId}/${randomUUID()}.webp`;
    const upload = await bucket.upload(path, webp, { contentType: "image/webp", upsert: false });
    if (!upload.error) return path;
    if (!webpRefused(upload.error)) throw new Error("Storage upload failed");
  }
  const path = `${productId}/${randomUUID()}.jpg`;
  const upload = await bucket.upload(path, jpeg, { contentType: "image/jpeg", upsert: false });
  if (upload.error) throw new Error("Storage upload failed");
  return path;
}

/** How many old photos one convertPhotosToWebp call handles, to stay well inside the time limit. */
const CONVERT_BATCH = 20;

/**
 * Converts stored JPEG/PNG product photos to WebP, a batch per call; `remaining` says how many
 * are left so the page calls again until it is 0. Each swap is: upload WebP, point the row at it,
 * then delete the old file.
 */
async function convertPhotosToWebp(db: SupabaseClient): Promise<Result> {
  const rows = await selectAll<{ product_id: string; file_path: string }>((from, to) =>
    db.from("product_photos").select("product_id, file_path").order("product_id").range(from, to));
  const pending = rows.filter((row) => !row.file_path.endsWith(".webp"));
  const bucket = db.storage.from(PHOTO_BUCKET);
  let converted = 0;
  let failed = 0;
  let savedBytes = 0;
  for (const { product_id: productId, file_path: oldPath } of pending.slice(0, CONVERT_BATCH)) {
    const row = { product_id: productId, file_path: oldPath };
    try {
      const download = await bucket.download(row.file_path);
      if (download.error || !download.data) { failed++; continue; }
      const original = Buffer.from(await download.data.arrayBuffer());
      const webp = await toWebp(original);
      const path = `${row.product_id}/${randomUUID()}.webp`;
      const upload = await bucket.upload(path, webp, { contentType: "image/webp", upsert: false });
      if (webpRefused(upload.error)) fail("WEBP_NEEDS_SQL");
      if (upload.error) { failed++; continue; }
      const moved = await db.from("product_photos").update({ file_path: path })
        .eq("product_id", row.product_id).eq("file_path", row.file_path).select("product_id");
      if (moved.error || !moved.data?.length) { await bucket.remove([path]); failed++; continue; } // replaced meanwhile
      await bucket.remove([row.file_path]);
      converted++;
      savedBytes += Math.max(0, original.length - webp.length);
    } catch (cause) {
      if (cause instanceof Error && cause.message === "WEBP_NEEDS_SQL") throw cause;
      failed++;
    }
  }
  return { converted, failed, savedBytes, remaining: Math.max(0, pending.length - converted - failed) };
}

async function photoAction(db: SupabaseClient, body: Body): Promise<Result> {
  const product = await activeProduct(db, body.productId);
  const previous = check(await db.from("product_photos").select("file_path")
    .eq("product_id", product.product_id).maybeSingle<{ file_path: string }>());

  if (body.action === "getProductPhoto") {
    if (!previous) fail("PHOTO_NOT_FOUND");
    const download = await db.storage.from(PHOTO_BUCKET).download(previous.file_path);
    if (download.error || !download.data) fail("PHOTO_NOT_FOUND");
    const bytes = Buffer.from(await download.data.arrayBuffer());
    return { data: bytes.toString("base64"), mime: download.data.type || "image/jpeg" };
  }

  if (typeof body.jpeg !== "string" || body.jpeg.length > 700000 ||
      !/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(body.jpeg)) fail("INVALID_IMAGE");
  const path = await storePhoto(db, product.product_id, Buffer.from(body.jpeg, "base64"));
  check(await db.from("product_photos").upsert({ product_id: product.product_id, file_path: path }, { onConflict: "product_id" }));
  if (previous && previous.file_path !== path) {
    // Best effort: an orphaned old photo only costs storage.
    await db.storage.from(PHOTO_BUCKET).remove([previous.file_path]);
  }
  // A link to the new file, so the page shows the new photo and not the old one's link.
  return { photoUrl: await photoUrlOf(db, product.product_id) };
}
