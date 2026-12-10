// One-off copy of the warehouse from Google Sheets + Drive into Supabase.
//
//   node --env-file=.env.local scripts/migrate-sheets-to-supabase.mjs --dry-run
//   node --env-file=.env.local scripts/migrate-sheets-to-supabase.mjs
//
// Needs APPS_SCRIPT_ENDPOINT and APPS_SCRIPT_SIGNING_SECRET (the Apps Script
// deployment must include the exportSnapshot / exportFile actions), plus
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. It reads only from Sheets/Drive,
// and refuses to write unless every Supabase warehouse table is empty.

import { createClient } from "@supabase/supabase-js";

const dryRun = process.argv.includes("--dry-run");
const env = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}`);
  return value;
};

async function appsScript(fields) {
  const response = await fetch(env("APPS_SCRIPT_ENDPOINT"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, secret: env("APPS_SCRIPT_SIGNING_SECRET") }),
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error(`Apps Script HTTP ${response.status}`);
  const result = await response.json();
  if (!result.success) {
    throw new Error(`Apps Script returned ${result.code}` +
      (result.code === "FORBIDDEN" ? " (redeploy Apps Script with the new Code.gs first)" : ""));
  }
  return result;
}

const problems = [];
const text = (value) => (value === null || value === undefined ? "" : String(value).trim());
const integer = (value, where, minimum) => {
  const number = typeof value === "number" ? value : Number(text(value));
  if (!Number.isSafeInteger(number) || number < minimum) problems.push(`${where}: not an integer >= ${minimum} (${value})`);
  return number;
};

function transform(tables) {
  const users = tables.Users.map((row, index) => {
    const id = text(row.lineUserId);
    if (!/^U[0-9a-f]{32}$/i.test(id)) problems.push(`Users row ${index + 2}: bad lineUserId`);
    if (row.role !== "ADMIN" && row.role !== "STAFF") problems.push(`Users row ${index + 2}: bad role ${row.role}`);
    return {
      line_user_id: "U" + id.slice(1).toLowerCase(),
      display_name: text(row.displayName) || "ผู้ใช้ LINE",
      role: row.role,
      active: row.active === true,
      created_at: new Date(Date.UTC(2020, 0, 1) + index * 1000).toISOString(),
    };
  });

  const productIds = new Set();
  const skus = new Set();
  const balances = new Map();
  const seenRequests = new Set();
  const transactions = tables.Transactions.map((row, index) => {
    const where = `Transactions row ${index + 2}`;
    const timestamp = new Date(row.timestamp);
    if (Number.isNaN(timestamp.getTime())) problems.push(`${where}: bad timestamp`);
    if (!text(row.transactionId)) problems.push(`${where}: missing transactionId`);
    if (!["IN", "OUT", "ADJUST"].includes(row.type)) problems.push(`${where}: bad type ${row.type}`);
    const requestId = text(row.requestId) || null;
    if (requestId && seenRequests.has(requestId)) problems.push(`${where}: duplicate requestId`);
    if (requestId) seenRequests.add(requestId);
    const balanceAfter = integer(row.balanceAfter, where, 0);
    balances.set(text(row.productId), balanceAfter);
    return {
      transaction_id: text(row.transactionId),
      created_at: timestamp.toISOString(),
      type: row.type,
      product_id: text(row.productId),
      product_name: text(row.productName),
      quantity: integer(row.quantity, where, 1),
      balance_after: balanceAfter,
      reference: text(row.reference),
      request_id: requestId,
      fingerprint: text(row.fingerprint) || null,
    };
  });

  const products = tables.Products.map((row, index) => {
    const where = `Products row ${index + 2}`;
    const id = text(row.productId);
    const sku = text(row.sku);
    if (!id || productIds.has(id)) problems.push(`${where}: missing or duplicate productId`);
    if (!sku || skus.has(sku)) problems.push(`${where}: missing or duplicate sku ${sku}`);
    productIds.add(id);
    skus.add(sku);
    return {
      product_id: id,
      sku,
      product_name: text(row.productName),
      category: text(row.category),
      base_unit: text(row.baseUnit),
      min_stock: integer(row.minStock, where, 0),
      active: row.active === true,
      balance: balances.get(id) ?? 0,
      request_id: text(row.requestId) || null,
      fingerprint: text(row.fingerprint) || null,
      created_at: new Date(Date.UTC(2020, 0, 1) + index * 1000).toISOString(),
    };
  });
  transactions.forEach((row, index) => {
    if (!productIds.has(row.product_id)) problems.push(`Transactions row ${index + 2}: unknown productId ${row.product_id}`);
  });

  const barcodes = tables.Barcodes.map((row, index) => {
    if (!productIds.has(text(row.productId))) problems.push(`Barcodes row ${index + 2}: unknown productId`);
    return { barcode: text(row.barcode), product_id: text(row.productId), fileId: text(row.fileId) };
  });
  const photos = tables.ProductPhotos.map((row, index) => {
    if (!productIds.has(text(row.productId))) problems.push(`ProductPhotos row ${index + 2}: unknown productId`);
    return { product_id: text(row.productId), fileId: text(row.fileId) };
  });
  return { users, products, transactions, barcodes, photos };
}

const TABLES = ["warehouse_users", "products", "inventory_transactions", "barcodes", "product_photos"];

async function insertInBatches(db, table, rows) {
  for (let start = 0; start < rows.length; start += 500) {
    const { error } = await db.from(table).insert(rows.slice(start, start + 500));
    if (error) throw new Error(`Insert into ${table} failed: ${error.message}`);
  }
}

async function copyFile(db, bucket, path, fileId, expectedMime) {
  const file = await appsScript({ action: "exportFile", fileId });
  if (file.mime !== expectedMime) throw new Error(`Drive file ${fileId} is ${file.mime}, expected ${expectedMime}`);
  const { error } = await db.storage.from(bucket).upload(path, Buffer.from(file.data, "base64"), {
    contentType: expectedMime,
    upsert: true,
  });
  if (error) throw new Error(`Upload ${bucket}/${path} failed: ${error.message}`);
}

async function main() {
  console.log("Reading Google Sheets…");
  const { tables } = await appsScript({ action: "exportSnapshot" });
  const data = transform(tables);
  console.log(`Users ${data.users.length}, Products ${data.products.length}, Transactions ${data.transactions.length}, ` +
    `Barcodes ${data.barcodes.length} (${data.barcodes.filter((row) => row.fileId).length} PNG), Photos ${data.photos.length}`);
  if (problems.length) {
    console.error("Fix these rows in the sheet first:\n- " + problems.join("\n- "));
    process.exit(1);
  }
  if (!data.users.some((row) => row.active && row.role === "ADMIN")) console.warn("Warning: no active ADMIN in Users.");
  if (dryRun) {
    console.log("Dry run: nothing written.");
    return;
  }

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  for (const table of TABLES) {
    const { count, error } = await db.from(table).select("*", { count: "exact", head: true });
    if (error) throw new Error(`Cannot read ${table}: ${error.message} (did you run the migration?)`);
    if (count) throw new Error(`${table} already has ${count} rows; this script only fills an empty database.`);
  }

  console.log("Writing tables…");
  await insertInBatches(db, "warehouse_users", data.users);
  await insertInBatches(db, "products", data.products);
  await insertInBatches(db, "inventory_transactions", data.transactions);
  await insertInBatches(db, "barcodes", data.barcodes.map((row) => ({ barcode: row.barcode, product_id: row.product_id, file_path: null })));

  console.log("Copying files from Drive…");
  for (const photo of data.photos) {
    const path = `${photo.product_id}/${photo.fileId}.jpg`;
    await copyFile(db, "product-photos", path, photo.fileId, "image/jpeg");
    const { error } = await db.from("product_photos").insert({ product_id: photo.product_id, file_path: path });
    if (error) throw new Error(`product_photos insert failed: ${error.message}`);
  }
  for (const barcode of data.barcodes.filter((row) => row.fileId)) {
    const path = `${barcode.product_id}.png`;
    await copyFile(db, "barcode-labels", path, barcode.fileId, "image/png");
    const { error } = await db.from("barcodes").update({ file_path: path }).eq("product_id", barcode.product_id);
    if (error) throw new Error(`barcodes update failed: ${error.message}`);
  }

  for (const table of TABLES) {
    const { count } = await db.from(table).select("*", { count: "exact", head: true });
    console.log(`${table}: ${count}`);
  }
  console.log("Done.");
}

main().catch((error) => {
  console.error(error.message);
  console.error("If tables were partly filled, empty them in the SQL editor before retrying:\n" +
    "  truncate product_photos, barcodes, inventory_transactions, products, warehouse_users;");
  process.exit(1);
});
