import { describe, expect, it } from "vitest";
import { loginUrl, recordLoginAttempt } from "@/lib/login-guard";

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

describe("loginUrl", () => {
  it("keeps the LIFF return parameters so /login can finish the sign-in", () => {
    const url = loginUrl("/stock", "?code=abc&liffClientId=123&liffRedirectUri=x");
    const params = new URL(url, "https://x.test").searchParams;
    expect(url.startsWith("/login?")).toBe(true);
    expect(params.get("code")).toBe("abc");
    expect(params.get("liffClientId")).toBe("123");
    expect(params.get("next")).toBe("/stock");
  });
  it("works with no query string", () => {
    expect(loginUrl("/", "")).toBe("/login?next=%2F");
  });
});

describe("recordLoginAttempt", () => {
  it("allows two attempts and stops the third inside two minutes", () => {
    const store = memory();
    expect(recordLoginAttempt(store, 1_000)).toBe(true);
    expect(recordLoginAttempt(store, 5_000)).toBe(true);
    expect(recordLoginAttempt(store, 9_000)).toBe(false);
  });
  it("forgets old attempts", () => {
    const store = memory();
    recordLoginAttempt(store, 1_000);
    recordLoginAttempt(store, 2_000);
    expect(recordLoginAttempt(store, 200_000)).toBe(true);
  });
  it("survives corrupt stored data", () => {
    const store = memory();
    store.setItem("wh_login_attempts", "not json");
    expect(recordLoginAttempt(store, 1_000)).toBe(true);
  });
});

import { clearLoggedOut, isLoggedOut, markLoggedOut } from "@/lib/login-guard";

describe("logged-out flag", () => {
  const store = () => {
    const data = new Map<string, string>();
    return {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    };
  };
  it("remembers a deliberate logout until the user signs in again", () => {
    const s = store();
    expect(isLoggedOut(s)).toBe(false);
    markLoggedOut(s);
    expect(isLoggedOut(s)).toBe(true);
    clearLoggedOut(s);
    expect(isLoggedOut(s)).toBe(false);
  });
});

import { staleTokenRecovery } from "@/lib/login-guard";

describe("staleTokenRecovery", () => {
  it("reloads inside the LINE app to get a fresh token", () =>
    expect(staleTokenRecovery("UNAUTHORIZED", true, false)).toBe("reload"));
  it("signs in to LINE again in an outside browser", () =>
    expect(staleTokenRecovery("UNAUTHORIZED", false, false)).toBe("relogin"));
  it("tries only once", () =>
    expect(staleTokenRecovery("UNAUTHORIZED", true, true)).toBe("none"));
  it("leaves other errors alone", () =>
    expect(staleTokenRecovery("FORBIDDEN", false, false)).toBe("none"));
});
