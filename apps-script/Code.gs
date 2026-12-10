const WAREHOUSE_TABLES = {
  Users: ["lineUserId", "displayName", "role", "active"],
  Barcodes: ["productId", "barcode", "fileId"],
  ProductPhotos: ["productId", "fileId"],
  Products: ["productId", "sku", "productName", "category", "baseUnit", "minStock", "active", "requestId", "fingerprint"],
  Transactions: ["transactionId", "timestamp", "type", "productId", "productName", "quantity", "balanceAfter", "reference", "requestId", "fingerprint"],
};

// Run once from a script bound to the inventory spreadsheet.
function setupInventory() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error("Open Apps Script from the inventory spreadsheet.");
  withWarehouseLock_(() => {
    Object.keys(WAREHOUSE_TABLES).forEach((name) => {
      const headers = WAREHOUSE_TABLES[name];
      const sheet = spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name);
      if (sheet.getLastRow() === 0) {
        sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
        sheet.setFrozenRows(1);
      }
      warehouseSheet_(spreadsheet, name);
    });
    PropertiesService.getScriptProperties().setProperty("INVENTORY_SPREADSHEET_ID", spreadsheet.getId());
  });
}

// Run from the Apps Script editor after setting INVENTORY_FIRST_ADMIN_LINE_ID.
function setupFirstInventoryAdmin() {
  return withWarehouseLock_(() => {
    const props = PropertiesService.getScriptProperties();
    const sheet = warehouseSheet_(SpreadsheetApp.openById(props.getProperty("INVENTORY_SPREADSHEET_ID")), "Users");
    if (warehouseRows_(sheet, "Users").length) failWarehouse_("USERS_ALREADY_INITIALIZED");
    const lineUserId = warehouseLineId_(props.getProperty("INVENTORY_FIRST_ADMIN_LINE_ID"));
    appendWarehouseRow_(sheet, "Users", { lineUserId, displayName: "ผู้ดูแลระบบ", role: "ADMIN", active: true });
  });
}

// Run from the editor to set up the two Drive folders for this warehouse.
function setupInventoryDriveFolders() {
  withWarehouseLock_(() => {
    const properties = PropertiesService.getScriptProperties();
    const parentId = properties.getProperty("INVENTORY_DRIVE_PARENT_FOLDER_ID");
    if (!parentId) failWarehouse_("NOT_CONFIGURED");
    const parent = DriveApp.getFolderById(parentId);
    const folders = {
      INVENTORY_PHOTO_FOLDER_ID: "product-photos",
      INVENTORY_BARCODE_FOLDER_ID: "barcode-labels",
    };
    for (const [property, name] of Object.entries(folders)) {
      if (properties.getProperty(property)) continue;
      const matches = parent.getFoldersByName(name);
      const folder = matches.hasNext() ? matches.next() : parent.createFolder(name);
      properties.setProperty(property, folder.getId());
    }
  });
}

function doPost(event) {
  try {
    const body = JSON.parse(event.postData.contents);
    if (!body || typeof body !== "object" || Array.isArray(body)) failWarehouse_("INVALID_INPUT");
    const properties = PropertiesService.getScriptProperties();
    const secret = properties.getProperty("INVENTORY_API_SECRET");
    const spreadsheetId = properties.getProperty("INVENTORY_SPREADSHEET_ID");
    if (!secret || !spreadsheetId) failWarehouse_("NOT_CONFIGURED");
    if (!validWarehouseSecret_(body.secret, secret)) failWarehouse_("UNAUTHORIZED");
    // Read-only export used once by scripts/migrate-sheets-to-supabase.mjs.
    if (body.action === "exportSnapshot" || body.action === "exportFile") {
      return warehouseJson_({ success: true, ...withWarehouseLock_(() => exportWarehouse_(SpreadsheetApp.openById(spreadsheetId), body)) });
    }

    // Reads skip the global lock so they no longer queue behind each other.
    const run = (locked) => handleWarehouse_(spreadsheetId, body, locked);
    const result = WAREHOUSE_READ_ACTIONS.includes(body.action) ? run(false) : withWarehouseLock_(() => run(true));
    return warehouseJson_({ success: true, ...result });
  } catch (error) {
    if (!error.warehouseCode) console.error("Inventory operation failed");
    return warehouseJson_({ success: false, code: error.warehouseCode || (error instanceof SyntaxError ? "INVALID_INPUT" : "INTERNAL_ERROR") });
  }
}

