import Image from "next/image";
import { LineProfile } from "./LineProfile";
import Link from "next/link";
import {
  Boxes,
  ClipboardList,
  History,
  LayoutDashboard,
  PackageCheck,
  PackageMinus,
  ScanLine,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";
import { careName, hospitalName } from "@/lib/branding";

const staffNav = [
  { href: "/", label: "ภาพรวม", icon: LayoutDashboard },
  { href: "/scan", label: "ค้นหาบาร์โค้ด", icon: ScanLine },
  { href: "/stock", label: "สต็อก", icon: Boxes },
  { href: "/checkout", label: "เบิกของ", icon: PackageMinus },
];

const adminNav = [
  { href: "/admin", label: "ศูนย์ควบคุม", icon: ShieldCheck },
  { href: "/admin/products", label: "สินค้า", icon: ClipboardList },
  { href: "/admin/receive", label: "รับเข้าคลัง", icon: PackageCheck },
  { href: "/admin/transactions", label: "ประวัติรับเข้า", icon: History },
  { href: "/admin/users", label: "จัดการผู้ใช้", icon: Users },
];

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <aside className="sidebar">
        <Link href="/" className="brand">
          <Image src="/mth-logo.png" className="brand-mark" width={48} height={48} alt="" />
          <span><strong>{hospitalName}</strong><small>{careName}</small></span>
        </Link>

        <nav aria-label="เมนูหลัก" className="nav-stack">
          <p>งานประจำวัน</p>
          {staffNav.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href}><Icon size={19} />{label}</Link>
          ))}
          <p>ผู้ดูแลระบบ</p>
          {adminNav.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href}><Icon size={19} />{label}</Link>
          ))}
        </nav>

      </aside>

      <div className="app-column">
        <header className="topbar">
          <Link href="/" className="mobile-brand">
            <Image src="/mth-logo.png" className="brand-mark" width={48} height={48} alt="" />
            <span><strong>{hospitalName}</strong><small>{careName}</small></span>
          </Link>
          <LineProfile />
        </header>
        <main className="page-container">{children}</main>
      </div>

      <nav className="mobile-nav" aria-label="เมนูมือถือ">
        {staffNav.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href}><Icon size={21} /><span>{label}</span></Link>
        ))}
      </nav>
    </div>
  );
}
