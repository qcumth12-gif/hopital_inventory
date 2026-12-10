# ระบบคลังเวชภัณฑ์ MTH

ระบบคลัง MAIN ใช้ LINE LIFF ตรวจตัวตน และ Supabase เก็บข้อมูล (Postgres) กับรูปสินค้าและป้ายบาร์โค้ด (Storage แบบ private)

เบราว์เซอร์ไม่ได้คุยกับ Supabase โดยตรง ทุกคำขอผ่าน `/api/warehouse` ซึ่งตรวจ LINE ID token ก่อน แล้วจึงใช้ service role key ฝั่งเซิร์ฟเวอร์อ่านเขียนข้อมูล ตารางทุกตารางเปิด RLS โดยไม่มี policy คีย์ anon จึงอ่านอะไรไม่ได้

## ตั้งค่า Supabase

1. สร้างโปรเจกต์ใน Supabase แล้วผูกกับโฟลเดอร์นี้และสร้างตาราง ฟังก์ชัน และ bucket จาก `supabase/migrations/`

   ```sh
   supabase login
   supabase link --project-ref <project-ref>
   supabase db push
   ```

   หรือคัดลอกไฟล์ใน `supabase/migrations/` ไปรันใน SQL Editor ก็ได้
2. คัดลอก Project URL และ `service_role` key จาก Project Settings → API มาใส่ `.env.local` (ห้ามใช้ชื่อขึ้นต้นด้วย `NEXT_PUBLIC_` และห้ามส่งคีย์นี้ไปฝั่งเบราว์เซอร์)
3. ผู้ดูแลคนแรก: เปิดเว็บผ่าน LIFF หนึ่งครั้ง ระบบจะสร้างบัญชีรออนุมัติ จากนั้นรันใน SQL Editor

   ```sql
   update warehouse_users set role = 'ADMIN', active = true where line_user_id = 'U...';
   ```

   ใช้ปุ่ม **ดู LINE User ID ของฉัน** เพื่อดูค่า `U...` (ไม่ต้องทำขั้นนี้ถ้าย้ายข้อมูลผู้ใช้มาจาก Google Sheets)

## ตั้งค่า Next.js และ LIFF

ตั้ง Endpoint URL ของ LIFF เป็น HTTPS ของเว็บนี้ และเปิด scope `openid` กับ `profile` ใน LINE Developers

```dotenv
NEXT_PUBLIC_LIFF_ID=
LINE_CHANNEL_ID=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SESSION_SECRET=
```

`SESSION_SECRET` คือรหัสลับยาวอย่างน้อย 32 ตัวอักษร ใช้เซ็น cookie หลังเข้าสู่ระบบ สร้างได้ด้วย `openssl rand -base64 48` (เปลี่ยนค่านี้เมื่อไรทุกคนต้องเข้าสู่ระบบใหม่)

การเข้าสู่ระบบ: หน้า `/login` ใช้ LIFF ตรวจตัวตนกับ LINE ครั้งเดียว แล้วเซิร์ฟเวอร์ออก cookie อายุ 8 ชั่วโมง คำขอหลังจากนั้นไม่ต้องติดต่อ LINE อีก แต่ยังตรวจสิทธิ์และสถานะผู้ใช้จากฐานข้อมูลทุกครั้ง ตั้ง Endpoint URL ของ LIFF ให้ครอบคลุม `/login` ด้วย

`LINE_CHANNEL_ID` คือ ID ของช่อง LINE Login ที่สร้าง LIFF

## ย้ายข้อมูลเดิมจาก Google Sheets และ Drive

ทำครั้งเดียวตอนย้ายระบบ ควรหยุดการใช้งานระหว่างย้ายเพื่อไม่ให้มีรายการใหม่เข้าชีตหลัง export

1. วางโค้ด `apps-script/Code.gs` ฉบับล่าสุดใน Apps Script แล้ว Deploy เวอร์ชันใหม่ของ Web app เดิม (เพิ่ม action `exportSnapshot` และ `exportFile` แบบอ่านอย่างเดียว ใช้ `INVENTORY_API_SECRET` เดิม)
2. ใส่ `APPS_SCRIPT_ENDPOINT` และ `APPS_SCRIPT_SIGNING_SECRET` ใน `.env.local` คู่กับค่า Supabase
3. ตรวจข้อมูลก่อน แล้วจึงย้ายจริง สคริปต์จะไม่เขียนถ้าตารางใน Supabase มีข้อมูลอยู่แล้ว

   ```sh
   node --env-file=.env.local scripts/migrate-sheets-to-supabase.mjs --dry-run
   node --env-file=.env.local scripts/migrate-sheets-to-supabase.mjs
   ```

ยอดคงเหลือของสินค้าคำนวณจาก `balanceAfter` ของรายการล่าสุดในแท็บ Transactions เหมือนระบบเดิม หลังย้ายเสร็จและตรวจแล้ว ลบ `APPS_SCRIPT_*` ออกจาก `.env.local` และเก็บชีตไว้เป็นสำเนาอ่านอย่างเดียวได้

```sh
npm install
npm run dev
```

## ใช้งาน

- `/admin/users` จัดการบัญชีและสิทธิ์ผู้ใช้
- `/admin/products` เพิ่มสินค้า เปิดรายละเอียดสินค้าเพื่ออัปโหลดรูป ผูกบาร์โค้ดเดิม หรือสร้างป้าย Code 128 แบบ PNG และปิดใช้งานสินค้าเมื่อยอดเป็นศูนย์
- `/admin/receive` บันทึกการรับเข้าสินค้าทีละ SKU
- `/admin/transactions` ตรวจประวัติรับเข้า
- `/stock` ดูยอดคงเหลือและรูปสินค้า
- `/scan` ค้นหาสินค้าด้วยรหัสจากเครื่องอ่านแบบคีย์บอร์ดหรือกรอกเอง

การเบิกออกและตรวจนับยังไม่เปิดใช้

```sh
npm test
npm run lint
npm run build
```
# hospital_inventory
