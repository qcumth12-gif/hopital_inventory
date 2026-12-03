# วิธีทดสอบระบบแยกตาม Phase

## Phase 1 — Foundation

1. รัน `npm install` และ `npm run dev`.
2. เปิด `http://localhost:3000` ที่ความกว้าง desktop และ mobile.
3. ตรวจว่า desktop มี sidebar, mobile มี bottom navigation และข้อความภาษาไทยแสดงถูกต้อง.
4. รัน `npm test -- tests/app-shell.test.tsx`.

ผลที่คาดหวัง: navigation หลักครบ, ไม่มี horizontal overflow ที่ 375px และ test ผ่าน.

## Phase 2 — Mock domain และ API

1. รัน `npm test -- tests/inventory.test.ts`.
2. เปิด `/api/barcode?code=0880123456789`; ต้องได้ `MED-001` และ barcode ยังมีเลขศูนย์นำหน้า.
3. เปิด `/api/products`, `/api/stock`, `/api/dashboard`, และ `/api/transactions`.
4. POST `/api/checkout` ด้วย request ID และ payload เดิมสองครั้ง; ต้องไม่ตัดซ้ำ.

ผลที่คาดหวัง: 20 SKU และกฎ atomic cart, idempotency, lot blocking ผ่าน.

## Phase 3 — Staff workflow

1. เปิด `/scan`, กรอก `0880123456789`, กดค้นหา และปรับจำนวน.
2. ทดลองรหัสที่ไม่มีจริง; ต้องแสดงข้อความและไม่สร้างรายการ.
3. เปิด `/checkout`, `/stock`, `/history` และตรวจบนมือถือ.
4. รัน `npm test -- tests/scanner-panel.test.tsx`.

ผลที่คาดหวัง: staff ค้นหา เห็นยอดคงเหลือ ปรับจำนวน และตรวจตะกร้าได้.

## Phase 4 — Admin workflow

1. เปิด `/admin`; ตรวจจำนวน SKU, ใกล้หมด และหมดสต็อก.
2. เปิด `/admin/products`, `/admin/receive`, `/admin/transactions`, `/admin/stock-count`.
3. ที่หน้ารับเข้า เปลี่ยนจำนวนและตรวจว่ายอดรวมเปลี่ยนตาม.
4. รัน `npm test -- tests/admin-summary.test.tsx`.

ผลที่คาดหวัง: admin routes แสดงข้อมูลจำลองครบและ responsive.

## Phase 5 — QA ทั้งระบบ

```bash
npm test
npm run lint
npm run build
```

ทดสอบด้วย keyboard, ตรวจ focus ring, ซูม 200% และเปิด reduced motion. คำสั่งทั้งหมดต้อง exit code 0.

> ระบบนี้เป็น mock prototype เท่านั้น ห้ามใช้กับสต็อกจริงจนกว่า LINE auth, role enforcement, serialized writes, journal, reconciliation และ failure-injection tests จะเสร็จครบ.
