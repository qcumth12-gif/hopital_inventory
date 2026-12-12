import Image from "next/image";
import { hospitalName } from "@/lib/branding";
import { HospitalFeatures } from "./HospitalFeatures";

/** Left side of the login page: identity, what the system does, slogan. */
export function HospitalBranding() {
  return (
    <aside className="login-hero">
      <div className="login-hero-top">
        <span className="login-hero-logo"><Image src="/mth-logo.png" width={60} height={60} alt="" priority /></span>
        <span className="login-hero-divider" aria-hidden="true" />
        <div>
          <strong>{hospitalName}</strong>
          <small>มุ่งสู่คุณภาพชีวิตที่ดีกว่า ด้วยการดูแลอย่างใส่ใจ</small>
        </div>
      </div>

      <div className="login-hero-body">
        <h2>ระบบคลัง<span className="login-highlight">เวชภัณฑ์</span></h2>
        <p>จัดการสต็อก รับเข้า และเบิกของ ได้ง่าย<br /><strong>รวดเร็ว และตรวจสอบได้</strong></p>
        <HospitalFeatures />
      </div>

      <p className="login-hero-quote">“ดูแลด้วยหัวใจ เพื่อสุขภาพที่ดีกว่า”</p>
      <span className="login-wave login-wave-a" aria-hidden="true" />
      <span className="login-wave login-wave-b" aria-hidden="true" />
    </aside>
  );
}
