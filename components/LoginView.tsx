"use client";

import { BriefcaseMedical, Check, CircleAlert, Clock, Copy, Heart } from "lucide-react";
import { useState } from "react";
import { hospitalName } from "@/lib/branding";
import { PoweredBy } from "./PoweredBy";
import { HospitalBranding } from "./login/HospitalBranding";
import { LineLoginButton } from "./login/LineLoginButton";
import { AuthorizationNotice } from "./login/AuthorizationNotice";

export type LoginStatus = "loading" | "signed-out" | "logged-out" | "signing-in" | "pending" | "forbidden" | "error" | "not-configured" | "loop";

const MESSAGES: Record<LoginStatus, string> = {
  loading: "กำลังเชื่อมต่อ LINE…",
  "logged-out": "ออกจากระบบเรียบร้อยแล้ว กดปุ่มด้านล่างเพื่อเข้าสู่ระบบอีกครั้ง",
  "signed-out": "กดปุ่มด้านล่างเพื่อเข้าสู่ระบบด้วยบัญชี LINE ของคุณ",
  "signing-in": "กำลังเข้าสู่ระบบ…",
  pending: "บัญชีของคุณรอผู้ดูแลระบบอนุมัติ ส่ง LINE User ID ด้านล่างให้ผู้ดูแล แล้วกดตรวจสอบอีกครั้ง",
  forbidden: "บัญชีนี้ไม่มีสิทธิ์ใช้งานระบบ กรุณาติดต่อผู้ดูแลระบบ",
  error: "เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง",
  loop: "เข้าสู่ระบบกับ LINE แล้วแต่ระบบยังไม่ได้รับสถานะล็อกอินกลับมา ให้ผู้ดูแลตรวจว่า Endpoint URL ของ LIFF เป็นที่อยู่ของหน้านี้ (…/login) แล้วลองใหม่",
  "not-configured": "ยังไม่ได้ตั้งค่าการเข้าสู่ระบบ (NEXT_PUBLIC_LIFF_ID / SESSION_SECRET)",
};

function CopyId({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The ID stays selectable on screen.
    }
  }
  return (
    <div className="login-id">
      <code>{value}</code>
      <button type="button" onClick={() => void copy()}>
        {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
        {copied ? "คัดลอกแล้ว" : "คัดลอก"}
      </button>
    </div>
  );
}

export function LoginView({ status, lineUserId, onSignIn }: { status: LoginStatus; lineUserId: string; onSignIn(): void }) {
  return (
    <main className="login-page">
      <HospitalBranding />
      <section className="login-panel">
        <span className="login-dots" aria-hidden="true" />
        <span className="login-blob" aria-hidden="true" />
        <LoginCard status={status} lineUserId={lineUserId} onSignIn={onSignIn} />
        <footer className="login-footer"><Heart size={16} aria-hidden="true" /> {hospitalName}</footer>
        <PoweredBy className="login-powered" />
      </section>
    </main>
  );
}

/** The sign-in card: status message, LINE button, who may use it. */
function LoginCard({ status, lineUserId, onSignIn }: { status: LoginStatus; lineUserId: string; onSignIn(): void }) {
  const working = status === "loading" || status === "signing-in";
  const Icon = status === "pending" ? Clock : CircleAlert;
  return (
    <div className="login-card">
      <div className="login-card-icon" aria-hidden="true"><span><BriefcaseMedical size={40} strokeWidth={1.8} /></span></div>
      <h1>เข้าสู่ระบบ</h1>
      <p className="login-sub">ใช้บัญชี LINE ของคุณเพื่อเข้าใช้งานระบบคลังเวชภัณฑ์</p>

      {working ? (
        <p className="login-working" role="status"><span className="login-spinner" aria-hidden="true" />{MESSAGES[status]}</p>
      ) : status === "signed-out" || status === "logged-out" ? (
        <p className="login-info" role="status"><span className="login-info-badge" aria-hidden="true">LINE</span><span>{MESSAGES[status]}</span></p>
      ) : (
        <p className={`login-alert ${status === "pending" ? "is-pending" : ""}`} role="alert">
          <Icon size={18} aria-hidden="true" /><span>{MESSAGES[status]}</span>
        </p>
      )}
      {lineUserId && <CopyId value={lineUserId} />}

      {!working && status !== "not-configured" && (
        <LineLoginButton label={status === "pending" ? "ตรวจสอบสถานะอีกครั้ง" : "เข้าสู่ระบบด้วย LINE"} onClick={onSignIn} />
      )}
      <AuthorizationNotice />
    </div>
  );
}
