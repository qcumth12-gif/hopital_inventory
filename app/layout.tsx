import type { Metadata, Viewport } from "next";
import { Sarabun } from "next/font/google";
import { AppShell } from "@/components/layout/AppShell";
import { careName, hospitalName } from "@/lib/branding";
import "./globals.css";

// Sarabun (the web version of TH Sarabun New), self-hosted by next/font: no request to Google at runtime.
const sarabun = Sarabun({
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-sarabun",
});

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
    <html lang="th" className={`${sarabun.variable} h-full antialiased`}>
      <body><AppShell>{children}</AppShell></body>
    </html>
  );
}
