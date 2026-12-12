import { Bell, Boxes, ScanLine } from "lucide-react";

const FEATURES = [
  { icon: ScanLine, text: "สแกนบาร์โค้ดค้นหาสินค้า" },
  { icon: Boxes, text: "รับเข้าและเบิกของจากคลังได้ทันที" },
  { icon: Bell, text: "แจ้งเตือนสินค้ากำลังหมดอัตโนมัติ" },
];

export function HospitalFeatures() {
  return (
    <ul className="login-features" aria-label="ความสามารถของระบบ">
      {FEATURES.map(({ icon: Icon, text }) => (
        <li key={text}><span><Icon size={20} aria-hidden="true" /></span>{text}</li>
      ))}
    </ul>
  );
}
