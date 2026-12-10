import { describe, expect, it } from "vitest";
import { canPerform } from "@/lib/permissions";

describe("canPerform", () => {
  it("lets staff create, edit and delete products", () => {
    for (const action of ["listProducts", "createProduct", "updateProduct", "deleteProduct", "setProductPhoto",
      "allocateBarcode", "registerBarcode", "attachBarcodePng"]) expect(canPerform("STAFF", action)).toBe(true);
  });
  it("keeps member management and approval for admins", () => {
    for (const action of ["listUsers", "createUser", "updateUser", "deleteUser", "receiveStock", "listTransactions"]) {
      expect(canPerform("STAFF", action)).toBe(false);
      expect(canPerform("ADMIN", action)).toBe(true);
    }
  });
  it("refuses unknown roles", () => expect(canPerform("GUEST", "listProducts")).toBe(false));
});
