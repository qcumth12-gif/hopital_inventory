import Image from "next/image";
import { LineProfile } from "./LineProfile";
import Link from "next/link";
import { HeartHandshake } from "lucide-react";
import { MobileNav, SideNav } from "./SideNav";
import { TopBar } from "./TopBar";
import type { ReactNode } from "react";
import { careNameEn, careNameTh, hospitalName } from "@/lib/branding";
import { PoweredBy } from "../PoweredBy";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <aside className="sidebar">
        <Link href="/" className="brand">
          <Image src="/mth-logo.png" className="brand-mark" width={48} height={48} alt="" />
          <span className="brand-text"><strong>{hospitalName}</strong><small>{careNameTh}</small><small className="brand-en">{careNameEn}</small></span>
        </Link>

        <SideNav />

        <div className="sidebar-card" aria-hidden="true">
          <HeartHandshake size={34} />
          <p>ร่วมดูแลด้วยหัวใจ<br />เพื่อคุณภาพชีวิตที่ดีกว่า</p>
        </div>
        <PoweredBy className="sidebar-powered" />

      </aside>

      <div className="app-column">
        <header className="topbar">
          <Link href="/" className="mobile-brand">
            <Image src="/mth-logo.png" className="brand-mark" width={48} height={48} alt="" />
            <span className="brand-text"><strong>{hospitalName}</strong><small>{careNameTh}</small><small className="brand-en">{careNameEn}</small></span>
          </Link>
          <TopBar />
          <LineProfile />
        </header>
        <main className="page-container">{children}</main>
      </div>

      <MobileNav />
    </div>
  );
}
