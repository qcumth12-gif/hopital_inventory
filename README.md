# ระบบคลังเวชภัณฑ์ MTH

ระบบคลัง MAIN ใช้ LINE LIFF ตรวจตัวตน, Google Sheets เก็บรายการคลัง และ Google Drive เก็บรูปสินค้าและป้ายบาร์โค้ดแบบส่วนตัว

## ตั้งค่า Google Sheets และ Drive

1. เปิดชีตคลัง แล้วไปที่ Extensions → Apps Script วางโค้ดจาก `apps-script/Code.gs` และรัน `setupInventory` เพื่อสร้างแท็บ `Users`, `Products`, `Transactions`, `Barcodes` และ `ProductPhotos` ฟังก์ชันจะตรวจหัวตารางเดิมก่อนใช้งาน
2. ตั้ง Script Property `INVENTORY_DRIVE_PARENT_FOLDER_ID` เป็น ID ของโฟลเดอร์หลักใน Drive แล้วรัน `setupInventoryDriveFolders` ด้วยบัญชีที่มีสิทธิ์แก้ไขโฟลเดอร์ สคริปต์จะตั้ง ID ของโฟลเดอร์รูปสินค้าและป้ายบาร์โค้ด
3. เพิ่ม Script Properties ได้แก่ `INVENTORY_API_SECRET` (คีย์สุ่มยาว), `INVENTORY_PHOTO_FOLDER_ID` และ `INVENTORY_BARCODE_FOLDER_ID`
4. Deploy Apps Script เป็น Web app ให้ทำงานในนามผู้ Deploy และให้เซิร์ฟเวอร์ Next.js เรียก URL `/exec` ได้ การอ่านและเขียนข้อมูลต้องผ่านคีย์ฝั่งเซิร์ฟเวอร์และบทบาทในแท็บ Users
5. ตั้งค่าโปรเจกต์ด้วย `.env.local` ตามด้านล่าง เปิดเว็บผ่าน LIFF แล้วใช้ปุ่ม **ดู LINE User ID ของฉัน** จากบัญชีผู้ดูแลคนแรก เพิ่มค่านั้นเป็น Script Property `INVENTORY_FIRST_ADMIN_LINE_ID` จากนั้นรัน `setupFirstInventoryAdmin` หนึ่งครั้งและเปิดเว็บใหม่

## ตั้งค่า Next.js และ LIFF

ตั้ง Endpoint URL ของ LIFF เป็น HTTPS ของเว็บนี้ และเปิด scope `openid` กับ `profile` ใน LINE Developers

```dotenv
NEXT_PUBLIC_LIFF_ID=
LINE_CHANNEL_ID=
APPS_SCRIPT_ENDPOINT=
APPS_SCRIPT_SIGNING_SECRET=
```

`LINE_CHANNEL_ID` คือ ID ของช่อง LINE Login ที่สร้าง LIFF ส่วน `APPS_SCRIPT_SIGNING_SECRET` ต้องตรงกับ `INVENTORY_API_SECRET` และอยู่ฝั่งเซิร์ฟเวอร์เท่านั้น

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