const WAREHOUSE_READ_ACTIONS = ["getCurrentUser", "listUsers", "listProducts", "listTransactions", "lookupBarcode", "getProductPhoto"];
// Only these actions need the full Transactions ledger (balances or idempotency).
const WAREHOUSE_LEDGER_ACTIONS = ["listProducts", "listTransactions", "createProduct", "updateProduct", "receiveStock",
  "withdrawStock", "deleteProduct", "allocateBarcode", "registerBarcode", "lookupBarcode", "attachBarcodePng"];

function handleWarehouse_(spreadsheetId, body, locked) {
      const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
      const products = warehouseSheet_(spreadsheet, "Products");
      const transactions = warehouseSheet_(spreadsheet, "Transactions");
      const users = warehouseSheet_(spreadsheet, "Users");
      const userRows = warehouseRows_(users, "Users");
      // The web backend must obtain this ID from a verified LIFF ID token.
      const actor = userRows.find((user) => user.lineUserId === body.actorLineUserId);
      if (!actor) {
        // Registering a new user writes, so retry under the lock.
        if (body.action === "getCurrentUser" && !locked) return withWarehouseLock_(() => handleWarehouse_(spreadsheetId, body, true));
        if (body.action === "getCurrentUser") {
          appendWarehouseRow_(users, "Users", {
            lineUserId: body.actorLineUserId,
            displayName: safeDisplayName_(body.displayName),
            role: "STAFF",
            active: false,
          });
          failWarehouse_("PENDING_APPROVAL");
        }
        failWarehouse_("FORBIDDEN");
      }
      if (actor.active !== true) failWarehouse_("PENDING_APPROVAL");
      const staffActions = ["listProducts", "getCurrentUser", "lookupBarcode", "getProductPhoto", "withdrawStock"];
      if (!staffActions.includes(body.action) && actor.role !== "ADMIN") failWarehouse_("FORBIDDEN");
      const productRows = warehouseRows_(products, "Products");
      const ledger = WAREHOUSE_LEDGER_ACTIONS.includes(body.action) ? warehouseRows_(transactions, "Transactions") : [];
      const balances = new Map();
      ledger.forEach((row) => balances.set(row.productId, row.balanceAfter));

      switch (body.action) {
        case "getCurrentUser":
          return { user: actor };
        case "listUsers":
          return { items: userRows };
        case "createUser":
        case "updateUser":
        case "deleteUser":
          return { user: changeWarehouseUser_(users, userRows, body) };
        case "listProducts":
          return { items: productRows.filter((row) => row.active).map((row) => publicProduct_(row, balances)) };
        case "listTransactions":
          return { items: ledger.slice().reverse().map(({ requestId, fingerprint, ...row }) => row) };
        case "createProduct":
          return { item: createWarehouseProduct_(products, productRows, balances, body) };
        case "updateProduct":
          return { item: updateWarehouseProduct_(products, productRows, balances, body) };
        case "receiveStock":
          return { transaction: recordWarehouseMovement_(transactions, productRows, ledger, balances, body, "IN") };
        case "withdrawStock":
          return { transaction: recordWarehouseMovement_(transactions, productRows, ledger, balances, body, "OUT") };
        case "deleteProduct": {
          const product = productRows.find((row) => row.productId === body.productId);
          if (!product) failWarehouse_("PRODUCT_NOT_FOUND");
          if ((balances.get(product.productId) || 0) !== 0) failWarehouse_("PRODUCT_HAS_STOCK");
          warehouseCell_(products, "Products", product.productId, "active").setValue(false);
          return {};
        }
        case "allocateBarcode":
        case "registerBarcode":
        case "lookupBarcode":
        case "attachBarcodePng":
          return warehouseBarcode_(spreadsheet, productRows, balances, body);
        case "setProductPhoto":
        case "getProductPhoto":
          return warehousePhoto_(spreadsheet, productRows, body);
        default:
          failWarehouse_("UNKNOWN_ACTION");
      }
}

function exportWarehouse_(spreadsheet, body) {
  const tables = {};
  Object.keys(WAREHOUSE_TABLES).forEach((name) => {
    tables[name] = warehouseRows_(warehouseSheet_(spreadsheet, name), name);
  });
  if (body.action === "exportSnapshot") return { tables };
  // Only files the warehouse tables point at can be read.
  const known = tables.ProductPhotos.concat(tables.Barcodes).some((row) => row.fileId && row.fileId === body.fileId);
  if (!known) failWarehouse_("FILE_NOT_FOUND");
  const blob = DriveApp.getFileById(body.fileId).getBlob();
  return { data: Utilities.base64Encode(blob.getBytes()), mime: blob.getContentType() };
}

