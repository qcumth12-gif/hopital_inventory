/**
 * ADMIN: everything, including members (add, edit, approve, deactivate) and the movement history.
 * STAFF: day-to-day work, receiving and full product CRUD; never member management or approvals.
 */
const STAFF_ACTIONS = new Set([
  "getCurrentUser", "getDashboard", "listMonthMovements", "lookupBarcode", "getProductPhoto", "withdrawStock",
  "listProducts", "createProduct", "updateProduct", "deleteProduct",
  "setProductPhoto", "allocateBarcode", "registerBarcode", "removeBarcode", "attachBarcodePng", "receiveStock", "setProductLots",
]);

export function canPerform(role: string, action: string) {
  if (role === "ADMIN") return true;
  return role === "STAFF" && STAFF_ACTIONS.has(action);
}
