const ATTEMPTS_KEY = "wh_login_attempts";
const WINDOW_MS = 120_000;
const MAX_ATTEMPTS = 2;

/** Login URL that keeps the query string, so LINE's return parameters (?code=...) reach /login's liff.init(). */
export function loginUrl(pathname: string, search: string): string {
  const params = new URLSearchParams(search);
  params.set("next", pathname);
  return `/login?${params}`;
}

/**
 * Counts trips to LINE's login page. Returns false once there have been too many in two minutes,
 * which means the sign-in keeps coming back unfinished: stop and tell the user instead of looping.
 */
export function recordLoginAttempt(storage: Pick<Storage, "getItem" | "setItem">, now: number): boolean {
  let recent: number[] = [];
  try {
    const saved = JSON.parse(storage.getItem(ATTEMPTS_KEY) ?? "[]");
    if (Array.isArray(saved)) recent = saved.filter((t): t is number => typeof t === "number" && now - t < WINDOW_MS);
  } catch {
    recent = [];
  }
  if (recent.length >= MAX_ATTEMPTS) return false;
  try {
    storage.setItem(ATTEMPTS_KEY, JSON.stringify([...recent, now]));
  } catch {
    // Storage unavailable: allow the attempt.
  }
  return true;
}

export const clearLoginAttempts = (storage: Pick<Storage, "removeItem">) => storage.removeItem(ATTEMPTS_KEY);

const LOGGED_OUT_KEY = "wh_logged_out";

/** Set when the user presses "ออกจากระบบ": the login page then waits for the button instead of signing back in. */
export function markLoggedOut(storage: Pick<Storage, "setItem">) {
  try { storage.setItem(LOGGED_OUT_KEY, "1"); } catch {}
}
export function isLoggedOut(storage: Pick<Storage, "getItem">) {
  try { return storage.getItem(LOGGED_OUT_KEY) === "1"; } catch { return false; }
}
export function clearLoggedOut(storage: Pick<Storage, "removeItem">) {
  try { storage.removeItem(LOGGED_OUT_KEY); } catch {}
}

const TOKEN_RETRY_KEY = "wh_token_retry";

/**
 * The server refused the LINE token (usually because it expired while cached).
 * Inside the LINE app a reload brings a fresh one; elsewhere sign in to LINE again. Once only.
 */
export function staleTokenRecovery(code: string, inClient: boolean, alreadyRetried: boolean): "reload" | "relogin" | "none" {
  if (code !== "UNAUTHORIZED" || alreadyRetried) return "none";
  return inClient ? "reload" : "relogin";
}
export const tokenRetried = (s: Pick<Storage, "getItem">) => { try { return s.getItem(TOKEN_RETRY_KEY) === "1"; } catch { return true; } };
export const markTokenRetried = (s: Pick<Storage, "setItem">) => { try { s.setItem(TOKEN_RETRY_KEY, "1"); } catch {} };
export const clearTokenRetried = (s: Pick<Storage, "removeItem">) => { try { s.removeItem(TOKEN_RETRY_KEY); } catch {} };