function warehousePhoto_(spreadsheet, products, body) {
  if (!products.some((product) => product.productId === body.productId && product.active)) {
    failWarehouse_("PRODUCT_NOT_FOUND");
  }
  const sheet = warehouseSheet_(spreadsheet, "ProductPhotos");
  const previous = warehouseRows_(sheet, "ProductPhotos").find((row) => row.productId === body.productId);
  if (body.action === "getProductPhoto") {
    if (!previous) failWarehouse_("PHOTO_NOT_FOUND");
    const blob = DriveApp.getFileById(previous.fileId).getBlob();
    return { data: Utilities.base64Encode(blob.getBytes()), mime: blob.getContentType() };
  }
  const folderId = PropertiesService.getScriptProperties().getProperty("INVENTORY_PHOTO_FOLDER_ID");
  if (!folderId) failWarehouse_("NOT_CONFIGURED");
  if (typeof body.jpeg !== "string" || body.jpeg.length > 700000 ||
      !/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(body.jpeg)) failWarehouse_("INVALID_IMAGE");
  const blob = Utilities.newBlob(Utilities.base64Decode(body.jpeg), "image/jpeg", body.productId + ".jpg");
  const file = DriveApp.getFolderById(folderId).createFile(blob);
  if (previous) {
    warehouseCell_(sheet, "ProductPhotos", body.productId, "fileId").setValue(file.getId());
  } else {
    appendWarehouseRow_(sheet, "ProductPhotos", { productId: body.productId, fileId: file.getId() });
  }
  return {};
}

function warehouseLineId_(value) {
  if (typeof value !== "string" || !/^U[0-9a-f]{32}$/i.test(value)) failWarehouse_("INVALID_LINE_USER_ID");
  return "U" + value.slice(1).toLowerCase();
}

function changeWarehouseUser_(sheet, rows, body) {
  const lineUserId = warehouseLineId_(body.lineUserId);
  const previous = rows.find((row) => row.lineUserId === lineUserId);
  const creating = body.action === "createUser";
  const deleting = body.action === "deleteUser";
  if (creating && previous?.active) failWarehouse_("USER_ALREADY_EXISTS");
  if (!creating && !previous) failWarehouse_("USER_NOT_FOUND");
  const role = deleting ? previous.role : body.role;
  if (role !== "ADMIN" && role !== "STAFF") failWarehouse_("INVALID_ROLE");
  const user = {
    lineUserId,
    displayName: deleting ? previous.displayName : warehouseText_(body.displayName, 120),
    role,
    active: !deleting,
  };
  const hasOtherAdmin = rows.some((row) => row.lineUserId !== lineUserId && row.active === true && row.role === "ADMIN");
  if (!hasOtherAdmin && (role !== "ADMIN" || !user.active)) failWarehouse_("LAST_ADMIN_REQUIRED");
  if (previous) {
    warehouseCell_(sheet, "Users", lineUserId, "displayName")
      .offset(0, 0, 1, 3).setValues([[user.displayName, role, user.active]]);
  } else {
    appendWarehouseRow_(sheet, "Users", user);
  }
  return user;
}

function warehouseCell_(sheet, table, key, field) {
  const count = sheet.getLastRow() - 1;
  if (count < 1) failWarehouse_("ROW_NOT_FOUND");
  const keys = sheet.getRange(2, 1, count, 1).getValues();
  const index = keys.findIndex(([value]) => value === key);
  if (index < 0) failWarehouse_("ROW_NOT_FOUND");
  return sheet.getRange(index + 2, WAREHOUSE_TABLES[table].indexOf(field) + 1);
}

