import Image from "next/image";
import { LineProfile } from "./LineProfile";
import Link from "next/link";
import { MobileNav, SideNav } from "./SideNav";
import { TopBar } from "./TopBar";
import type { ReactNode } from "react";
import { careName, hospitalName } from "@/lib/branding";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <aside className="sidebar">
        <Link href="/" className="brand">
          <Image src="/mth-logo.png" className="brand-mark" width={48} height={48} alt="" />
          <span><strong>{hospitalName}</strong><small>{careName}</small></span>
        </Link>

        <SideNav />

      </aside>

      <div className="app-column">
        <header className="topbar">
          <Link href="/" className="mobile-brand">
            <Image src="/mth-logo.png" className="brand-mark" width={48} height={48} alt="" />
            <span><strong>{hospitalName}</strong><small>{careName}</small></span>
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
