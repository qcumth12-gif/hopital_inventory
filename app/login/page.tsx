import { Suspense } from "react";
import { LoginScreen } from "@/components/LoginScreen";

export const metadata = { title: "เข้าสู่ระบบ" };

export default function LoginPage() {
  return <Suspense><LoginScreen /></Suspense>;
}