function warehouseBarcode_(spreadsheet, products, balances, body) {
  const sheet = warehouseSheet_(spreadsheet, "Barcodes");
  const rows = warehouseRows_(sheet, "Barcodes");
  if (body.action === "lookupBarcode") {
    const match = rows.find((row) => row.barcode === body.barcode);
    const product = match && products.find((row) => row.productId === match.productId && row.active === true);
    if (!product) failWarehouse_("BARCODE_NOT_FOUND");
    return { item: publicProduct_(product, balances) };
  }
  const product = products.find((row) => row.productId === body.productId && row.active === true);
  if (!product) failWarehouse_("PRODUCT_NOT_FOUND");
  let record = rows.find((row) => row.productId === product.productId);
  if (body.action === "registerBarcode") {
    const barcode = warehouseText_(body.barcode, 100);
    if (record && record.barcode === barcode) return record;
    if (record || rows.some((row) => row.barcode === barcode)) failWarehouse_("BARCODE_ALREADY_ASSIGNED");
    record = { productId: product.productId, barcode, fileId: "" };
    appendWarehouseRow_(sheet, "Barcodes", record);
  }
  if (body.action === "allocateBarcode" && !record) {
    record = { productId: product.productId, barcode: "MTH-" + Utilities.getUuid().replace(/-/g, "").toUpperCase(), fileId: "" };
    appendWarehouseRow_(sheet, "Barcodes", record);
  }
  if (!record) failWarehouse_("BARCODE_NOT_FOUND");
  if (body.action === "attachBarcodePng" && !record.fileId) {
    if (body.barcode !== record.barcode || typeof body.pngBase64 !== "string" ||
        !/^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(body.pngBase64) || body.pngBase64.length > 350000) {
      failWarehouse_("INVALID_PNG");
    }
    const folderId = PropertiesService.getScriptProperties().getProperty("INVENTORY_BARCODE_FOLDER_ID");
    if (!folderId) failWarehouse_("NOT_CONFIGURED");
    const folder = DriveApp.getFolderById(folderId);
    const fileName = record.barcode + ".png";
    const existing = folder.getFilesByName(fileName);
    const file = existing.hasNext() ? existing.next() : folder.createFile(
      Utilities.newBlob(Utilities.base64Decode(body.pngBase64), "image/png", fileName),
    );
    file.setDescription(product.productName + " | SKU: " + product.sku);
    record.fileId = file.getId();
    warehouseCell_(sheet, "Barcodes", product.productId, "fileId").setValue(record.fileId);
  }
  return { ...record, productName: product.productName, sku: product.sku };
}

function nextWarehouseSku_(products) {
  let index = products.length + 1;
  let candidate = "MTH-" + String(index).padStart(4, "0");
  while (products.some((row) => row.sku === candidate)) {
    index += 1;
    candidate = "MTH-" + String(index).padStart(4, "0");
  }
  return candidate;
}

function createWarehouseProduct_(sheet, products, balances, body) {
  const requestId = warehouseText_(body.requestId, 100);
  const rawSku = typeof body.sku === "string" && body.sku.trim() ? warehouseText_(body.sku, 80).toUpperCase() : "";
  const baseFields = {
    productName: warehouseText_(body.productName, 200),
    category: warehouseText_(body.category, 100),
    baseUnit: warehouseText_(body.baseUnit, 50),
    minStock: warehouseInteger_(body.minStock, 0),
  };
  const fingerprint = JSON.stringify({ sku: rawSku, ...baseFields });
  const previous = products.find((row) => row.requestId === requestId);
  if (previous) {
    if (previous.fingerprint !== fingerprint) failWarehouse_("REQUEST_CONFLICT");
    return publicProduct_(previous, balances);
  }
  const sku = rawSku || nextWarehouseSku_(products);
  if (products.some((row) => row.sku === sku)) failWarehouse_("DUPLICATE_SKU");
  const row = { productId: Utilities.getUuid(), sku, ...baseFields, active: true, requestId, fingerprint };
  appendWarehouseRow_(sheet, "Products", row);
  return publicProduct_(row, balances);
}

function updateWarehouseProduct_(sheet, products, balances, body) {
  const productId = warehouseText_(body.productId, 100);
  const product = products.find((row) => row.productId === productId && row.active === true);
  if (!product) failWarehouse_("PRODUCT_NOT_FOUND");
  const fields = {
    sku: warehouseText_(body.sku, 80).toUpperCase(),
    productName: warehouseText_(body.productName, 200),
    category: warehouseText_(body.category, 100),
    baseUnit: warehouseText_(body.baseUnit, 50),
    minStock: warehouseInteger_(body.minStock, 0),
  };
  if (products.some((row) => row.productId !== productId && row.sku === fields.sku)) failWarehouse_("DUPLICATE_SKU");
  warehouseCell_(sheet, "Products", productId, "sku")
    .offset(0, 0, 1, 5).setValues([[fields.sku, fields.productName, fields.category, fields.baseUnit, fields.minStock]]);
  return publicProduct_({ ...product, ...fields }, balances);
}

