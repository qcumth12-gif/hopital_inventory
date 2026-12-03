import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";

export default function Page() {
  return <>
    <PageHeader title="ตรวจนับสต็อก" description="หน้านี้ยังไม่เปิดใช้กับระบบคลังจริง" />
    <Link href="/stock" className="button ghost">กลับไปดูยอดคงเหลือ</Link>
  </>;
}
