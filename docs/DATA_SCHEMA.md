# Data Schema (Firestore)

ไฟล์ชนิดข้อมูลจริงอยู่ที่ `types/firestore.ts` (ใช้ร่วมกับ Cloud Functions) กติกาทั้งระบบ

- เงินเป็น **integer สตางค์** ตั้งชื่อลงท้าย `Satang` เสมอ (ห้ามใช้ทศนิยม)
- เวลา deadline เป็น epoch ms (`number`) เพื่อเทียบง่ายใน Function; `createdAt/updatedAt` ใช้เวลา server
- **ผู้เขียนข้อมูลเงินและสถานะออเดอร์คือ Cloud Functions เท่านั้น** Client เขียนได้แค่ที่ระบุในตาราง
- สถานะเปลี่ยนได้ตาม `ORDER_TRANSITIONS` เท่านั้น

| Collection | ใครอ่าน | ใครเขียน | สาระสำคัญ |
|---|---|---|---|
| `users/{uid}` | เจ้าของ, แอดมิน | Server | อีเมล, KYC, บัญชีธนาคาร (เก็บแค่ 4 หลักท้าย), เวอร์ชันเงื่อนไขที่ยอมรับ |
| `publicProfiles/{uid}` | ทุกคน | Server | ชื่อ, ยืนยันตัวตน, ดีลสำเร็จ, ข้อพิพาท, `promoReserved` |
| `listings/{id}` | ทุกคน (ยกเว้น REMOVED) | เจ้าของ (ตอน ACTIVE), Server | `priceSatang ≥ 7000`, รูป 1–20, `status`, `activeOrderId` |
| `games/{id}` | ทุกคน | Server | แคตตาล็อกเกม, `aliases`, `custom` (ผู้ขายพิมพ์เอง) |
| `orders/{id}` | คู่สัญญา, แอดมิน | Server | สถานะ, `lockedSnapshot`, deadline ทุกตัว, checklist |
| `orders/{id}/messages` | คู่สัญญา, แอดมิน | คู่สัญญา (สร้างอย่างเดียว) | แชทและหลักฐาน แก้/ลบไม่ได้ |
| `orders/{id}/secrets` | ไม่มีใคร (ผ่าน Function) | Server | รหัสบัญชีเข้ารหัส KMS, บันทึกทุกครั้งที่เปิดดู |
| `orders/{id}/events` | คู่สัญญา, แอดมิน | Server | audit trail ทุกการเปลี่ยนสถานะ |
| `disputes/{id}` | คู่สัญญา, แอดมิน | Server | สาเหตุ, หลักฐาน, ผู้เปิด (ผู้ซื้อหรือผู้ขาย), ผลตัดสิน |
| `wallets/{uid}` | เจ้าของ, แอดมิน | Server | cache ยอด; ความจริงอยู่ที่ ledger |
| `ledgerEntries/{id}` | แอดมิน | Server (append-only) | บัญชีคู่ เดบิต = เครดิตต่อ `txGroupId` |
| `paymentIntents/{id}` | ผู้ซื้อ | Server | QR/วอลเล็ต, `expiresAt`, `providerRef` |
| `withdrawalRequests/{id}` | เจ้าของ | Server | ขอถอน, สถานะ, `reversalEntryId` |
| `conversations/{id}/messages` | สองฝ่าย | สองฝ่าย (สร้างอย่างเดียว) | แชทถามก่อนซื้อ |
| `reports/{id}` | แอดมิน | ผู้ใช้ (สร้างอย่างเดียว) | รายงานประกาศ/ผู้ใช้ |
| `notifications/{id}` | เจ้าของ | Server (ผู้ใช้ตั้งได้แค่ `readAt`) | แจ้งเตือนในแอป |
| `webhookEvents/{id}` | ไม่มี | Server | กัน webhook ซ้ำ (id = chargeId) |
| `auditLogs/{id}` | แอดมิน | Server | การกระทำของแอดมิน |

## Order state machine

```
NEGOTIATING → LOCKED → PENDING_PAYMENT → HELD_IN_ESCROW → DELIVERED_VERIFYING → COMPLETED
     ↓           ↓            ↓                 ↓                 ↓
 CANCELLED   CANCELLED    CANCELLED         REFUNDED     DISPUTED → COMPLETED | REFUNDED
```
จ่ายด้วยวอลเล็ต: `LOCKED → HELD_IN_ESCROW` ทันที

## สมุดบัญชี (ledger)

บัญชี: `wallet:{uid}`, `escrow:{orderId}`, `platform_fee`, `gateway_clearing`, `refund_clearing`, `withdrawal_pending:{uid}` CREDIT เพิ่มยอด DEBIT ลดยอด

| เหตุการณ์ | เดบิต | เครดิต |
|---|---|---|
| พักเงิน (QR) | gateway_clearing | escrow |
| พักเงิน (วอลเล็ต) | wallet ผู้ซื้อ | escrow |
| ปล่อยเงิน | escrow (ยอดรวม) | wallet ผู้ขาย (สุทธิ) + platform_fee |
| คืนเงิน | escrow | wallet ผู้ซื้อ หรือ refund_clearing |
| ขอถอน | wallet | withdrawal_pending |
| โอนสำเร็จ / ถูกปฏิเสธ | withdrawal_pending | gateway_clearing / wallet (REVERSAL) |

`id` ของรายการ = `{idempotencyKey}_{ลำดับ}` เขียนด้วย `create()` จึงโพสต์ซ้ำไม่ได้

## ค่าธรรมเนียม

คิดแบบส่วนต่าง: 5% ของ 2,000 บาทแรก, 4% ของส่วน 2,000–5,000, 3% ของส่วนเกิน ขั้นต่ำ 10 บาท · โปรผู้ขายใหม่ 2 ดีลแรก ต่ำกว่า 500 บาทฟรี ตั้งแต่ 500 บาทคิด 1% (ไม่มีขั้นต่ำ) · เศษสตางค์จากการแบ่งตกที่ผู้ขาย โค้ดอยู่ที่ `lib/money.ts` มีเทสต์ที่ `scripts/test-money.ts`

## Index

อยู่ใน `firestore.indexes.json` (ตัวกวาดเวลา, ออเดอร์ของผู้ซื้อ/ผู้ขาย, รายการประกาศ)

## สถานะปัจจุบัน

`types/schema.ts` คือโมเดลของ UI ต้นแบบ (หน่วยบาท, ข้อมูลจำลอง) ส่วน `types/firestore.ts` คือโมเดลจริง ตอนต่อ Firebase ให้เขียนชั้น mapper แปลงสองฝั่งผ่าน `lib/currency.ts`