function recordWarehouseMovement_(sheet, products, ledger, balances, body, type) {
  const requestId = warehouseText_(body.requestId, 100);
  const productId = warehouseText_(body.productId, 100);
  const quantity = warehouseInteger_(body.quantity, 1);
  const reference = body.reference === undefined || body.reference === "" ? "" : warehouseText_(body.reference, 160);
  const fingerprint = JSON.stringify(type === "IN" ? { productId, quantity, reference } : { type, productId, quantity, reference });
  const previous = ledger.find((row) => row.requestId === requestId);
  if (previous) {
    if (previous.fingerprint !== fingerprint) failWarehouse_("REQUEST_CONFLICT");
    const { requestId: savedRequest, fingerprint: savedFingerprint, ...transaction } = previous;
    return transaction;
  }
  const product = products.find((row) => row.productId === productId && row.active === true);
  if (!product) failWarehouse_("PRODUCT_NOT_FOUND");
  const currentBalance = balances.get(productId) || 0;
  if (type === "OUT" && quantity > currentBalance) failWarehouse_("INSUFFICIENT_STOCK");

  const balanceAfter = type === "IN" ? currentBalance + quantity : currentBalance - quantity;
  const transaction = {
    transactionId: Utilities.getUuid(),
    timestamp: new Date().toISOString(),
    type,
    productId,
    productName: product.productName,
    quantity,
    balanceAfter: warehouseInteger_(balanceAfter, 0),
    reference,
  };
  appendWarehouseRow_(sheet, "Transactions", { ...transaction, requestId, fingerprint });
  return transaction;
}

function publicProduct_(row, balances) {
  const { requestId, fingerprint, ...product } = row;
  return { ...product, quantity: balances.get(product.productId) || 0 };
}

function withWarehouseLock_(operation) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) failWarehouse_("BUSY");
  try {
    const result = operation();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}

function warehouseSheet_(spreadsheet, name) {
  const headers = WAREHOUSE_TABLES[name];
  const sheet = spreadsheet.getSheetByName(name);
  if (!sheet) failWarehouse_("INVALID_SHEET_SCHEMA");
  // Header check is cached for 10 minutes to save a read per sheet per request.
  const cache = CacheService.getScriptCache();
  const cacheKey = "schema:" + name;
  if (cache.get(cacheKey)) return sheet;
  const actual = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
  if (headers.some((header, index) => actual[index] !== header)) {
    failWarehouse_("INVALID_SHEET_SCHEMA");
  }
  cache.put(cacheKey, "1", 600);
  return sheet;
}

function warehouseRows_(sheet, name) {
  const headers = WAREHOUSE_TABLES[name];
  const count = sheet.getLastRow() - 1;
  if (count < 1) return [];
  return sheet.getRange(2, 1, count, headers.length).getValues()
    .filter((row) => row[0] !== "")
    .map((row) => Object.fromEntries(headers.map((header, index) => [header, row[index]])));
}

function appendWarehouseRow_(sheet, name, record) {
  const headers = WAREHOUSE_TABLES[name];
  const row = sheet.getLastRow() + 1;
  if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 100);
  const values = headers.map((header) => record[header]);
  const range = sheet.getRange(row, 1, 1, headers.length);
  range.setNumberFormats([values.map((value) => typeof value === "string" ? "@" : "General")]);
  range.setValues([values]);
}

function safeDisplayName_(value) {
  if (typeof value !== "string") return "ผู้ใช้ LINE";
  const text = value.trim().replace(/^[=+@\-]+/, "").slice(0, 120).trim();
  return text || "ผู้ใช้ LINE";
}

function warehouseText_(value, maxLength) {
  if (typeof value !== "string") failWarehouse_("INVALID_INPUT");
  const text = value.trim();
  if (!text || text.length > maxLength || /^[=+@\-]/.test(text)) failWarehouse_("INVALID_INPUT");
  return text;
}

function warehouseInteger_(value, minimum) {
  if (!Number.isSafeInteger(value) || value < minimum) failWarehouse_("INVALID_QUANTITY");
  return value;
}

function validWarehouseSecret_(candidate, expected) {
  if (typeof candidate !== "string") return false;
  const left = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, candidate);
  const right = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, expected);
  return left.reduce((difference, byte, index) => difference | (byte ^ right[index]), 0) === 0;
}

function failWarehouse_(code) {
  throw Object.assign(new Error(code), { warehouseCode: code });
}

function warehouseJson_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}
