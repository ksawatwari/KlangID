# คลังไอดี (ชื่อชั่วคราว)

ตลาดซื้อขายบัญชีเกมพร้อมระบบพักเงินกลาง (Escrow) · Next.js 15 (App Router) · Tailwind CSS 4 · Firebase

- ขึ้นระบบ: [`docs/DEPLOY.md`](docs/DEPLOY.md)
- โครงสร้างโค้ด: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Data schema: [`docs/DATA_SCHEMA.md`](docs/DATA_SCHEMA.md) · ชนิดข้อมูล: `types/firestore.ts`
- ระบบเงิน: [`docs/money-engine.md`](docs/money-engine.md)

## สถานะ
หน้าบ้านครบ (ตลาด, ลงขาย, แชท, กระเป๋าเงิน, ออเดอร์/ห้องตรวจรับ, แอดมินทดสอบ, FAQ) ทำงานกับข้อมูลจำลอง
พร้อมแล้ว: เอนจินเงินและเทสต์, Security Rules, Index, โครง Functions
ยังไม่ได้ทำ: เชื่อม Auth/Firestore จริง, Functions ที่เหลือ, ผู้ให้บริการชำระเงิน, อีเมล/LINE แจ้งเตือน

ถ้ารันเอง: `npm install && npm run dev`
