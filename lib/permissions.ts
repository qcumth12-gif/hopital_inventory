/**
 * ADMIN: everything, including members (add, edit, approve, deactivate) and receiving stock.
 * STAFF: day-to-day work plus full product CRUD; never member management or approvals.
 */
const STAFF_ACTIONS = new Set([
  "getCurrentUser", "getDashboard", "lookupBarcode", "getProductPhoto", "withdrawStock",
  "listProducts", "createProduct", "updateProduct", "deleteProduct",
  "setProductPhoto", "allocateBarcode", "registerBarcode", "attachBarcodePng",
]);

export function canPerform(role: string, action: string) {
  if (role === "ADMIN") return true;
  return role === "STAFF" && STAFF_ACTIONS.has(action);
}
