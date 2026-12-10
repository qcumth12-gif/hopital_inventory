"use client";

import Image from "next/image";
import { Bell, Check, CircleAlert, Clock, Copy, MessageCircle, ScanLine, ShieldCheck, Boxes } from "lucide-react";
import { useState } from "react";
import { careName, hospitalName } from "@/lib/branding";

export type LoginStatus = "loading" | "signed-out" | "logged-out" | "signing-in" | "pending" | "forbidden" | "error" | "not-configured" | "loop";

const MESSAGES: Record<LoginStatus, string> = {
  loading: "กำลังเชื่อมต่อ LINE…",
  "logged-out": "ออกจากระบบเรียบร้อยแล้ว กดปุ่มด้านล่างเมื่อต้องการเข้าสู่ระบบอีกครั้ง",
  "signed-out": "กดปุ่มด้านล่างเพื่อเข้าสู่ระบบด้วยบัญชี LINE ของคุณ",
  "signing-in": "กำลังเข้าสู่ระบบ…",
  pending: "บัญชีของคุณรอผู้ดูแลระบบอนุมัติ ส่ง LINE User ID ด้านล่างให้ผู้ดูแล แล้วกดตรวจสอบอีกครั้ง",
  forbidden: "บัญชีนี้ไม่มีสิทธิ์ใช้งานระบบ กรุณาติดต่อผู้ดูแลระบบ",
  error: "เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง",
  loop: "เข้าสู่ระบบกับ LINE แล้วแต่ระบบยังไม่ได้รับสถานะล็อกอินกลับมา ให้ผู้ดูแลตรวจว่า Endpoint URL ของ LIFF เป็นที่อยู่ของหน้านี้ (…/login) แล้วลองใหม่",
  "not-configured": "ยังไม่ได้ตั้งค่าการเข้าสู่ระบบ (NEXT_PUBLIC_LIFF_ID / SESSION_SECRET)",
};

const FEATURES = [
  { icon: ScanLine, text: "สแกนบาร์โค้ดค้นหาสินค้า" },
  { icon: Boxes, text: "รับเข้าและเบิกของจากคลังได้ทันที" },
  { icon: Bell, text: "แจ้งเตือนสินค้าใกล้หมดอัตโนมัติ" },
];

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
  const working = status === "loading" || status === "signing-in";
  const Icon = status === "pending" ? Clock : CircleAlert;
  return (
    <main className="login-page">
      <aside className="login-hero">
        <div className="login-hero-top">
          <Image src="/mth-logo.png" width={56} height={56} alt="" className="login-hero-logo" priority />
          <div><strong>{hospitalName}</strong><small>{careName}</small></div>
        </div>
        <div className="login-hero-body">
          <h2>ระบบคลังเวชภัณฑ์</h2>
          <p>จัดการสต็อก รับเข้า และเบิกของ ได้ง่าย รวดเร็ว และตรวจสอบได้</p>
          <ul>
            {FEATURES.map(({ icon: FeatureIcon, text }) => (
              <li key={text}><span><FeatureIcon size={18} aria-hidden="true" /></span>{text}</li>
            ))}
          </ul>
        </div>
        <p className="login-hero-quote">“ดูแลด้วยหัวใจ เพื่อสุขภาพที่ดีกว่า”</p>
      </aside>

      <section className="login-panel">
        <div className="login-card">
          <h1>เข้าสู่ระบบ</h1>
          <p className="login-sub">ใช้บัญชี LINE ของคุณเพื่อเข้าใช้งานระบบคลังเวชภัณฑ์</p>

          {working ? (
            <p className="login-working" role="status"><span className="login-spinner" aria-hidden="true" />{MESSAGES[status]}</p>
          ) : status === "signed-out" || status === "logged-out" ? (
            <p className="login-info" role="status">{MESSAGES[status]}</p>
          ) : (
            <p className={`login-alert ${status === "pending" ? "is-pending" : ""}`} role="alert">
              <Icon size={18} aria-hidden="true" /><span>{MESSAGES[status]}</span>
            </p>
          )}
          {lineUserId && <CopyId value={lineUserId} />}

          {!working && status !== "not-configured" && (
            <button type="button" className="login-line-button" onClick={onSignIn}>
              <MessageCircle size={20} aria-hidden="true" />
              {status === "pending" ? "ตรวจสอบสถานะอีกครั้ง" : "เข้าสู่ระบบด้วย LINE"}
            </button>
          )}
          <p className="login-note"><ShieldCheck size={15} aria-hidden="true" /> สำหรับเจ้าหน้าที่ที่ได้รับอนุมัติเท่านั้น</p>
        </div>
        <p className="login-footer">{hospitalName}</p>
      </section>
    </main>
  );
}
