# เอนจินการเงิน คลังไอดี

## ไฟล์
- lib/money.ts: ค่าธรรมเนียม, lock snapshot, สมุดบัญชีคู่ (ใช้ร่วม Client/Server)
- functions/src/index.ts: openOrder, lockOrderDeal, createPaymentIntentAndReserveListing, confirmEscrowHoldFromWebhook, releaseOrRefundEscrow, autoReleaseSweep
- firestore.money.rules: รวมเข้ากับ rules ของ listings/users เดิม (เปลี่ยน price บาท เป็น priceSatang)
- demo/: หน้าทดลอง · test.ts: `tsx test.ts`

## ค่าธรรมเนียม (ขั้นส่วนต่าง)
| ช่วง | อัตราของเงินในช่วง |
|---|---|
| ถึง 2,000 | 5% (ขั้นต่ำรวม 10 บาท) |
| 2,000–5,000 | 4% |
| เกิน 5,000 | 3% |

โปร 2 ดีลแรก: ต่ำกว่า 500 ฟรี, ตั้งแต่ 500 คิด 1% ไม่มีขั้นต่ำ

## สถานะ
NEGOTIATING → LOCKED → PENDING_PAYMENT → HELD_IN_ESCROW → DELIVERED_VERIFYING → COMPLETED
ยกเลิก/หมดเวลาก่อนจ่าย → CANCELLED · ข้อพิพาท → DISPUTED → COMPLETED หรือ REFUNDED
จ่ายด้วยวอลเล็ต: LOCKED → HELD_IN_ESCROW ทันที

## ยังไม่ได้เขียน
deliverCredentials (ตั้ง verifyDeadlineAt), openDispute, ยกเลิกเอง, ถอนเงิน+KYC (ลอจิกบัญชีอยู่ใน money.ts), เรียก gateway สร้าง QR, ส่งคำสั่งคืนเงินจาก refund_clearing, บัญชีค่าธรรมเนียม gateway, เชื่อมเข้าแอปหลัก, ทดสอบบน Emulator, Firestore indexes

## จุดที่แก้จากพรอมต์
1. ขาดขั้น openOrder ทั้งที่จองสิทธิ์โปรตอนเปิดออเดอร์
2. NEGOTIATING/LOCKED ไม่มีวันหมดอายุ ทำให้สิทธิ์โปรค้างได้
3. ขาดบัญชี withdrawal_pending:{uid} สำหรับคำขอถอน
4. ฟิลด์ idempotencyKey อย่างเดียวกันซ้ำไม่ได้ ใช้ document ID แบบกำหนดได้ + create()
5. ไม่ครอบคลุมเงินเข้าหลังหมดเวลา/ยอดผิด
6. มีระยะกันเงินในข้อ 5 แต่ไม่มีในโครงสร้างข้อมูล
7. จ่ายจากวอลเล็ตได้ แต่ไม่มีโฟลว์เติมเงิน (ตอนนี้ยอดมาจากการขายและคืนเงินเท่านั้น)
8. ไม่กำหนดการปัดเศษ: ปัดค่าธรรมเนียมรวมก่อน เศษจากการแบ่งตกที่ผู้ขาย
9. BANK_TRANSFER_PROOF: สลิปปลอมได้ ไม่รองรับใน server จนกว่าจะมีการตรวจกับธนาคาร
