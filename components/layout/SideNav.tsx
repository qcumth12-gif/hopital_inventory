"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { poweredBy } from "@/lib/branding";
import { useEffect, useState, type CSSProperties } from "react";
import {
  Boxes, ClipboardCheck, History, LayoutDashboard, Menu, PackageCheck, PackageMinus, PackagePlus, PanelLeftClose, PanelLeftOpen,
  ScanLine, ShieldCheck, Users, X, type LucideIcon,
} from "lucide-react";

type NavItem = { href: string; label: string; icon: LucideIcon };

export const staffNav: NavItem[] = [
  { href: "/", label: "ภาพรวม", icon: LayoutDashboard },
  { href: "/scan", label: "ค้นหาบาร์โค้ด", icon: ScanLine },
  { href: "/stock", label: "สต็อก", icon: Boxes },
  { href: "/checkout", label: "เบิกของ", icon: PackageMinus },
  { href: "/receive", label: "รับเข้าคลัง", icon: PackageCheck },
  { href: "/admin/products", label: "เพิ่มสินค้า", icon: PackagePlus },
];

export const adminNav: NavItem[] = [
  { href: "/admin", label: "ศูนย์ควบคุม", icon: ShieldCheck },
  { href: "/admin/transactions", label: "ประวัติรับ-เบิก", icon: History },
  { href: "/admin/withdrawals", label: "ตรวจการเบิก", icon: ClipboardCheck },
  { href: "/admin/users", label: "จัดการผู้ใช้", icon: Users },
];

/** Route → label, shared with the top bar breadcrumb. */
export const NAV_LABELS: Record<string, string> = Object.fromEntries(
  [...staffNav, ...adminNav, { href: "/admin/stock-count", label: "ตรวจนับสต็อก" }, { href: "/admin/receive", label: "รับเข้าคลัง" }, { href: "/history", label: "ประวัติ" }]
    .map(({ href, label }) => [href, label]),
);

function isActive(pathname: string, href: string) {
  if (href === "/" || href === "/admin") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Role from the profile the login page saved; undefined until known, so admin links never flash for staff. */
export function useRole(): "ADMIN" | "STAFF" | undefined {
  const [role, setRole] = useState<"ADMIN" | "STAFF">();
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("wh_profile") ?? "null");
      if (saved?.role === "ADMIN" || saved?.role === "STAFF") queueMicrotask(() => setRole(saved.role));
    } catch {
      // ignore
    }
    function onUser(event: Event) {
      const next = (event as CustomEvent<{ role?: string }>).detail?.role;
      if (next === "ADMIN" || next === "STAFF") setRole(next);
    }
    window.addEventListener("warehouse-user-loaded", onUser);
    return () => window.removeEventListener("warehouse-user-loaded", onUser);
  }, []);
  return role;
}

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const Icon = item.icon;
  const active = isActive(pathname, item.href);
  return (
    <Link href={item.href} title={item.label} aria-current={active ? "page" : undefined} className={active ? "is-active" : undefined}>
      <Icon size={19} aria-hidden="true" /><span className="nav-label">{item.label}</span>
    </Link>
  );
}

export function SideNav() {
  const pathname = usePathname();
  const role = useRole();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem("wh_sidebar") === "collapsed") queueMicrotask(() => setCollapsed(true));
    } catch {
      // ignore
    }
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("sidebar-collapsed", collapsed);
  }, [collapsed]);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem("wh_sidebar", next ? "collapsed" : "open");
    } catch {
      // ignore
    }
  }

  return (
    <nav aria-label="เมนูหลัก" className="nav-stack">
      <p className="nav-group">งานประจำวัน</p>
      {staffNav.map((item) => <NavLink key={item.href} item={item} pathname={pathname} />)}
      {role === "ADMIN" && <>
        <p className="nav-group">ผู้ดูแลระบบ</p>
        {adminNav.map((item) => <NavLink key={item.href} item={item} pathname={pathname} />)}
      </>}
      <button type="button" className="nav-collapse" onClick={toggle}
        aria-label={collapsed ? "ขยายเมนู" : "ย่อเมนู"} aria-pressed={collapsed}>
        {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        <span className="nav-label">ย่อเมนู</span>
      </button>
    </nav>
  );
}

/** Bottom bar on phones: the daily pages, plus "เมนู" opening every page (add product, admin ones). */
export function MobileNav() {
  const pathname = usePathname();
  const role = useRole();
  const [open, setOpen] = useState(false);
  const items: NavItem[] = [
    { href: "/", label: "ภาพรวม", icon: LayoutDashboard },
    { href: "/scan", label: "สแกน", icon: ScanLine },
    { href: "/stock", label: "สต็อก", icon: Boxes },
    { href: "/checkout", label: "เบิก", icon: PackageMinus },
    { href: "/receive", label: "รับ", icon: PackageCheck },
  ];
  const inBar = items.some(({ href }) => isActive(pathname, href));
  // Slot the glass pill sits under: the open page's button, or "เมนู" (last) for other pages or while open.
  const barIndex = items.findIndex(({ href }) => isActive(pathname, href));
  const pillIndex = open || barIndex < 0 ? items.length : barIndex;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const tile = (item: NavItem) => {
    const Icon = item.icon;
    const active = isActive(pathname, item.href);
    return (
      <Link key={item.href} href={item.href} onClick={() => setOpen(false)}
        aria-current={active ? "page" : undefined} className={active ? "is-active" : undefined}>
        <Icon size={22} aria-hidden="true" /><span>{item.label}</span>
      </Link>
    );
  };

  return (
    <>
      <nav className="mobile-nav" aria-label="เมนูมือถือ" style={{ "--pill": pillIndex, "--slots": items.length + 1 } as CSSProperties}>
        {/* The key replays the squish each time the pill moves to another slot. */}
        <span className="mobile-nav-pill" aria-hidden="true"><span key={pillIndex} /></span>
        {items.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} className={active ? "is-active" : undefined}>
              <Icon size={21} aria-hidden="true" /><span>{label}</span>
            </Link>
          );
        })}
        <button type="button" className={!inBar ? "is-active" : undefined} aria-expanded={open} aria-haspopup="dialog"
          onClick={() => setOpen((v) => !v)}>
          <Menu size={21} aria-hidden="true" /><span>เมนู</span>
        </button>
      </nav>
      {open && (
        <div className="mobile-menu" role="dialog" aria-modal="true" aria-label="เมนูทั้งหมด" onClick={() => setOpen(false)}>
          <div className="mobile-menu-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-menu-head">
              <strong>เมนูทั้งหมด</strong>
              <button type="button" aria-label="ปิดเมนู" onClick={() => setOpen(false)}><X size={20} /></button>
            </div>
            {/* Pages already on the bottom bar are left out. */}
            <p className="nav-group">งานประจำวัน</p>
            <div className="mobile-menu-grid">{staffNav.filter(({ href }) => !items.some((item) => item.href === href)).map(tile)}</div>
            {role === "ADMIN" && <>
              <p className="nav-group">ผู้ดูแลระบบ</p>
              <div className="mobile-menu-grid">{adminNav.map(tile)}</div>
            </>}
            <p className="powered-by">{poweredBy}</p>
          </div>
        </div>
      )}
    </>
  );
}
