"use client";

import Image from "next/image";
import Script from "next/script";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { careName, hospitalName } from "@/lib/branding";
import { clearLoginAttempts, recordLoginAttempt } from "@/lib/login-guard";
import { saveProfile } from "./layout/LineProfile";

type Liff = {
  init(config: { liffId: string }): Promise<void>;
  isLoggedIn(): boolean;
  login(config?: { redirectUri?: string }): void;
  getIDToken(): string | null;
  getDecodedIDToken?: () => { name?: string; picture?: string } | null;
};

type Status = "loading" | "signing-in" | "pending" | "forbidden" | "error" | "not-configured" | "loop";

const liffId = process.env.NEXT_PUBLIC_LIFF_ID?.trim();

const statusText: Record<Status, string> = {
  loading: "กำลังเชื่อมต่อ LINE…",
  "signing-in": "กำลังเข้าสู่ระบบ…",
  pending: "บัญชีของคุณรอผู้ดูแลระบบอนุมัติ ส่ง LINE User ID ด้านล่างให้ผู้ดูแล แล้วกดลองอีกครั้ง",
  forbidden: "บัญชีนี้ไม่มีสิทธิ์ใช้งานระบบ",
  error: "เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง",
  loop: "เข้าสู่ระบบกับ LINE แล้วแต่ระบบยังไม่ได้รับสถานะล็อกอินกลับมา ให้ผู้ดูแลตรวจว่า Endpoint URL ของ LIFF เป็นที่อยู่ของหน้านี้ (…/login) แล้วลองใหม่",
  "not-configured": "ยังไม่ได้ตั้งค่าการเข้าสู่ระบบ (NEXT_PUBLIC_LIFF_ID / SESSION_SECRET)",
};

// Only same-site paths, so a crafted ?next= cannot send the user elsewhere.
function safeNext(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/login") ? value : "/";
}

export function LoginScreen() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [status, setStatus] = useState<Status>(liffId ? "loading" : "not-configured");
  const [lineUserId, setLineUserId] = useState("");

  async function signIn() {
    const liff = (window as Window & { liff?: Liff }).liff;
    if (!liff || !liffId) return setStatus("not-configured");
    try {
      setStatus("loading");
      await liff.init({ liffId });
      if (!liff.isLoggedIn()) {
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
        saveProfile({ displayName: result.user.displayName, role: result.user.role, pictureUrl: claims?.picture });
        router.replace(next);
        return;
      }
      if (result.lineUserId) setLineUserId(result.lineUserId);
      setStatus(result.code === "PENDING_APPROVAL" ? "pending" : result.code === "FORBIDDEN" ? "forbidden"
        : result.code === "NOT_CONFIGURED" ? "not-configured" : "error");
    } catch {
      setStatus("error");
    }
  }

  const working = status === "loading" || status === "signing-in";
  return (
    <main className="login-screen">
      {liffId && <Script src="https://static.line-scdn.net/liff/edge/2/sdk.js"
        onReady={() => { void signIn(); }} onError={() => setStatus("error")} />}
      <section className="login-card">
        <Image src="/mth-logo.png" width={72} height={72} alt="" className="login-logo" priority />
        <h1>{careName}</h1>
        <p className="login-sub">{hospitalName}</p>
        <p className={working ? "login-status" : "login-status login-status-alert"} role={working ? "status" : "alert"}>
          {working && <span className="login-spinner" aria-hidden="true" />}
          {statusText[status]}
        </p>
        {lineUserId && <p className="login-id"><code>{lineUserId}</code></p>}
        {!working && status !== "not-configured" && (
          <button type="button" className="button primary login-button" onClick={() => { clearLoginAttempts(sessionStorage); void signIn(); }}>
            {status === "pending" ? "ตรวจสอบสถานะอีกครั้ง" : "เข้าสู่ระบบด้วย LINE"}
          </button>
        )}
      </section>
    </main>
  );
}
