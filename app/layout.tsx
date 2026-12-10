import type { Metadata, Viewport } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { careName, hospitalName } from "@/lib/branding";
import "./globals.css";

export const metadata: Metadata = {
  title: `${careName} | ${hospitalName}`,
  description: `ระบบจัดการคลังเวชภัณฑ์สำหรับ${careName} โรงพยาบาลมหาวชิราลงกรณธัญบุรี`,
};

// viewport-fit=cover lets the bottom bar sit above the iPhone home indicator (safe-area insets).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2a7f86",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className="h-full antialiased">
      <body><AppShell>{children}</AppShell></body>
    </html>
  );
}
