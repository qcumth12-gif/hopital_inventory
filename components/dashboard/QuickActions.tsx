import Link from "next/link";
import { Boxes, ClipboardList, History, PackageCheck, PackageMinus, ScanLine, Zap, type LucideIcon } from "lucide-react";
import { Card } from "./Card";

export function QuickActions({ isAdmin }: { isAdmin: boolean }) {
  // Only pages that exist; reports and settings are added when those pages are built.
  const links: { href: string; label: string; icon: LucideIcon }[] = [
    { href: "/checkout", label: "เบิกของ", icon: PackageMinus },
    { href: "/scan", label: "สแกนบาร์โค้ด", icon: ScanLine },
    { href: "/stock", label: "ยอดคงเหลือ", icon: Boxes },
    ...(isAdmin ? [
      { href: "/admin/receive", label: "รับเข้าคลัง", icon: PackageCheck },
      { href: "/admin/products", label: "จัดการสินค้า", icon: ClipboardList },
      { href: "/admin/transactions", label: "ประวัติ", icon: History },
    ] : []),
  ];
  return (
    <Card title="ทางลัด" icon={Zap} className="ov-shortcuts">
      <div className="shortcut-grid">
        {links.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="shortcut"><Icon size={26} aria-hidden="true" /><span>{label}</span></Link>
        ))}
      </div>
    </Card>
  );
}
