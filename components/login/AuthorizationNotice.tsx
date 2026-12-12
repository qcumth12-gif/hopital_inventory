import { ShieldCheck } from "lucide-react";

export function AuthorizationNotice() {
  return (
    <p className="login-note">
      <span className="login-note-line" aria-hidden="true" />
      <ShieldCheck size={15} aria-hidden="true" /> <span>สำหรับเจ้าหน้าที่ที่ได้รับอนุญาตเท่านั้น</span>
      <span className="login-note-line" aria-hidden="true" />
    </p>
  );
}
