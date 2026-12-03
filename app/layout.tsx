import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { careName, hospitalName } from "@/lib/branding";
import "./globals.css";

export const metadata: Metadata = {
  title: `${careName} | ${hospitalName}`,
  description: `ระบบจัดการคลังเวชภัณฑ์สำหรับ${careName} โรงพยาบาลมหาวชิราลงกรณธัญบุรี`,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className="h-full antialiased">
      <body><AppShell>{children}</AppShell></body>
    </html>
  );
}
