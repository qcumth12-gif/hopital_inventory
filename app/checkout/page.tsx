import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";

export default function Page() {
  return <>
    <PageHeader title="ยืนยันการเบิก" description="หน้านี้ยังไม่เปิดใช้กับระบบคลังจริง" />
    <Link href="/stock" className="button ghost">กลับไปดูยอดคงเหลือ</Link>
  </>;
}
