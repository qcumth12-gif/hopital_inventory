import type { Metadata, Viewport } from "next";
import { Anuphan, Mitr } from "next/font/google";
import { AppShell } from "@/components/layout/AppShell";
import { careName, hospitalName } from "@/lib/branding";
import "./globals.css";

// Anuphan for text, Mitr for headings and the hospital name; self-hosted by next/font (no request to Google at runtime).
const anuphan = Anuphan({ subsets: ["thai", "latin"], display: "swap", variable: "--font-body" });
const mitr = Mitr({ subsets: ["thai", "latin"], weight: ["400", "500", "600"], display: "swap", variable: "--font-heading" });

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
    <html lang="th" className={`${anuphan.variable} ${mitr.variable} h-full antialiased`}>
      <body><AppShell>{children}</AppShell></body>
    </html>
  );
}
