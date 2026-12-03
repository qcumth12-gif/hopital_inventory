export type Role = "STAFF" | "ADMIN";
export function canAccessAdmin(role: Role) { return role === "ADMIN"; }
