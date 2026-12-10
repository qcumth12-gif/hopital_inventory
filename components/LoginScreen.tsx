"use client";

import Script from "next/script";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { clearLoggedOut, clearLoginAttempts, clearTokenRetried, isLoggedOut, markTokenRetried, recordLoginAttempt, staleTokenRecovery, tokenRetried } from "@/lib/login-guard";
import { saveProfile } from "./layout/LineProfile";
import { LoginView, type LoginStatus } from "./LoginView";

type Liff = {
  init(config: { liffId: string }): Promise<void>;
  isLoggedIn(): boolean;
  login(config?: { redirectUri?: string }): void;
  logout(): void;
  isInClient?: () => boolean;
  getIDToken(): string | null;
  getDecodedIDToken?: () => { name?: string; picture?: string } | null;
};

const liffId = process.env.NEXT_PUBLIC_LIFF_ID?.trim();

// Only same-site paths, so a crafted ?next= cannot send the user elsewhere.
function safeNext(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/login") ? value : "/";
}

export function LoginScreen() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [status, setStatus] = useState<LoginStatus>(liffId ? "loading" : "not-configured");
  const [lineUserId, setLineUserId] = useState("");
  // liff.init must run once per page; the button reuses the first call.
  const initialized = useRef<Promise<void> | null>(null);

  // interactive = the user pressed the button. Without it we only finish a sign-in that already exists.
  async function signIn(interactive: boolean) {
    const liff = (window as Window & { liff?: Liff }).liff;
    if (!liff || !liffId) return setStatus("not-configured");
    try {
      setStatus("loading");
      initialized.current ??= liff.init({ liffId });
      await initialized.current;
      if (interactive) clearLoggedOut(localStorage);
      else if (isLoggedOut(localStorage)) {
        // The user chose to log out: forget the LINE login too and wait for the button.
        if (liff.isLoggedIn() && !liff.isInClient?.()) liff.logout();
        window.history.replaceState(null, "", "/login");
        return setStatus("logged-out");
      }
      if (!liff.isLoggedIn()) {
        if (!interactive) return setStatus("signed-out");
        // Stop instead of looping forever if LINE keeps sending us back signed out.
        if (!recordLoginAttempt(sessionStorage, Date.now())) return setStatus("loop");
        liff.login({ redirectUri: window.location.href });
        return;
      }
      setStatus("signing-in");
      const claims = liff.getDecodedIDToken?.();
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { Authorization: `Bearer ${liff.getIDToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: claims?.name }),
      });
      const result = await response.json();
      if (result.success) {
        clearLoginAttempts(sessionStorage);
        clearTokenRetried(sessionStorage);
        saveProfile({ displayName: result.user.displayName, role: result.user.role, pictureUrl: claims?.picture });
        router.replace(next);
        return;
      }
      const recovery = staleTokenRecovery(result.code, liff.isInClient?.() ?? false, tokenRetried(sessionStorage));
      if (recovery !== "none") {
        markTokenRetried(sessionStorage);
        if (recovery === "reload") window.location.reload();
        else { liff.logout(); liff.login({ redirectUri: window.location.href }); }
        return;
      }
      if (result.lineUserId) setLineUserId(result.lineUserId);
      setStatus(result.code === "PENDING_APPROVAL" ? "pending" : result.code === "FORBIDDEN" ? "forbidden"
        : result.code === "NOT_CONFIGURED" ? "not-configured" : "error");
    } catch {
      setStatus("error");
    }
  }

  return (
    <>
      {liffId && <Script src="https://static.line-scdn.net/liff/edge/2/sdk.js"
        onReady={() => { void signIn(false); }} onError={() => setStatus("error")} />}
      <LoginView status={status} lineUserId={lineUserId}
        onSignIn={() => { clearLoginAttempts(sessionStorage); clearTokenRetried(sessionStorage); void signIn(true); }} />
    </>
  );
}
